import { describe, expect, it } from 'vitest'
import { CreateOrganizationInputSchema } from './contracts'
import {
  AuthErrorCodeSchema,
  PublicAuthSessionSchema,
  AVATAR_MAX_BYTES,
  AVATAR_PRESETS,
  MeResponseSchema,
  MembershipSchema,
  RoleSchema,
  avatarPresetPath,
  avatarPresetSchema,
  bearerAuthorizationSchema,
  mePath,
  pickRandomAvatarPreset,
  roleSchema,
} from './auth'

const organizationId = '10000000-0000-4000-8000-000000000001'
const userId = '10000000-0000-4000-8000-000000000002'

describe('auth contracts', () => {
  it('RoleSchema is an alias for roleSchema and only contains owner, admin, viewer', () => {
    expect(RoleSchema).toBe(roleSchema)
    expect(RoleSchema.options).toEqual(['owner', 'admin', 'viewer'])
  })

  it('MembershipSchema includes organization and role', () => {
    expect(
      MembershipSchema.parse({
        organizationId,
        organizationName: 'Starter Demo',
        role: 'owner',
      }),
    ).toEqual({
      organizationId,
      organizationName: 'Starter Demo',
      role: 'owner',
    })
  })

  it('MeResponseSchema accepts empty name, empty active organization, and applies avatar defaults', () => {
    const parsed = MeResponseSchema.parse({
      user: { id: userId, email: 'owner@example.com', fullName: null },
      memberships: [],
      activeOrganizationId: null,
    })

    expect(parsed.user.fullName).toBeNull()
    expect(parsed.user.avatarPreset).toBe('preset-01')
    expect(parsed.user.hasCustomAvatar).toBe(false)
    expect(parsed.user.avatarUrl).toBeNull()
    expect(parsed.activeOrganizationId).toBeNull()

    const customParsed = MeResponseSchema.parse({
      user: {
        id: userId,
        email: 'owner@example.com',
        fullName: 'Budi Santoso',
        avatarPreset: 'preset-15',
        hasCustomAvatar: true,
        avatarUrl: '/me/avatar?v=123',
      },
      memberships: [],
      activeOrganizationId: null,
    })
    expect(customParsed.user.avatarPreset).toBe('preset-15')
    expect(customParsed.user.hasCustomAvatar).toBe(true)
    expect(customParsed.user.avatarUrl).toBe('/me/avatar?v=123')

    expect(
      MeResponseSchema.safeParse({
        user: {
          id: userId,
          email: 'owner@example.com',
          fullName: null,
          avatarPreset: 'preset-16',
        },
        memberships: [],
        activeOrganizationId: null,
      }).success,
    ).toBe(false)
  })

  it('avatar constants and helpers cover all 15 presets and 2 MB limit', () => {
    expect(AVATAR_PRESETS).toHaveLength(15)
    expect(AVATAR_PRESETS[0]).toBe('preset-01')
    expect(AVATAR_PRESETS[14]).toBe('preset-15')
    expect(AVATAR_MAX_BYTES).toBe(2_097_152)

    expect(avatarPresetSchema.safeParse('preset-01').success).toBe(true)
    expect(avatarPresetSchema.safeParse('preset-15').success).toBe(true)
    expect(avatarPresetSchema.safeParse('preset-00').success).toBe(false)
    expect(avatarPresetSchema.safeParse('preset-16').success).toBe(false)

    expect(avatarPresetPath('preset-07')).toBe('/avatars/preset-07.webp')

    for (let i = 0; i < 20; i += 1) {
      expect(AVATAR_PRESETS).toContain(pickRandomAvatarPreset())
    }
  })

  it('current session path is GET /me', () => {
    expect(mePath).toBe('/me')
  })

  it('auth header must be Bearer and contain token', () => {
    expect(bearerAuthorizationSchema.parse('Bearer access-token')).toBe('Bearer access-token')
    expect(bearerAuthorizationSchema.safeParse('Bearer ').success).toBe(false)
    expect(bearerAuthorizationSchema.safeParse('Basic access-token').success).toBe(false)
  })
})

describe('auth session, error codes, organization input', () => {
  it('PublicAuthSessionSchema validates with optional flags', () => {
    const base = { authenticated: true, email: 'a@b.co', expiresAt: 1, organizationId: null }
    expect(PublicAuthSessionSchema.safeParse(base).success).toBe(true)
    expect(PublicAuthSessionSchema.safeParse({ ...base, oauthGoogleEnabled: true }).success).toBe(
      true,
    )
    expect(PublicAuthSessionSchema.safeParse({ ...base, oauthGoogleEnabled: 'yes' }).success).toBe(
      false,
    )
    expect(PublicAuthSessionSchema.safeParse({ email: 'a@b.co' }).success).toBe(false)
  })

  it('AuthErrorCodeSchema accepts known codes only', () => {
    for (const c of AuthErrorCodeSchema.options)
      expect(AuthErrorCodeSchema.safeParse(c).success).toBe(true)
    expect(AuthErrorCodeSchema.safeParse('nope').success).toBe(false)
  })

  it('CreateOrganizationInputSchema trims and validates name', () => {
    expect(CreateOrganizationInputSchema.parse({ name: '  Acme ' })).toEqual({ name: 'Acme' })
    expect(CreateOrganizationInputSchema.safeParse({ name: '   ' }).success).toBe(false)
    expect(CreateOrganizationInputSchema.safeParse({ name: 'x'.repeat(121) }).success).toBe(false)
    expect(CreateOrganizationInputSchema.safeParse({}).success).toBe(false)
  })
})
