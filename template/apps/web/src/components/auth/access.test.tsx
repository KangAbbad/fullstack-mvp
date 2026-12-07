import type { MeResponseDTO, MembershipDTO } from '@starter/shared/auth'
import { getMessages } from '@starter/shared/i18n'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { navigateMock, signOutMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(async () => undefined),
  signOutMock: vi.fn(async () => undefined),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
    useNavigate: () => navigateMock,
  }
})

vi.mock('@/lib/auth-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth-client')>()
  return {
    ...actual,
    signOut: signOutMock,
  }
})

import {
  NoOrganizationAccess,
  OrganizationOnboarding,
  refreshOnboardingAccess,
  signOutFromOnboarding,
  submitOrganizationCreation,
  validateOrganizationName,
} from './access'
import { activeRole } from '@/lib/access'
import { appLocale } from '@/lib/login'
import { profileStore } from '@/stores/profile'
import { sessionStore } from '@/stores/session'
import { toastStore } from '@/stores/toast'

const userId = '10000000-0000-4000-8000-000000000010'
const orgId = '10000000-0000-4000-8000-000000000011'

const emptyMe: MeResponseDTO = {
  user: {
    id: userId,
    email: 'founder@example.com',
    fullName: 'Sari Wulandari',
    avatarPreset: 'preset-01',
    hasCustomAvatar: false,
    avatarUrl: '/avatars/preset-01.webp',
  },
  memberships: [],
  activeOrganizationId: null,
}

const ownerMembership: MembershipDTO = {
  organizationId: orgId,
  organizationName: 'Studio Nusantara',
  role: 'owner',
}

const ownerMe: MeResponseDTO = {
  ...emptyMe,
  memberships: [ownerMembership],
  activeOrganizationId: orgId,
}

const viewerMe: MeResponseDTO = {
  ...emptyMe,
  memberships: [
    {
      organizationId: orgId,
      organizationName: 'Studio Nusantara',
      role: 'viewer',
    },
  ],
  activeOrganizationId: orgId,
}

afterEach(() => {
  profileStore.current.set(null)
  sessionStore.current.set(null)
  toastStore.items.set([])
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('OrganizationOnboarding UI', () => {
  it('renders both owner creation form and member invitation actions without text-xs or clickable divs', () => {
    const queryClient = new QueryClient()
    const messages = getMessages(appLocale)
    const copy = messages.onboarding

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <NoOrganizationAccess />
      </QueryClientProvider>,
    )

    expect(html).toContain(copy.title)
    expect(html).toContain(copy.subtitle)
    expect(html).toContain(copy.ownerTitle)
    expect(html).toContain(copy.ownerDescription)
    expect(html).toContain(copy.orgNameLabel)
    expect(html).toContain(copy.orgNamePlaceholder)
    expect(html).toContain(copy.submitButton)
    expect(html).toContain(copy.memberTitle)
    expect(html).toContain(copy.memberDescription)
    expect(html).toContain(copy.reloadButton)
    expect(html).toContain(copy.signOutButton)
    expect(html).toContain('<form')
    expect(html).toContain('name="organizationName"')
    expect(html).toContain('type="submit"')
    expect(html).not.toContain('text-xs')
    expect(
      renderToStaticMarkup(
        <QueryClientProvider client={queryClient}>
          <OrganizationOnboarding />
        </QueryClientProvider>,
      ),
    ).toContain(copy.title)
  })
})

describe('validateOrganizationName', () => {
  it('rejects empty, whitespace-only, and over-120-character organization names', () => {
    const messages = getMessages('id')

    expect(validateOrganizationName('', 'id')).toEqual({
      success: false,
      error: messages.organization.nameRequired,
    })
    expect(validateOrganizationName('   ', 'id')).toEqual({
      success: false,
      error: messages.organization.nameRequired,
    })
    expect(validateOrganizationName('x'.repeat(121), 'id')).toEqual({
      success: false,
      error: messages.organization.nameTooLong,
    })
  })

  it('trims and accepts valid organization names', () => {
    expect(validateOrganizationName('  Studio Nusantara  ', 'id')).toEqual({
      success: true,
      name: 'Studio Nusantara',
    })
  })
})

describe('submitOrganizationCreation', () => {
  it('returns field validation error and skips API request for invalid names', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const idMessages = getMessages('id')

    const emptyResult = await submitOrganizationCreation({
      rawName: '   ',
      queryClient,
      locale: 'id',
    })
    expect(emptyResult).toEqual({
      ok: false,
      fieldError: idMessages.organization.nameRequired,
    })

    const longResult = await submitOrganizationCreation({
      rawName: 'a'.repeat(121),
      queryClient,
      locale: 'id',
    })
    expect(longResult).toEqual({
      ok: false,
      fieldError: idMessages.organization.nameTooLong,
    })

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(toastStore.items.get()).toHaveLength(0)
  })

  it('creates organization, refreshes [me], updates profileStore to owner, and shows success toast', async () => {
    sessionStore.current.set({
      email: emptyMe.user.email,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      organizationId: null,
    })
    profileStore.current.set({
      me: emptyMe,
      role: null,
      access: 'no-organization',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['me'], emptyMe)

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerMembership), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(ownerMe), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const result = await submitOrganizationCreation({
      rawName: '  Studio Nusantara  ',
      queryClient,
      locale: 'id',
      pathname: '/',
    })

    expect(result).toEqual({ ok: true })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('/api/organizations')
    expect(fetchSpy.mock.calls[1]?.[0]).toBe('/api/me')

    const updatedProfile = profileStore.current.peek()
    expect(updatedProfile?.role).toBe('owner')
    expect(updatedProfile?.access).toBe('allow')
    expect(activeRole(updatedProfile?.me)).toBe('owner')

    const toasts = toastStore.items.get()
    expect(toasts).toHaveLength(1)
    expect(toasts[0]?.variant).toBe('success')
    expect(toasts[0]?.message).toBe(getMessages('id').onboarding.successToast)
  })

  it('returns formError when organization creation API fails', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'internal_error', message: 'Gagal menyimpan organisasi.' },
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    )

    const result = await submitOrganizationCreation({
      rawName: 'Studio Nusantara',
      queryClient,
      locale: 'id',
    })

    expect(result).toEqual({
      ok: false,
      formError: 'Gagal menyimpan organisasi.',
    })
    expect(toastStore.items.get()).toHaveLength(0)
  })
})

describe('member onboarding actions', () => {
  it('refreshOnboardingAccess clears cache, re-fetches /api/me, and transitions invited members', async () => {
    sessionStore.current.set({
      email: emptyMe.user.email,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      organizationId: null,
    })
    profileStore.current.set({
      me: emptyMe,
      role: null,
      access: 'no-organization',
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    queryClient.setQueryData(['me'], emptyMe)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(viewerMe), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const result = await refreshOnboardingAccess({ queryClient, pathname: '/' })

    expect(result).toEqual({ me: viewerMe, role: 'viewer' })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['me'] })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('/api/me')
    expect(profileStore.current.peek()).toEqual({
      me: viewerMe,
      role: 'viewer',
      access: 'allow',
    })
  })

  it('signOutFromOnboarding calls signOut({ keepProfile: true }), clears queryClient, and navigates to /login', async () => {
    profileStore.current.set({
      me: emptyMe,
      role: null,
      access: 'no-organization',
    })

    const queryClient = new QueryClient()
    queryClient.setQueryData(['me'], emptyMe)
    const clearSpy = vi.spyOn(queryClient, 'clear')

    await signOutFromOnboarding({ queryClient, navigate: navigateMock })

    expect(signOutMock).toHaveBeenCalledWith({ keepProfile: true })
    expect(clearSpy).toHaveBeenCalledTimes(1)
    expect(navigateMock).toHaveBeenCalledWith({ to: '/login', replace: true })
    expect(profileStore.current.peek()).toBeNull()
  })
})
