import { z } from 'zod/v4-mini'

/** Peran keanggotaan organisasi. Sama dengan enum database `app_role`. */
export const ROLE_LIST = ['owner', 'admin', 'viewer'] as const

export type RoleDTO = (typeof ROLE_LIST)[number]

export const RoleDTOSchema = Object.assign(
  z.union([z.literal('owner'), z.literal('admin'), z.literal('viewer')]),
  { options: ROLE_LIST },
)

export const MembershipDTOSchema = z.object({
  organizationId: z.uuid(),
  organizationName: z.string().check(z.minLength(1)),
  role: RoleDTOSchema,
})

export type MembershipDTO = z.infer<typeof MembershipDTOSchema>

export const AVATAR_PRESET_LIST = [
  'preset-01',
  'preset-02',
  'preset-03',
  'preset-04',
  'preset-05',
  'preset-06',
  'preset-07',
  'preset-08',
  'preset-09',
  'preset-10',
  'preset-11',
  'preset-12',
  'preset-13',
  'preset-14',
  'preset-15',
] as const

export type AvatarPresetIdDTO = (typeof AVATAR_PRESET_LIST)[number]

export const AvatarPresetDTOSchema = z.union([
  z.literal('preset-01'),
  z.literal('preset-02'),
  z.literal('preset-03'),
  z.literal('preset-04'),
  z.literal('preset-05'),
  z.literal('preset-06'),
  z.literal('preset-07'),
  z.literal('preset-08'),
  z.literal('preset-09'),
  z.literal('preset-10'),
  z.literal('preset-11'),
  z.literal('preset-12'),
  z.literal('preset-13'),
  z.literal('preset-14'),
  z.literal('preset-15'),
])

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/** Pick a random default avatar preset ID from the 15 built-in presets. */
export function pickRandomAvatarPreset(): AvatarPresetIdDTO {
  return AVATAR_PRESET_LIST[Math.floor(Math.random() * AVATAR_PRESET_LIST.length)] ?? 'preset-01'
}

/** Build the static public URL path for a given avatar preset ID. */
export function avatarPresetPath(preset: AvatarPresetIdDTO): string {
  return `/avatars/${preset}.webp`
}

export const MeResponseDTOSchema = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.email(),
    fullName: z.nullable(z.string()),
    avatarPreset: z._default(AvatarPresetDTOSchema, 'preset-01'),
    hasCustomAvatar: z._default(z.boolean(), false),
    avatarUrl: z._default(z.nullable(z.string()), null),
  }),
  memberships: z.array(MembershipDTOSchema),
  activeOrganizationId: z.nullable(z.uuid()),
})

export type MeResponseDTO = z.infer<typeof MeResponseDTOSchema>

/**
 * Kontrak auth (ADR 0008 API-owned Auth BFF):
 * - Browser → same-origin `/api/auth/*` (diteruskan `apps/web` ke `apps/api` `/auth/*` via
 *   Service Binding); cookie HttpOnly dikelola `apps/api` dan diteruskan dua arah (`Cookie` /
 *   `Set-Cookie`) — JS tidak pernah menerima access/refresh token.
 * - Browser/SSR → same-origin `/api/...` dengan `credentials: 'same-origin'`; `apps/web`
 *   meneruskan `Cookie` ke `apps/api` (dan menyalin `Set-Cookie` dengan `private, no-store`),
 *   sedangkan `apps/api` memverifikasi `Authorization: Bearer <access>` atau cookie HttpOnly
 *   melalui JWKS + serialized refresh.
 * - `MeResponseDTO` / `GET /me` tetap payload non-secret (profil + memberships).
 */
export const mePath = '/me'

export const AUTH_ROUTE_PREFIX = '/auth'
export const WEB_AUTH_ROUTE_PREFIX = '/api/auth'

export const AUTH_ROUTE_SEGMENTS = {
  login: '/login',
  signup: '/signup',
  logout: '/logout',
  refresh: '/refresh',
  session: '/session',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  user: '/user',
  oauthGoogleStart: '/oauth/google/start',
  callback: '/callback',
} as const

export type AuthRouteKey = keyof typeof AUTH_ROUTE_SEGMENTS

function buildAuthPaths<P extends string>(prefix: P) {
  return {
    login: `${prefix}${AUTH_ROUTE_SEGMENTS.login}`,
    signup: `${prefix}${AUTH_ROUTE_SEGMENTS.signup}`,
    logout: `${prefix}${AUTH_ROUTE_SEGMENTS.logout}`,
    refresh: `${prefix}${AUTH_ROUTE_SEGMENTS.refresh}`,
    session: `${prefix}${AUTH_ROUTE_SEGMENTS.session}`,
    forgotPassword: `${prefix}${AUTH_ROUTE_SEGMENTS.forgotPassword}`,
    resetPassword: `${prefix}${AUTH_ROUTE_SEGMENTS.resetPassword}`,
    user: `${prefix}${AUTH_ROUTE_SEGMENTS.user}`,
    oauthGoogleStart: `${prefix}${AUTH_ROUTE_SEGMENTS.oauthGoogleStart}`,
    callback: `${prefix}${AUTH_ROUTE_SEGMENTS.callback}`,
  } as const
}

/** API worker auth route paths (`/auth/*`), mounted by `apps/api`. */
export const authApiPaths = buildAuthPaths(AUTH_ROUTE_PREFIX)

/** Browser same-origin BFF route paths (`/api/auth/*`), proxied by `apps/web` to `apps/api`. */
export const webAuthPaths = buildAuthPaths(WEB_AUTH_ROUTE_PREFIX)

/** Strip the `/api` proxy prefix from `/api/auth/*` paths to match `apps/api` `/auth/*`. */
export function toApiAuthPath(webPath: string): string {
  return webPath.replace(/^\/api(?=\/auth(?:\/|$))/, '')
}

/** True when a pathname targets either `/api/auth/*` (web) or `/auth/*` (api). */
export function isAuthRoutePath(pathname: string): boolean {
  return (
    pathname === AUTH_ROUTE_PREFIX ||
    pathname.startsWith(`${AUTH_ROUTE_PREFIX}/`) ||
    pathname === WEB_AUTH_ROUTE_PREFIX ||
    pathname.startsWith(`${WEB_AUTH_ROUTE_PREFIX}/`)
  )
}

/** Bearer yang disuntikkan server atau diproses oleh middleware API worker. */
export const BearerAuthorizationDTOSchema = z
  .string({ error: 'Header Authorization wajib' })
  .check(z.regex(/^Bearer\s+\S+$/, { error: 'Authorization harus berupa Bearer token' }))

/** Compatibility aliases kept until Task 15 removes barrel/legacy names. */
export const RoleSchema = RoleDTOSchema
export const roleSchema = RoleDTOSchema
export type Role = RoleDTO
export const MembershipSchema = MembershipDTOSchema
export type Membership = MembershipDTO
export const AVATAR_PRESETS = AVATAR_PRESET_LIST
export type AvatarPresetId = AvatarPresetIdDTO
export const avatarPresetSchema = AvatarPresetDTOSchema
export const MeResponseSchema = MeResponseDTOSchema
export type MeResponse = MeResponseDTO
export const bearerAuthorizationSchema = BearerAuthorizationDTOSchema

export const AUTH_ERROR_CODE_LIST = [
  'rate_limited',
  'config',
  'pkce_missing',
  'oauth_failed',
  'otp_expired',
  'invalid_credentials',
  'validation_failed',
  'csrf_forbidden',
  'session_expired',
] as const

export type AuthErrorCode = (typeof AUTH_ERROR_CODE_LIST)[number]

export const AuthErrorCodeSchema = Object.assign(
  z.union([
    z.literal('rate_limited'),
    z.literal('config'),
    z.literal('pkce_missing'),
    z.literal('oauth_failed'),
    z.literal('otp_expired'),
    z.literal('invalid_credentials'),
    z.literal('validation_failed'),
    z.literal('csrf_forbidden'),
    z.literal('session_expired'),
  ]),
  { options: AUTH_ERROR_CODE_LIST },
)

/** Standard error envelope returned by `/auth/*` (and `/api/auth/*`) BFF endpoints. */
export const AuthErrorResponseDTOSchema = z.object({
  error: z.string().check(z.minLength(1)),
  code: z.optional(AuthErrorCodeSchema),
  authenticated: z.optional(z.boolean()),
})

export type AuthErrorResponseDTO = z.infer<typeof AuthErrorResponseDTOSchema>

/** Non-secret session payload returned by the BFF `/api/auth/session` (`/auth/session`). */
export const PublicAuthSessionSchema = z.object({
  authenticated: z.boolean(),
  email: z.nullable(z.string()),
  expiresAt: z.nullable(z.number()),
  organizationId: z.nullable(z.string()),
  requiresConfirmation: z.optional(z.boolean()),
  oauthGoogleEnabled: z.optional(z.boolean()),
})

export type PublicAuthSession = z.infer<typeof PublicAuthSessionSchema>
export const AuthSessionResponseDTOSchema = PublicAuthSessionSchema
export type AuthSessionResponseDTO = PublicAuthSession
