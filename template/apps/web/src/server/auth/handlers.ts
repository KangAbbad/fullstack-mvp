import { getMessages, type Messages } from '@starter/shared/i18n'
import { z } from 'zod/v4-mini'
import { createAuthRestClient, type AuthTokenSuccess } from './auth-rest'
import {
  clearPkceCookie,
  cookieSecurityFromRequest,
  readAccessTokenCookie,
  readPkceCookie,
  setPkceCookie,
} from './cookies'
import { isSameOriginRequest } from './csrf'
import { getAuthRuntimeFlags, getAuthServerEnv } from './env'
import { buildOAuthAuthorizeUrl } from './oauth'
import { createPkcePair, randomUrlSafeString, safeAppRedirectPath } from './pkce'
import { clientIpFromRequest, consumeRateLimit } from './rate-limit'
import { jsonNoStore, noContentNoStore, rateLimitedNoStore, redirectNoStore } from './responses'
import { refreshSessionSerialized } from './refresh-lock'
import { applyTokenCookies, clearSessionCookies, readPublicAuthSession } from './session'

const emailSchema = z.string().check(z.trim(), z.email())
const passwordSchema = z.string().check(z.minLength(8), z.maxLength(128))

const loginBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
})

const signupBodySchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  redirectTo: z.optional(z.string()),
})

const forgotBodySchema = z.object({
  email: emailSchema,
  redirectTo: z.optional(z.string()),
})

const resetBodySchema = z.object({
  password: passwordSchema,
})

const userPatchSchema = z.object({
  email: z.optional(emailSchema),
  password: z.optional(passwordSchema),
})

async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json()
  } catch {
    return null
  }
}

function csrfRejected(messages: Messages): Response {
  return jsonNoStore({ error: messages.api.forbidden }, 403)
}

function rateLimited(retryAfterSec: number, messages: Messages): Response {
  return rateLimitedNoStore(messages.auth.rateLimited, retryAfterSec)
}

function configMissing(messages: Messages): Response {
  return jsonNoStore({ error: messages.auth.config }, 503)
}

function acceptsJson(request: Request): boolean {
  const accept = request.headers.get('accept')
  return Boolean(accept && accept.toLowerCase().includes('application/json'))
}

function assertMutatingGuards(
  request: Request,
  messages: Messages,
  rateLimitBucket?: string,
): Response | null {
  if (!isSameOriginRequest(request)) return csrfRejected(messages)
  if (rateLimitBucket) {
    const ip = clientIpFromRequest(request)
    const result = consumeRateLimit(`${rateLimitBucket}:${ip}`)
    if (!result.allowed) return rateLimited(result.retryAfterSec, messages)
  }
  return null
}

function mapAuthFailureStatus(status: number): number {
  if (status === 0) return 502
  if (status === 429) return 429
  if (status >= 400 && status < 500) return status
  return 502
}

function absoluteAppUrl(request: Request, path: string): string {
  const origin = new URL(request.url).origin
  return `${origin}${safeAppRedirectPath(path)}`
}

function isTokenPayload(data: unknown): data is AuthTokenSuccess {
  if (!data || typeof data !== 'object') return false
  const record = data as Record<string, unknown>
  return (
    typeof record.access_token === 'string' &&
    typeof record.refresh_token === 'string' &&
    record.access_token.length > 0 &&
    record.refresh_token.length > 0
  )
}

export async function handleAuthLogin({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, baseMessages, 'login')
  if (guard) return guard

  const env = await getAuthServerEnv()
  if (!env) return configMissing(baseMessages)
  const messages = getMessages(env.appLocale ?? flags.appLocale)

  const raw = await readJsonBody(request)
  const parsed = loginBodySchema.safeParse(raw)
  if (!parsed.success) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const client = createAuthRestClient(env)
  const email = parsed.data.email.trim().toLowerCase()
  const result = await client.passwordGrant(email, parsed.data.password)
  if (!result.ok) {
    const status =
      result.error.status === 400 || result.error.status === 401
        ? 401
        : mapAuthFailureStatus(result.error.status)
    const error =
      status === 401
        ? messages.auth.credentials
        : status === 429
          ? messages.auth.rateLimited
          : result.error.message
    return jsonNoStore({ error }, status)
  }

  const { expiresAt } = applyTokenCookies(result.data, request)
  return jsonNoStore({
    authenticated: true,
    email: result.data.user?.email?.trim().toLowerCase() ?? email,
    expiresAt,
    organizationId: null,
  })
}

export async function handleAuthSignup({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, baseMessages, 'signup')
  if (guard) return guard

  const env = await getAuthServerEnv()
  if (!env) return configMissing(baseMessages)
  const messages = getMessages(env.appLocale ?? flags.appLocale)

  const raw = await readJsonBody(request)
  const parsed = signupBodySchema.safeParse(raw)
  if (!parsed.success) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const security = cookieSecurityFromRequest(request)
  const email = parsed.data.email.trim().toLowerCase()
  const redirectPath = safeAppRedirectPath(parsed.data.redirectTo, '/login')
  const pkce = await createPkcePair()
  const state = randomUrlSafeString(16)
  setPkceCookie({ state, verifier: pkce.verifier, redirect: redirectPath, flow: 'email' }, security)

  const client = createAuthRestClient(env)
  const result = await client.signup({
    email,
    password: parsed.data.password,
    emailRedirectTo: absoluteAppUrl(request, '/api/auth/callback'),
    codeChallenge: pkce.challenge,
    codeChallengeMethod: 's256',
  })

  if (!result.ok) {
    clearPkceCookie(security)
    const status = mapAuthFailureStatus(result.error.status)
    return jsonNoStore(
      {
        error:
          status === 429
            ? messages.auth.rateLimited
            : result.error.message || messages.auth.validation,
      },
      status,
    )
  }

  if (isTokenPayload(result.data)) {
    clearPkceCookie(security)
    const { expiresAt } = applyTokenCookies(result.data, request)
    return jsonNoStore({
      authenticated: true,
      requiresConfirmation: false,
      email: result.data.user?.email?.trim().toLowerCase() ?? email,
      expiresAt,
      organizationId: null,
    })
  }

  return jsonNoStore({
    authenticated: false,
    requiresConfirmation: true,
    email,
    expiresAt: null,
    organizationId: null,
  })
}

export async function handleAuthLogout({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const messages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, messages)
  if (guard) return guard

  const accessToken = readAccessTokenCookie()
  const env = await getAuthServerEnv()
  if (env && accessToken) {
    const client = createAuthRestClient(env)
    await client.logout(accessToken, 'global')
  }

  clearSessionCookies(request)
  return noContentNoStore()
}

export async function handleAuthRefresh({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const messages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, messages)
  if (guard) return guard

  const result = await refreshSessionSerialized(request)
  if (!result.ok) {
    if (result.status === 503) return configMissing(messages)
    return jsonNoStore({ error: result.message, authenticated: false }, result.status)
  }

  return jsonNoStore({
    authenticated: true,
    email: result.tokens.user?.email?.trim().toLowerCase() ?? null,
    expiresAt: result.expiresAt,
    organizationId: readPublicAuthSession().organizationId,
  })
}

export async function handleAuthSession(): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  return jsonNoStore({
    ...readPublicAuthSession(),
    oauthGoogleEnabled: flags.oauthGoogleEnabled,
  })
}

export async function handleAuthForgotPassword({
  request,
}: {
  request: Request
}): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, baseMessages, 'recover')
  if (guard) return guard

  const env = await getAuthServerEnv()
  if (!env) return configMissing(baseMessages)
  const messages = getMessages(env.appLocale ?? flags.appLocale)

  const raw = await readJsonBody(request)
  const parsed = forgotBodySchema.safeParse(raw)
  if (!parsed.success) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const security = cookieSecurityFromRequest(request)
  const email = parsed.data.email.trim().toLowerCase()
  const redirectPath = safeAppRedirectPath(parsed.data.redirectTo, '/reset-password')
  const pkce = await createPkcePair()
  const state = randomUrlSafeString(16)
  setPkceCookie({ state, verifier: pkce.verifier, redirect: redirectPath, flow: 'email' }, security)

  const client = createAuthRestClient(env)
  // Anti-enumeration for unknown emails, while still surfacing Supabase 429 rate limits.
  const result = await client.recover({
    email,
    redirectTo: absoluteAppUrl(request, '/api/auth/callback'),
    codeChallenge: pkce.challenge,
    codeChallengeMethod: 's256',
  })

  if (
    !result.ok &&
    (result.error.status === 429 ||
      result.error.code === 'over_email_send_rate_limit' ||
      result.error.code === 'over_request_rate_limit')
  ) {
    clearPkceCookie(security)
    return jsonNoStore({ error: messages.auth.rateLimited }, 429)
  }

  return jsonNoStore({ ok: true })
}

export async function handleAuthResetPassword({
  request,
}: {
  request: Request
}): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, baseMessages)
  if (guard) return guard

  const env = await getAuthServerEnv()
  if (!env) return configMissing(baseMessages)
  const messages = getMessages(env.appLocale ?? flags.appLocale)

  const accessToken = readAccessTokenCookie()
  if (!accessToken) {
    return jsonNoStore({ error: messages.api.unauthorized }, 401)
  }

  const raw = await readJsonBody(request)
  const parsed = resetBodySchema.safeParse(raw)
  if (!parsed.success) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const client = createAuthRestClient(env)
  const result = await client.updateUser(accessToken, { password: parsed.data.password })
  if (!result.ok) {
    const status = mapAuthFailureStatus(result.error.status === 401 ? 401 : result.error.status)
    return jsonNoStore(
      {
        error:
          status === 429
            ? messages.auth.rateLimited
            : result.error.message || messages.auth.validation,
      },
      status,
    )
  }

  return jsonNoStore({ ok: true })
}

export async function handleAuthUserPatch({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const guard = assertMutatingGuards(request, baseMessages)
  if (guard) return guard

  const env = await getAuthServerEnv()
  if (!env) return configMissing(baseMessages)
  const messages = getMessages(env.appLocale ?? flags.appLocale)

  const accessToken = readAccessTokenCookie()
  if (!accessToken) {
    return jsonNoStore({ error: messages.api.unauthorized }, 401)
  }

  const raw = await readJsonBody(request)
  const parsed = userPatchSchema.safeParse(raw)
  if (!parsed.success) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const patch: { email?: string; password?: string } = {}
  if (parsed.data.email) patch.email = parsed.data.email.trim().toLowerCase()
  if (parsed.data.password) patch.password = parsed.data.password
  if (!patch.email && !patch.password) {
    return jsonNoStore({ error: messages.auth.validation }, 400)
  }

  const client = createAuthRestClient(env)
  const result = await client.updateUser(accessToken, patch)
  if (!result.ok) {
    const status = mapAuthFailureStatus(result.error.status)
    return jsonNoStore(
      {
        error:
          status === 429
            ? messages.auth.rateLimited
            : result.error.message || messages.auth.validation,
      },
      status,
    )
  }

  const updatedEmail = result.data.email?.trim().toLowerCase() ?? null
  const pendingEmail = result.data.new_email?.trim().toLowerCase() ?? null
  const requiresConfirmation = Boolean(
    pendingEmail || (patch.email && updatedEmail && updatedEmail !== patch.email),
  )

  return jsonNoStore({
    ok: true,
    email: updatedEmail,
    requiresConfirmation,
  })
}

/**
 * Google OAuth start: store PKCE + state in a short-lived HttpOnly cookie, then redirect
 * the browser to Supabase `/auth/v1/authorize` (which forwards to Google).
 */
export async function handleGoogleOAuthStart({ request }: { request: Request }): Promise<Response> {
  const flags = await getAuthRuntimeFlags()
  const baseMessages = getMessages(flags.appLocale)
  const wantsJson = acceptsJson(request)

  const ip = clientIpFromRequest(request)
  const limited = consumeRateLimit(`oauth-google:${ip}`)
  if (!limited.allowed) {
    return wantsJson
      ? rateLimited(limited.retryAfterSec, baseMessages)
      : redirectNoStore('/login?error=rate_limited')
  }

  const env = await getAuthServerEnv()
  const messages = getMessages(env?.appLocale ?? flags.appLocale)
  const googleEnabled = env?.oauthGoogleEnabled ?? flags.oauthGoogleEnabled
  if (!env || !googleEnabled) {
    return wantsJson ? configMissing(messages) : redirectNoStore('/login?error=config')
  }

  const url = new URL(request.url)
  const redirectPath = safeAppRedirectPath(url.searchParams.get('redirect'), '/')
  const security = cookieSecurityFromRequest(request)
  const pkce = await createPkcePair()
  const state = randomUrlSafeString(16)

  setPkceCookie({ state, verifier: pkce.verifier, redirect: redirectPath, flow: 'oauth' }, security)

  const authorizeUrl = buildOAuthAuthorizeUrl({
    supabaseUrl: env.supabaseUrl,
    provider: 'google',
    redirectTo: absoluteAppUrl(request, '/api/auth/callback'),
    codeChallenge: pkce.challenge,
    codeChallengeMethod: 's256',
    state,
  })

  return redirectNoStore(authorizeUrl)
}

/**
 * PKCE / email-confirm / recovery / OAuth callback.
 * Exchanges `code` + HttpOnly verifier cookie, verifies `state`, sets session cookies, redirects into the app.
 */
export async function handleAuthCallback({ request }: { request: Request }): Promise<Response> {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const errorCode = url.searchParams.get('error_code')
  const errorDescription =
    url.searchParams.get('error_description') || url.searchParams.get('error') || null

  const security = cookieSecurityFromRequest(request)
  const pkce = readPkceCookie()

  if (errorDescription) {
    clearPkceCookie(security)
    if (errorCode === 'otp_expired' || /otp_expired|expired/i.test(errorDescription)) {
      return redirectNoStore('/login?error=otp_expired')
    }
    if (errorCode === 'over_request_rate_limit' || /rate.?limit/i.test(errorDescription)) {
      return redirectNoStore('/login?error=rate_limited')
    }
    return redirectNoStore('/login?error=oauth_failed')
  }

  if (!code || !pkce?.verifier) {
    clearPkceCookie(security)
    return redirectNoStore('/login?error=pkce_missing')
  }

  const requiresState = pkce.flow !== 'email'
  if (
    (requiresState && (!state || !pkce.state || state !== pkce.state)) ||
    (state && state !== pkce.state)
  ) {
    clearPkceCookie(security)
    return redirectNoStore('/login?error=oauth_failed')
  }

  const env = await getAuthServerEnv()
  if (!env) {
    clearPkceCookie(security)
    return redirectNoStore('/login?error=config')
  }

  const client = createAuthRestClient(env)
  const result = await client.exchangePkce(code, pkce.verifier)
  clearPkceCookie(security)

  if (!result.ok) {
    if (result.error.status === 429 || result.error.code === 'over_request_rate_limit') {
      return redirectNoStore('/login?error=rate_limited')
    }
    if (result.error.code === 'otp_expired' || /otp_expired|expired/i.test(result.error.message)) {
      return redirectNoStore('/login?error=otp_expired')
    }
    return redirectNoStore('/login?error=oauth_failed')
  }

  applyTokenCookies(result.data, request)
  const redirectTo = safeAppRedirectPath(pkce.redirect, '/')
  return redirectNoStore(redirectTo)
}
