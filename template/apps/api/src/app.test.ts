import type { MeResponseDTO } from '@starter/shared/auth'
import { Hono } from 'hono'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app'
import { resetRateLimitStateForTests } from './auth/rate-limit'
import { resetRefreshLockForTests } from './auth/refresh-lock'
import type { ApiEnv } from './env'
import { captureAuthorization, requirePrincipal } from './middleware/auth'
import { rateLimit } from './middleware/rate-limit'
import { healthRoutes } from './routes/health'

describe('api hardening', () => {
  it('adds request id and security headers', async () => {
    const res = await createApp().request('/health')
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Request-Id')).toBeTruthy()
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('X-Frame-Options')).toBeTruthy()
  })

  it('honors incoming request id and logs structured JSON', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const res = await createApp().request('/health', { headers: { 'X-Request-Id': 'req-123' } })
    expect(res.headers.get('X-Request-Id')).toBe('req-123')
    const entry = JSON.parse(spy.mock.calls.at(-1)?.[0] as string)
    expect(entry).toMatchObject({
      requestId: 'req-123',
      method: 'GET',
      path: '/health',
      status: 200,
    })
    expect(typeof entry.durationMs).toBe('number')
    spy.mockRestore()
  })

  it('returns 503 on /health/ready without database', async () => {
    const res = await createApp().request('/health/ready')
    expect(res.status).toBe(503)
  })

  function readyApp(client: unknown) {
    const app = new Hono<ApiEnv>()
    app.use('*', async (c, next) => {
      c.set('getDatabase', () => ({ client }) as never)
      await next()
    })
    app.route('/', healthRoutes)
    return app
  }

  it('returns 200 on /health/ready when database is healthy', async () => {
    const res = await readyApp(async () => [{ '?column?': 1 }]).request('/health/ready')
    expect(res.status).toBe(200)
  })

  it('returns 503 on /health/ready when database query fails', async () => {
    const res = await readyApp(async () => {
      throw new Error('down')
    }).request('/health/ready')
    expect(res.status).toBe(503)
  })

  describe('rate limit', () => {
    function limited(success: boolean | 'throw', env?: object) {
      const app = new Hono<ApiEnv>()
      app.use('*', rateLimit())
      app.get('/x', (c) => c.text('ok'))
      const RATE_LIMITER = {
        limit: async () => {
          if (success === 'throw') throw new Error('boom')
          return { success }
        },
      }
      return app.request('/x', {}, env ?? { RATE_LIMITER })
    }

    it('passes through without binding', async () => {
      const app = new Hono<ApiEnv>()
      app.use('*', rateLimit())
      app.get('/x', (c) => c.text('ok'))
      expect((await app.request('/x')).status).toBe(200)
    })
    it('allows when under quota', async () => {
      expect((await limited(true)).status).toBe(200)
    })
    it('returns 429 with error body when exceeded', async () => {
      const res = await limited(false)
      expect(res.status).toBe(429)
      expect(await res.json()).toMatchObject({ error: { code: 'rate_limited' } })
    })
    it('fails open when binding throws', async () => {
      expect((await limited('throw')).status).toBe(200)
    })
  })
})

function jwt(payload: Record<string, unknown>): string {
  const segment = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
  return `hdr.${segment}.sig`
}

const authEnv = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  WEB_ORIGIN: 'http://localhost:3760',
}

afterEach(() => {
  resetRateLimitStateForTests()
  resetRefreshLockForTests()
  vi.restoreAllMocks()
})

describe('auth routes (/auth/*)', () => {
  it('serves GET /auth/session with no-store headers and the OAuth flag', async () => {
    const res = await createApp().request(
      '/auth/session',
      {},
      { ...authEnv, OAUTH_GOOGLE_ENABLED: 'true' },
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(await res.json()).toMatchObject({
      authenticated: false,
      email: null,
      oauthGoogleEnabled: true,
    })
  })

  it('rejects POST /auth/login from a foreign Origin with a csrf_forbidden envelope', async () => {
    const res = await createApp().request(
      '/auth/login',
      {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sari@example.com', password: 'password-123' }),
      },
      authEnv,
    )
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'csrf_forbidden' })
  })

  it('logs in via POST /auth/login and sets HttpOnly cookies from the web origin', async () => {
    const access = jwt({ exp: Math.floor(Date.now() / 1000) + 3600, email: 'sari@example.com' })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        Response.json({ access_token: access, refresh_token: 'refresh-1', expires_in: 3600 }),
      )
    const res = await createApp().request(
      'https://starter-app-api.internal/auth/login',
      {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3760',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: 'sari@example.com', password: 'password-123' }),
      },
      authEnv,
    )
    expect(res.status).toBe(200)
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('https://example.supabase.co/auth/v1/token?grant_type=password')
    expect(new Headers(init.headers).get('apikey')).toBe('sb_publishable_test')
    expect(await res.json()).toMatchObject({ authenticated: true, email: 'sari@example.com' })

    const cookies = res.headers.getSetCookie()
    expect(cookies.some((c) => c.startsWith(`starter_app_access=${access}`))).toBe(true)
    expect(cookies.some((c) => c.startsWith('starter_app_refresh=refresh-1'))).toBe(true)
    for (const cookie of cookies.filter((c) => c.includes('refresh-1'))) {
      expect(cookie).toContain('HttpOnly')
    }
  })

  it('returns a config envelope when Supabase credentials are missing', async () => {
    const res = await createApp().request(
      '/auth/login',
      {
        method: 'POST',
        headers: { Origin: 'http://localhost:3760', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sari@example.com', password: 'password-123' }),
      },
      { WEB_ORIGIN: 'http://localhost:3760' },
    )
    expect(res.status).toBe(503)
    expect(await res.json()).toMatchObject({ code: 'config' })
  })

  it('clears cookies on POST /auth/logout', async () => {
    const res = await createApp().request(
      '/auth/logout',
      { method: 'POST', headers: { Origin: 'http://localhost:3760' } },
      authEnv,
    )
    expect(res.status).toBe(204)
    expect(res.headers.getSetCookie().length).toBeGreaterThan(5)
  })

  it('redirects to the login error page from /auth/callback without PKCE state', async () => {
    const res = await createApp().request('/auth/callback?code=abc', {}, authEnv)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/login?error=pkce_missing')
  })

  it('redirects /auth/oauth/google/start to config error when OAuth is disabled', async () => {
    const res = await createApp().request('/auth/oauth/google/start', {}, authEnv)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/login?error=config')
  })
})

describe('auth middleware (Bearer + HttpOnly cookie fallback)', () => {
  const principal: MeResponseDTO = {
    user: {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'sari@example.com',
      fullName: 'Sari',
      avatarPreset: 'preset-01',
      hasCustomAvatar: false,
      avatarUrl: null,
    },
    memberships: [],
    activeOrganizationId: null,
  }

  function protectedApp(tokens: string[]) {
    const app = new Hono<ApiEnv>()
    const verify = async (token: string) => {
      tokens.push(token)
      return token.startsWith('hdr.') || token === 'explicit' ? principal : null
    }
    app.use('*', captureAuthorization(verify))
    app.get('/protected', requirePrincipal(), (c) =>
      c.json({ email: c.get('principal')?.user.email, auth: c.req.header('Authorization') }),
    )
    return app
  }

  it('accepts an explicit Authorization Bearer header without touching cookies', async () => {
    const tokens: string[] = []
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await protectedApp(tokens).request(
      '/protected',
      { headers: { Authorization: 'Bearer explicit', cookie: 'starter_app_refresh=r' } },
      authEnv,
    )
    expect(res.status).toBe(200)
    expect(tokens).toEqual(['explicit'])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(res.headers.getSetCookie()).toEqual([])
  })

  it('uses a fresh access cookie as Bearer without refreshing', async () => {
    const tokens: string[] = []
    const access = jwt({ exp: Math.floor(Date.now() / 1000) + 3600 })
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await protectedApp(tokens).request(
      '/protected',
      { headers: { cookie: `starter_app_access=${access}; starter_app_refresh=r` } },
      authEnv,
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ auth: `Bearer ${access}` })
    expect(tokens).toEqual([access])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(res.headers.getSetCookie()).toEqual([])
  })

  it('refreshes a near-expiry access cookie once and attaches new Set-Cookie headers', async () => {
    const tokens: string[] = []
    const now = Math.floor(Date.now() / 1000)
    const stale = jwt({ exp: now + 5 })
    const rotated = jwt({ exp: now + 3600 })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({
        access_token: rotated,
        refresh_token: 'refresh-next',
        expires_at: now + 3600,
      }),
    )
    const res = await protectedApp(tokens).request(
      '/protected',
      {
        headers: {
          cookie: `starter_app_access=${stale}; starter_app_refresh=refresh-old`,
          Origin: 'http://localhost:3760',
        },
      },
      authEnv,
    )
    expect(res.status).toBe(200)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(tokens).toEqual([rotated])
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    const cookies = res.headers.getSetCookie()
    expect(cookies.some((c) => c.startsWith(`starter_app_access=${rotated}`))).toBe(true)
    expect(cookies.some((c) => c.startsWith('starter_app_refresh=refresh-next'))).toBe(true)
  })

  it('answers 401 and clears cookies when the refresh token is rejected', async () => {
    const tokens: string[] = []
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ msg: 'Invalid Refresh Token' }), { status: 400 }),
    )
    const res = await protectedApp(tokens).request(
      '/protected',
      { headers: { cookie: 'starter_app_refresh=refresh-revoked' } },
      authEnv,
    )
    expect(res.status).toBe(401)
    expect(tokens).toEqual([])
    const cookies = res.headers.getSetCookie()
    expect(
      cookies.some((c) => c.startsWith('starter_app_refresh=;') && c.includes('Max-Age=0')),
    ).toBe(true)
  })

  it('does not refresh inside /auth/* (handlers own their cookies)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const res = await createApp().request(
      '/auth/session',
      { headers: { cookie: 'starter_app_refresh=refresh-old' } },
      authEnv,
    )
    expect(res.status).toBe(200)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('still verifies the resource route JWT and rejects unauthenticated requests', async () => {
    const res = await createApp().request('/me', {}, authEnv)
    expect(res.status).toBe(401)
  })
})
