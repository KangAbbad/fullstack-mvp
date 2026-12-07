import type { MeResponseDTO, MembershipDTO } from '@starter/shared/auth'
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { activeRole } from './access'
import { createOrganizationAndRefresh } from './organizations'
import { ApiClientRequestError } from '@/services/http'
import { createOrganizationRequest } from '@/services/organizations'
import { profileStore } from '@/stores/profile'
import { sessionStore } from '@/stores/session'

const userId = '10000000-0000-4000-8000-000000000002'
const orgId = '10000000-0000-4000-8000-000000000001'

const initialMe: MeResponseDTO = {
  user: {
    id: userId,
    email: 'owner@example.com',
    fullName: 'Sari Wulandari',
    avatarPreset: 'preset-01',
    hasCustomAvatar: false,
    avatarUrl: '/avatars/preset-01.webp',
  },
  memberships: [],
  activeOrganizationId: null,
}

const createdMembership: MembershipDTO = {
  organizationId: orgId,
  organizationName: 'Acme Studio',
  role: 'owner',
}

const refreshedMe: MeResponseDTO = {
  ...initialMe,
  memberships: [createdMembership],
  activeOrganizationId: orgId,
}

afterEach(() => {
  profileStore.current.set(null)
  sessionStore.current.set(null)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('createOrganizationRequest', () => {
  it('validates input before issuing a request', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    await expect(createOrganizationRequest({ name: '   ' })).rejects.toMatchObject({
      name: 'ApiClientRequestError',
      status: 400,
      code: 'validation_error',
    } satisfies Partial<ApiClientRequestError>)

    await expect(createOrganizationRequest({ name: 'a'.repeat(121) })).rejects.toMatchObject({
      name: 'ApiClientRequestError',
      status: 400,
      code: 'validation_error',
    } satisfies Partial<ApiClientRequestError>)

    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('sends POST /api/organizations with credentials include and trimmed payload', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(createdMembership), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const result = await createOrganizationRequest({ name: '  Acme Studio  ' })
    expect(result).toEqual(createdMembership)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0] ?? []
    expect(url).toBe('/api/organizations')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('include')
    expect(init?.body).toBe(JSON.stringify({ name: 'Acme Studio' }))
    expect(init?.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    })
  })

  it('surfaces API error responses as ApiClientRequestError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'unauthorized', message: 'Autentikasi diperlukan.' },
        }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )

    await expect(createOrganizationRequest({ name: 'Acme Studio' })).rejects.toMatchObject({
      name: 'ApiClientRequestError',
      status: 401,
      code: 'unauthorized',
      message: 'Autentikasi diperlukan.',
    } satisfies Partial<ApiClientRequestError>)
  })
})

describe('createOrganizationAndRefresh', () => {
  it('refreshes [me] query and updates profileStore so activeRole becomes owner', async () => {
    sessionStore.current.set({
      email: initialMe.user.email,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      organizationId: null,
    })
    profileStore.current.set({
      me: initialMe,
      role: null,
      access: 'no-organization',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['me'], initialMe)

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(createdMembership), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(refreshedMe), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const result = await createOrganizationAndRefresh({
      name: '  Acme Studio  ',
      queryClient,
      pathname: '/',
    })

    expect(result).toEqual({
      membership: createdMembership,
      me: refreshedMe,
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['me'] })
    expect(queryClient.getQueryData(['me'])).toEqual(refreshedMe)

    const updatedProfile = profileStore.current.peek()
    expect(updatedProfile).not.toBeNull()
    expect(updatedProfile?.me).toEqual(refreshedMe)
    expect(updatedProfile?.role).toBe('owner')
    expect(updatedProfile?.access).toBe('allow')
    expect(activeRole(updatedProfile?.me)).toBe('owner')
    expect(updatedProfile?.me.activeOrganizationId).toBe(orgId)

    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('/api/organizations')
    expect(fetchSpy.mock.calls[1]?.[0]).toBe('/api/me')
  })

  it('propagates errors without mutating [me] or profileStore', async () => {
    sessionStore.current.set({
      email: initialMe.user.email,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      organizationId: null,
    })
    profileStore.current.set({
      me: initialMe,
      role: null,
      access: 'no-organization',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['me'], initialMe)

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'database_unavailable', message: 'Database tidak tersedia.' },
        }),
        {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )

    await expect(
      createOrganizationAndRefresh({ name: 'Acme Studio', queryClient }),
    ).rejects.toMatchObject({
      name: 'ApiClientRequestError',
      status: 503,
      code: 'database_unavailable',
    } satisfies Partial<ApiClientRequestError>)

    expect(queryClient.getQueryData(['me'])).toEqual(initialMe)
    expect(profileStore.current.peek()).toEqual({
      me: initialMe,
      role: null,
      access: 'no-organization',
    })
  })
})
