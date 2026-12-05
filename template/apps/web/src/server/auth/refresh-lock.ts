import { getMessages } from '@starter/shared/i18n'
import { createAuthRestClient, type AuthTokenSuccess } from './auth-rest'
import {
  readAccessTokenCookie,
  readAccessTokenFromHeader,
  readRefreshTokenCookie,
  readRefreshTokenFromHeader,
} from './cookies'
import { getAuthRuntimeFlags, getAuthServerEnv } from './env'
import { decodeAccessJwtClaims } from './jwt'
import { applyTokenCookies, clearSessionCookies } from './session'

/** Refresh when access JWT expires within this skew (clock skew + concurrent SSR). */
export const ACCESS_NEAR_EXPIRY_SKEW_SEC = 60

/**
 * Short plain-data reuse cache window (ms), safely within Supabase Auth's 10s
 * refresh token reuse interval. Never stores Promises or I/O handles across requests.
 */
export const REFRESH_REUSE_CACHE_TTL_MS = 5_000
const MAX_RECENT_REFRESH_ENTRIES = 256

export type SerializedRefreshSuccess = {
  ok: true
  tokens: AuthTokenSuccess
  expiresAt: number
}

export type SerializedRefreshFailure = {
  ok: false
  status: number
  message: string
}

export type SerializedRefreshResult = SerializedRefreshSuccess | SerializedRefreshFailure

export type ResolveProxyAccessResult = {
  accessToken: string | null
  didRefresh: boolean
  refreshFailed: SerializedRefreshFailure | null
}

type CachedRefreshTokens = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  cachedAtMs: number
}

const recentRefreshByTokenHash = new Map<string, CachedRefreshTokens>()

export function resetRefreshLockForTests() {
  recentRefreshByTokenHash.clear()
}

export function isAccessTokenNearExpiry(
  accessToken: string | null | undefined,
  nowSec = Math.floor(Date.now() / 1000),
  skewSec = ACCESS_NEAR_EXPIRY_SKEW_SEC,
): boolean {
  if (!accessToken) return true
  const claims = decodeAccessJwtClaims(accessToken)
  if (!claims?.exp || !Number.isFinite(claims.exp)) return true
  return claims.exp <= nowSec + skewSec
}

function readRefreshToken(request: Request, override?: string): string | undefined {
  if (override) return override
  return readRefreshTokenCookie() ?? readRefreshTokenFromHeader(request.headers.get('cookie'))
}

function readAccessToken(request: Request): string | null {
  return readAccessTokenCookie() ?? readAccessTokenFromHeader(request.headers.get('cookie')) ?? null
}

async function hashRefreshToken(refreshToken: string): Promise<string> {
  const bytes = new TextEncoder().encode(refreshToken)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function readCachedRefresh(tokenHash: string, nowMs: number): CachedRefreshTokens | null {
  const entry = recentRefreshByTokenHash.get(tokenHash)
  if (!entry) return null
  if (nowMs - entry.cachedAtMs >= REFRESH_REUSE_CACHE_TTL_MS) {
    recentRefreshByTokenHash.delete(tokenHash)
    return null
  }
  return entry
}

function writeCachedRefresh(tokenHash: string, entry: CachedRefreshTokens, nowMs: number) {
  for (const [key, value] of recentRefreshByTokenHash.entries()) {
    if (nowMs - value.cachedAtMs >= REFRESH_REUSE_CACHE_TTL_MS) {
      recentRefreshByTokenHash.delete(key)
    }
  }
  if (recentRefreshByTokenHash.size >= MAX_RECENT_REFRESH_ENTRIES) {
    const oldestKey = recentRefreshByTokenHash.keys().next().value
    if (oldestKey) recentRefreshByTokenHash.delete(oldestKey)
  }
  recentRefreshByTokenHash.set(tokenHash, entry)
}

function toTokenSuccess(cached: CachedRefreshTokens): AuthTokenSuccess {
  const claims = decodeAccessJwtClaims(cached.accessToken)
  return {
    access_token: cached.accessToken,
    refresh_token: cached.refreshToken,
    expires_at: cached.expiresAt,
    ...(claims?.email ? { user: { email: claims.email } } : {}),
  }
}

function safeClearSessionCookies(request: Request) {
  try {
    clearSessionCookies(request)
  } catch {
    // Outside TanStack Start ALS (unit tests) — response still 401.
  }
}

function safeApplyTokenCookies(tokens: AuthTokenSuccess, request: Request) {
  try {
    return applyTokenCookies(tokens, request)
  } catch {
    const claims = decodeAccessJwtClaims(tokens.access_token)
    const expiresAt =
      typeof tokens.expires_at === 'number' && Number.isFinite(tokens.expires_at)
        ? Math.floor(tokens.expires_at)
        : (claims?.exp ?? Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600))
    return { expiresAt }
  }
}

function applyTokensForRequest(
  tokens: AuthTokenSuccess,
  request: Request,
  applyCookies?: typeof applyTokenCookies,
) {
  if (applyCookies) {
    return applyCookies(tokens, request)
  }
  return safeApplyTokenCookies(tokens, request)
}

export type RefreshSessionOptions = {
  refreshToken?: string
  /** Test seam: override Auth env lookup. */
  getEnv?: typeof getAuthServerEnv
  /** Test seam: override Auth REST client factory. */
  createClient?: typeof createAuthRestClient
  /** Test seam: observe/override response cookie application. */
  applyCookies?: typeof applyTokenCookies
  /** Test seam: deterministic clock in ms. */
  nowMs?: () => number
}

/**
 * Cloudflare `workerd`-safe token refresh:
 * - Never shares in-flight `fetch()` Promises across `Request` contexts.
 * - Caches only plain `{ accessToken, refreshToken, expiresAt }` briefly by token hash.
 * - Always calls `applyTokenCookies` on the caller's own `Request` context.
 */
export async function refreshSessionSerialized(
  request: Request,
  options?: RefreshSessionOptions,
): Promise<SerializedRefreshResult> {
  const now = options?.nowMs ?? Date.now
  const flags = await getAuthRuntimeFlags()
  const fallbackMessages = getMessages(flags.appLocale)

  const refreshToken = readRefreshToken(request, options?.refreshToken)
  if (!refreshToken) {
    safeClearSessionCookies(request)
    return { ok: false, status: 401, message: fallbackMessages.api.unauthorized }
  }

  const tokenHash = await hashRefreshToken(refreshToken)
  const cached = readCachedRefresh(tokenHash, now())
  if (cached) {
    const tokens = toTokenSuccess(cached)
    const { expiresAt } = applyTokensForRequest(tokens, request, options?.applyCookies)
    return { ok: true, tokens, expiresAt }
  }

  const getEnv = options?.getEnv ?? getAuthServerEnv
  const createClient = options?.createClient ?? createAuthRestClient

  const env = await getEnv()
  if (!env) {
    return { ok: false, status: 503, message: fallbackMessages.auth.config }
  }

  const messages = getMessages(env.appLocale ?? flags.appLocale)
  const client = createClient(env)
  const result = await client.refreshGrant(refreshToken)

  if (!result.ok) {
    if (result.error.status !== 429) {
      const raceCached = readCachedRefresh(tokenHash, now())
      if (raceCached) {
        const tokens = toTokenSuccess(raceCached)
        const { expiresAt } = applyTokensForRequest(tokens, request, options?.applyCookies)
        return { ok: true, tokens, expiresAt }
      }
      safeClearSessionCookies(request)
    }

    return {
      ok: false,
      status: result.error.status === 429 ? 429 : 401,
      message: result.error.status === 429 ? messages.auth.rateLimited : messages.api.unauthorized,
    }
  }

  const { expiresAt } = applyTokensForRequest(result.data, request, options?.applyCookies)
  writeCachedRefresh(
    tokenHash,
    {
      accessToken: result.data.access_token,
      refreshToken: result.data.refresh_token,
      expiresAt,
      cachedAtMs: now(),
    },
    now(),
  )

  return { ok: true, tokens: result.data, expiresAt }
}

/**
 * Resolve a usable access JWT for the API proxy / SSR bootstrap.
 * Proactively refreshes when missing or near expiry.
 */
export async function resolveProxyAccessToken(
  request: Request,
  options?: RefreshSessionOptions,
): Promise<ResolveProxyAccessResult> {
  const accessToken = readAccessToken(request)
  const refreshToken = readRefreshToken(request, options?.refreshToken)

  if (!isAccessTokenNearExpiry(accessToken)) {
    return { accessToken, didRefresh: false, refreshFailed: null }
  }

  if (!refreshToken) {
    // Still usable if present and not actually expired (near-expiry without refresh cookie).
    if (accessToken && !isAccessTokenNearExpiry(accessToken, Math.floor(Date.now() / 1000), 0)) {
      return { accessToken, didRefresh: false, refreshFailed: null }
    }
    return { accessToken: null, didRefresh: false, refreshFailed: null }
  }

  const refreshed = await refreshSessionSerialized(request, { ...options, refreshToken })
  if (!refreshed.ok) {
    return { accessToken: null, didRefresh: false, refreshFailed: refreshed }
  }

  return {
    accessToken: refreshed.tokens.access_token,
    didRefresh: true,
    refreshFailed: null,
  }
}
