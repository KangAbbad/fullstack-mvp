import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import type { PkceCookiePayload } from './pkce'
import { parsePkceCookiePayload, serializePkceCookiePayload } from './pkce'
import {
  ACCESS_COOKIE_HOST,
  ACCESS_COOKIE_LOCAL,
  LEGACY_SESSION_COOKIE_NAME,
  ORG_COOKIE_NAME,
  PKCE_COOKIE_HOST,
  PKCE_COOKIE_LOCAL,
  PKCE_COOKIE_MAX_AGE_SEC,
  REFRESH_COOKIE_HOST,
  REFRESH_COOKIE_LOCAL,
  REFRESH_COOKIE_MAX_AGE_SEC,
  accessCookieName,
  pkceCookieName,
  refreshCookieName,
  type CookieSecurity,
} from './cookie-parse'

export type { CookieSecurity } from './cookie-parse'
export {
  ACCESS_COOKIE_HOST,
  ACCESS_COOKIE_LOCAL,
  REFRESH_COOKIE_HOST,
  REFRESH_COOKIE_LOCAL,
  PKCE_COOKIE_HOST,
  PKCE_COOKIE_LOCAL,
  ORG_COOKIE_NAME,
  LEGACY_SESSION_COOKIE_NAME,
  REFRESH_COOKIE_MAX_AGE_SEC,
  PKCE_COOKIE_MAX_AGE_SEC,
  cookieSecurityFromRequest,
  accessCookieName,
  refreshCookieName,
  pkceCookieName,
  parseNamedCookie,
  readAccessTokenFromHeader,
  readRefreshTokenFromHeader,
} from './cookie-parse'

function baseCookieOptions(secure: boolean) {
  return {
    httpOnly: true as const,
    secure,
    sameSite: 'lax' as const,
    path: '/',
  }
}

function tryGetCookie(name: string): string | undefined {
  try {
    return getCookie(name)
  } catch {
    // Outside TanStack Start request ALS (unit tests).
    return undefined
  }
}

export function readAccessTokenCookie(): string | undefined {
  return tryGetCookie(ACCESS_COOKIE_HOST) ?? tryGetCookie(ACCESS_COOKIE_LOCAL)
}

export function readRefreshTokenCookie(): string | undefined {
  return tryGetCookie(REFRESH_COOKIE_HOST) ?? tryGetCookie(REFRESH_COOKIE_LOCAL)
}

export function readOrgCookie(): string | undefined {
  return tryGetCookie(ORG_COOKIE_NAME)
}

export function readPkceCookie(): PkceCookiePayload | null {
  return parsePkceCookiePayload(tryGetCookie(PKCE_COOKIE_HOST) ?? tryGetCookie(PKCE_COOKIE_LOCAL))
}

export function setAccessTokenCookie(token: string, maxAgeSec: number, security: CookieSecurity) {
  const name = accessCookieName(security.secure)
  // Clear the other variant so local↔HTTPS switches do not leave stale cookies.
  // RFC 6265bis requires `__Host-*` deletions to always include `secure: true`.
  deleteCookie(
    security.secure ? ACCESS_COOKIE_LOCAL : ACCESS_COOKIE_HOST,
    baseCookieOptions(!security.secure),
  )
  setCookie(name, token, {
    ...baseCookieOptions(security.secure),
    maxAge: Math.max(0, Math.floor(maxAgeSec)),
  })
}

export function setRefreshTokenCookie(token: string, security: CookieSecurity) {
  const name = refreshCookieName(security.secure)
  deleteCookie(
    security.secure ? REFRESH_COOKIE_LOCAL : REFRESH_COOKIE_HOST,
    baseCookieOptions(!security.secure),
  )
  setCookie(name, token, {
    ...baseCookieOptions(security.secure),
    maxAge: REFRESH_COOKIE_MAX_AGE_SEC,
  })
}

export function setOrgCookie(organizationId: string, maxAgeSec: number, security: CookieSecurity) {
  setCookie(ORG_COOKIE_NAME, organizationId, {
    ...baseCookieOptions(security.secure),
    maxAge: Math.max(0, Math.floor(maxAgeSec)),
  })
}

export function setPkceCookie(payload: PkceCookiePayload, security: CookieSecurity) {
  const name = pkceCookieName(security.secure)
  deleteCookie(
    security.secure ? PKCE_COOKIE_LOCAL : PKCE_COOKIE_HOST,
    baseCookieOptions(!security.secure),
  )
  setCookie(name, serializePkceCookiePayload(payload), {
    ...baseCookieOptions(security.secure),
    maxAge: PKCE_COOKIE_MAX_AGE_SEC,
  })
}

export function clearAuthCookies(_security?: CookieSecurity) {
  // RFC 6265bis: `__Host-*` cookies must always set `secure: true`, even on deletion.
  const hostOpts = baseCookieOptions(true)
  const localOpts = baseCookieOptions(false)
  deleteCookie(ACCESS_COOKIE_HOST, hostOpts)
  deleteCookie(ACCESS_COOKIE_LOCAL, localOpts)
  deleteCookie(REFRESH_COOKIE_HOST, hostOpts)
  deleteCookie(REFRESH_COOKIE_LOCAL, localOpts)
  deleteCookie(PKCE_COOKIE_HOST, hostOpts)
  deleteCookie(PKCE_COOKIE_LOCAL, localOpts)
  deleteCookie(ORG_COOKIE_NAME, hostOpts)
  deleteCookie(ORG_COOKIE_NAME, localOpts)
  // ADR 0002 `starter_app_session` / org bridge leftovers after BFF migration.
  deleteCookie(LEGACY_SESSION_COOKIE_NAME, hostOpts)
  deleteCookie(LEGACY_SESSION_COOKIE_NAME, localOpts)
}

export function clearPkceCookie(_security?: CookieSecurity) {
  deleteCookie(PKCE_COOKIE_HOST, baseCookieOptions(true))
  deleteCookie(PKCE_COOKIE_LOCAL, baseCookieOptions(false))
}
