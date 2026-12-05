import { getMessages } from '@starter/shared/i18n'
import { afterEach, describe, expect, it, vi } from 'vitest'

const cookieServerMocks = vi.hoisted(() => ({
  getCookie: vi.fn<(name: string) => string | undefined>(),
  setCookie: vi.fn<(name: string, value: string, options?: Record<string, unknown>) => void>(),
  deleteCookie: vi.fn<(name: string, options?: Record<string, unknown>) => void>(),
}))

vi.mock('@tanstack/react-start/server', () => cookieServerMocks)

import {
  ACCESS_COOKIE_HOST,
  ACCESS_COOKIE_LOCAL,
  LEGACY_SESSION_COOKIE_NAME,
  ORG_COOKIE_NAME,
  PKCE_COOKIE_HOST,
  PKCE_COOKIE_LOCAL,
  REFRESH_COOKIE_HOST,
  REFRESH_COOKIE_MAX_AGE_SEC,
  accessCookieName,
  cookieSecurityFromRequest,
  pkceCookieName,
  refreshCookieName,
} from './cookie-parse'
import { clearAuthCookies, clearPkceCookie, setAccessTokenCookie } from './cookies'
import { isSameOriginRequest } from './csrf'
import { getAuthRuntimeFlags, getAuthServerEnv, parseBooleanEnv } from './env'
import {
  handleAuthCallback,
  handleAuthForgotPassword,
  handleAuthLogin,
  handleAuthSession,
  handleGoogleOAuthStart,
} from './handlers'
import { accessCookieMaxAgeSeconds, decodeAccessJwtClaims } from './jwt'
import { buildOAuthAuthorizeUrl } from './oauth'
import {
  createPkcePair,
  parsePkceCookiePayload,
  safeAppRedirectPath,
  serializePkceCookiePayload,
} from './pkce'
import { consumeRateLimit, resetRateLimitStateForTests } from './rate-limit'
import { resolveExpiresAt } from './session'

const originalEnv = { ...process.env }

afterEach(() => {
  process.env = { ...originalEnv }
  cookieServerMocks.getCookie.mockReset()
  cookieServerMocks.setCookie.mockReset()
  cookieServerMocks.deleteCookie.mockReset()
  resetRateLimitStateForTests()
  vi.restoreAllMocks()
})

function encodeJwtPayload(payload: Record<string, unknown>): string {
  const json = JSON.stringify(payload)
  const base64 =
    typeof btoa === 'function' ? btoa(json) : Buffer.from(json, 'utf-8').toString('base64')
  const segment = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  return `hdr.${segment}.sig`
}

describe('auth jwt helpers', () => {
  it('decodes email/sub/exp from access JWT payload', () => {
    const token = encodeJwtPayload({
      sub: 'user-1',
      email: 'sari@example.com',
      exp: 1_800_000_000,
    })
    expect(decodeAccessJwtClaims(token)).toEqual({
      sub: 'user-1',
      email: 'sari@example.com',
      exp: 1_800_000_000,
    })
  })

  it('caps access cookie max-age at one day', () => {
    const now = 1_000_000
    expect(accessCookieMaxAgeSeconds(now + 500, now)).toBe(500)
    expect(accessCookieMaxAgeSeconds(now + 200_000, now)).toBe(86_400)
    expect(accessCookieMaxAgeSeconds(now - 10, now)).toBe(0)
  })
})

describe('auth csrf origin check', () => {
  it('accepts matching Origin', () => {
    const request = new Request('http://localhost:3760/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'http://localhost:3760' },
    })
    expect(isSameOriginRequest(request)).toBe(true)
  })

  it('rejects cross-origin Origin', () => {
    const request = new Request('http://localhost:3760/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
    })
    expect(isSameOriginRequest(request)).toBe(false)
  })

  it('accepts same-origin Sec-Fetch-Site when Origin is absent', () => {
    const request = new Request('http://localhost:3760/api/auth/login', {
      method: 'POST',
      headers: { 'Sec-Fetch-Site': 'same-origin' },
    })
    expect(isSameOriginRequest(request)).toBe(true)
  })
})

describe('auth rate limit', () => {
  afterEach(() => {
    resetRateLimitStateForTests()
  })

  it('allows traffic under the max then blocks', () => {
    const now = 1_000
    for (let i = 0; i < 3; i += 1) {
      expect(consumeRateLimit('login:1.1.1.1', { max: 3, windowMs: 60_000, now }).allowed).toBe(
        true,
      )
    }
    const blocked = consumeRateLimit('login:1.1.1.1', { max: 3, windowMs: 60_000, now })
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSec).toBeGreaterThan(0)
  })
})

describe('auth cookie naming & __Host- deletion', () => {
  it('uses starter_app_* names and __Host- only on HTTPS', () => {
    expect(cookieSecurityFromRequest(new Request('https://app.example/api/auth/login'))).toEqual({
      secure: true,
    })
    expect(cookieSecurityFromRequest(new Request('http://localhost:3760/api/auth/login'))).toEqual({
      secure: false,
    })
    expect(accessCookieName(true)).toBe('__Host-starter_app_access')
    expect(accessCookieName(false)).toBe('starter_app_access')
    expect(refreshCookieName(true)).toBe('__Host-starter_app_refresh')
    expect(refreshCookieName(false)).toBe('starter_app_refresh')
    expect(pkceCookieName(true)).toBe('__Host-starter_app_pkce')
    expect(pkceCookieName(false)).toBe('starter_app_pkce')
    expect(ORG_COOKIE_NAME).toBe('starter_app_org')
    expect(LEGACY_SESSION_COOKIE_NAME).toBe('starter_app_session')
    expect(REFRESH_COOKIE_MAX_AGE_SEC).toBeGreaterThan(60 * 60 * 24 * 30)
  })

  it('always sets secure: true when deleting __Host-* cookies even on HTTP requests', () => {
    clearAuthCookies({ secure: false })

    const hostDeletes = cookieServerMocks.deleteCookie.mock.calls.filter(([name]) =>
      name.startsWith('__Host-'),
    )
    expect(hostDeletes.map(([name]) => name)).toEqual([
      ACCESS_COOKIE_HOST,
      REFRESH_COOKIE_HOST,
      PKCE_COOKIE_HOST,
    ])
    for (const [, opts] of hostDeletes) {
      expect(opts?.secure).toBe(true)
    }

    const localAccessDelete = cookieServerMocks.deleteCookie.mock.calls.find(
      ([name]) => name === ACCESS_COOKIE_LOCAL,
    )
    expect(localAccessDelete?.[1]?.secure).toBe(false)

    cookieServerMocks.deleteCookie.mockReset()
    clearPkceCookie({ secure: false })
    expect(cookieServerMocks.deleteCookie).toHaveBeenCalledWith(
      PKCE_COOKIE_HOST,
      expect.objectContaining({ secure: true, httpOnly: true, path: '/' }),
    )
    expect(cookieServerMocks.deleteCookie).toHaveBeenCalledWith(
      PKCE_COOKIE_LOCAL,
      expect.objectContaining({ secure: false, httpOnly: true, path: '/' }),
    )

    cookieServerMocks.deleteCookie.mockReset()
    setAccessTokenCookie('tok', 300, { secure: false })
    expect(cookieServerMocks.deleteCookie).toHaveBeenCalledWith(
      ACCESS_COOKIE_HOST,
      expect.objectContaining({ secure: true }),
    )
  })
})

describe('auth pkce helpers', () => {
  it('creates s256 verifier/challenge pairs and round-trips cookie payload', async () => {
    const pair = await createPkcePair()
    expect(pair.method).toBe('s256')
    expect(pair.verifier.length).toBeGreaterThan(20)
    expect(pair.challenge.length).toBeGreaterThan(20)
    expect(pair.challenge).not.toBe(pair.verifier)

    const raw = serializePkceCookiePayload({
      state: 'abc',
      verifier: pair.verifier,
      redirect: '/reset-password',
    })
    expect(parsePkceCookiePayload(raw)).toEqual({
      state: 'abc',
      verifier: pair.verifier,
      redirect: '/reset-password',
    })
  })

  it('rejects open redirects', () => {
    expect(safeAppRedirectPath('https://evil.example')).toBe('/')
    expect(safeAppRedirectPath('//evil.example')).toBe('/')
    expect(safeAppRedirectPath('/reset-password')).toBe('/reset-password')
  })
})

describe('auth oauth authorize url', () => {
  it('builds Supabase authorize URL with PKCE + state params and no publishable key', () => {
    const url = buildOAuthAuthorizeUrl({
      supabaseUrl: 'https://example.supabase.co/',
      provider: 'google',
      redirectTo: 'http://localhost:3760/api/auth/callback',
      codeChallenge: 'challenge-abc',
      codeChallengeMethod: 's256',
      state: 'state-xyz',
    })
    const parsed = new URL(url)
    expect(parsed.origin + parsed.pathname).toBe('https://example.supabase.co/auth/v1/authorize')
    expect(parsed.searchParams.get('provider')).toBe('google')
    expect(parsed.searchParams.get('redirect_to')).toBe('http://localhost:3760/api/auth/callback')
    expect(parsed.searchParams.get('code_challenge')).toBe('challenge-abc')
    expect(parsed.searchParams.get('code_challenge_method')).toBe('s256')
    expect(parsed.searchParams.get('state')).toBe('state-xyz')
    expect(parsed.searchParams.get('apikey')).toBeNull()
    expect(url.includes('sb_publishable')).toBe(false)
  })
})

describe('auth session expiry resolution', () => {
  it('prefers expires_at then jwt exp then expires_in', () => {
    const token = encodeJwtPayload({ exp: 2_000 })
    expect(
      resolveExpiresAt({
        access_token: token,
        refresh_token: 'r',
        expires_at: 3_000,
        expires_in: 10,
      }),
    ).toBe(3_000)
    expect(
      resolveExpiresAt({
        access_token: token,
        refresh_token: 'r',
        expires_in: 10,
      }),
    ).toBe(2_000)
  })
})

describe('auth server env & runtime flags', () => {
  it('defaults OAUTH_GOOGLE_ENABLED=false and APP_LOCALE=id', async () => {
    delete process.env.OAUTH_GOOGLE_ENABLED
    delete process.env.APP_LOCALE
    expect(await getAuthRuntimeFlags()).toEqual({
      oauthGoogleEnabled: false,
      appLocale: 'id',
    })

    process.env.OAUTH_GOOGLE_ENABLED = 'true'
    process.env.APP_LOCALE = 'en'
    process.env.SUPABASE_URL = 'https://example.supabase.co/'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    expect(await getAuthServerEnv()).toEqual({
      supabaseUrl: 'https://example.supabase.co',
      publishableKey: 'sb_publishable_test',
      oauthGoogleEnabled: true,
      appLocale: 'en',
    })
    expect(parseBooleanEnv('1')).toBe(true)
    expect(parseBooleanEnv('false')).toBe(false)
  })
})

describe('auth BFF handlers (OAuth gate, PKCE state, i18n)', () => {
  it('includes oauthGoogleEnabled in GET /api/auth/session', async () => {
    delete process.env.OAUTH_GOOGLE_ENABLED
    const resDefault = await handleAuthSession()
    expect(resDefault.status).toBe(200)
    expect(await resDefault.json()).toMatchObject({
      authenticated: false,
      oauthGoogleEnabled: false,
    })

    process.env.OAUTH_GOOGLE_ENABLED = 'true'
    const resEnabled = await handleAuthSession()
    expect(await resEnabled.json()).toMatchObject({
      authenticated: false,
      oauthGoogleEnabled: true,
    })
  })

  it('blocks Google OAuth start when OAUTH_GOOGLE_ENABLED is false (redirect for browser, 503 for JSON)', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    process.env.OAUTH_GOOGLE_ENABLED = 'false'

    const browserRes = await handleGoogleOAuthStart({
      request: new Request('http://localhost:3760/api/auth/oauth/google/start'),
    })
    expect(browserRes.status).toBe(302)
    expect(browserRes.headers.get('location')).toBe('/login?error=config')

    const jsonRes = await handleGoogleOAuthStart({
      request: new Request('http://localhost:3760/api/auth/oauth/google/start', {
        headers: { Accept: 'application/json' },
      }),
    })
    expect(jsonRes.status).toBe(503)
    expect(await jsonRes.json()).toEqual({ error: getMessages('id').auth.config })
  })

  it('passes pkce.state into Google authorize URL when enabled', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    process.env.OAUTH_GOOGLE_ENABLED = 'true'

    const res = await handleGoogleOAuthStart({
      request: new Request('http://localhost:3760/api/auth/oauth/google/start?redirect=/dashboard'),
    })
    expect(res.status).toBe(302)
    const location = res.headers.get('location')
    expect(location).toBeTruthy()
    const authorizeUrl = new URL(location!)
    const pkceSetCall = cookieServerMocks.setCookie.mock.calls.find(
      ([name]) => name === PKCE_COOKIE_LOCAL,
    )
    expect(pkceSetCall).toBeTruthy()
    const storedPkce = parsePkceCookiePayload(pkceSetCall?.[1])
    expect(storedPkce?.flow).toBe('oauth')
    expect(storedPkce?.state).toBeTruthy()
    expect(authorizeUrl.searchParams.get('state')).toBe(storedPkce?.state)
  })

  it('strictly requires and compares state on /api/auth/callback for OAuth', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'

    cookieServerMocks.getCookie.mockImplementation((name) => {
      if (name === PKCE_COOKIE_LOCAL) {
        return serializePkceCookiePayload({
          state: 'expected-state',
          verifier: 'verifier-123',
          redirect: '/dashboard',
          flow: 'oauth',
        })
      }
      return undefined
    })

    // Missing state query param must be rejected.
    const missingStateRes = await handleAuthCallback({
      request: new Request('http://localhost:3760/api/auth/callback?code=auth-code'),
    })
    expect(missingStateRes.status).toBe(302)
    expect(missingStateRes.headers.get('location')).toBe('/login?error=oauth_failed')

    // Mismatched state query param must be rejected.
    const badStateRes = await handleAuthCallback({
      request: new Request(
        'http://localhost:3760/api/auth/callback?code=auth-code&state=wrong-state',
      ),
    })
    expect(badStateRes.status).toBe(302)
    expect(badStateRes.headers.get('location')).toBe('/login?error=oauth_failed')

    // Matching state + code exchanges PKCE and redirects to stored app path.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({
        access_token: encodeJwtPayload({ exp: Math.floor(Date.now() / 1000) + 3600 }),
        refresh_token: 'refresh-ok',
        expires_in: 3600,
      }),
    )
    const okRes = await handleAuthCallback({
      request: new Request(
        'http://localhost:3760/api/auth/callback?code=auth-code&state=expected-state',
      ),
    })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(okRes.status).toBe(302)
    expect(okRes.headers.get('location')).toBe('/dashboard')
  })

  it('localizes rateLimited() and validation errors via APP_LOCALE', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    process.env.APP_LOCALE = 'en'

    // Invalid payload uses English validation message.
    const badRes = await handleAuthLogin({
      request: new Request('http://localhost:3760/api/auth/login', {
        method: 'POST',
        headers: { Origin: 'http://localhost:3760', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'bad', password: 'short' }),
      }),
    })
    expect(badRes.status).toBe(400)
    expect(await badRes.json()).toEqual({ error: getMessages('en').auth.validation })

    // Trigger IP rate limit (>30 attempts in default window) to verify localized 429.
    let limitedRes: Response | null = null
    for (let i = 0; i < 35; i += 1) {
      limitedRes = await handleAuthLogin({
        request: new Request('http://localhost:3760/api/auth/login', {
          method: 'POST',
          headers: {
            Origin: 'http://localhost:3760',
            'Content-Type': 'application/json',
            'cf-connecting-ip': '203.0.113.9',
          },
          body: JSON.stringify({ email: 'bad', password: 'short' }),
        }),
      })
      if (limitedRes.status === 429) break
    }
    expect(limitedRes?.status).toBe(429)
    expect(await limitedRes?.json()).toEqual({ error: getMessages('en').auth.rateLimited })
  })

  it('surfaces Supabase 429 rate limits on forgot-password', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    process.env.APP_LOCALE = 'id'

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error_code: 'over_email_send_rate_limit',
          msg: 'Email rate limit exceeded',
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const res = await handleAuthForgotPassword({
      request: new Request('http://localhost:3760/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3760',
          'Content-Type': 'application/json',
          'cf-connecting-ip': '203.0.113.10',
        },
        body: JSON.stringify({ email: 'sari@example.com' }),
      }),
    })
    expect(res.status).toBe(429)
    expect(await res.json()).toEqual({ error: getMessages('id').auth.rateLimited })
  })
})
