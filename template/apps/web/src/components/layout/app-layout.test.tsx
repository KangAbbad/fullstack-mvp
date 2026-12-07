import type { MeResponseDTO } from '@starter/shared/auth'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionExpiredError } from '@/lib/me'
import type { AppProfile } from '@/stores/profile'

const {
  restoreSessionMock,
  signOutMock,
  navigateMock,
  ensureQueryDataMock,
  useOptionalAppProfileMock,
  pathnameMock,
} = vi.hoisted(() => ({
  restoreSessionMock: vi.fn(),
  signOutMock: vi.fn(),
  navigateMock: vi.fn(),
  ensureQueryDataMock: vi.fn(),
  useOptionalAppProfileMock: vi.fn<() => AppProfile | null>(() => null),
  pathnameMock: { current: '/orders' },
}))

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>()
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void)) => {
      effect()
    },
  }
})

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Outlet: () => <div data-testid="route-outlet">outlet-content</div>,
    useNavigate: () => navigateMock,
    useRouterState: () => pathnameMock.current,
  }
})

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>()
  return {
    ...actual,
    useQueryClient: () => ({ ensureQueryData: ensureQueryDataMock }),
  }
})

vi.mock('@/lib/use-app-profile', () => ({
  useOptionalAppProfile: () => useOptionalAppProfileMock(),
}))

vi.mock('@/lib/auth-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth-client')>()
  return {
    ...actual,
    isLogoutInProgress: () => false,
    restoreSession: restoreSessionMock,
    signOut: signOutMock,
  }
})

vi.mock('@/components/auth/session-watch', () => ({
  SessionWatch: () => null,
}))

vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => (
    <div data-testid="app-shell">{children}</div>
  ),
}))

vi.mock('@/components/auth/access', () => ({
  NoOrganizationAccess: () => <div data-testid="organization-onboarding">onboarding-ui</div>,
  Forbidden: () => <div data-testid="forbidden-ui">forbidden-ui</div>,
}))

import { AppLayout } from './app-layout'

const baseMe: MeResponseDTO = {
  user: {
    id: '10000000-0000-4000-8000-000000000002',
    email: 'sari@example.com',
    fullName: 'Sari Wulandari',
    avatarPreset: 'preset-01',
    hasCustomAvatar: false,
    avatarUrl: '/avatars/preset-01.webp',
  },
  memberships: [],
  activeOrganizationId: null,
}

const ownerMe: MeResponseDTO = {
  ...baseMe,
  memberships: [
    {
      organizationId: '10000000-0000-4000-8000-000000000001',
      organizationName: 'Studio Nusantara',
      role: 'owner',
    },
  ],
  activeOrganizationId: '10000000-0000-4000-8000-000000000001',
}

describe('AppLayout session expiration handling', () => {
  afterEach(() => {
    pathnameMock.current = '/orders'
    useOptionalAppProfileMock.mockImplementation(() => null)
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('calls signOut before navigating to /login?reason=session-expired when ensureQueryData throws SessionExpiredError', async () => {
    vi.stubGlobal('window', {
      location: { origin: 'http://localhost:3000', pathname: '/orders' },
    })

    const order: string[] = []
    restoreSessionMock.mockResolvedValueOnce({
      session: {
        email: 'sari@example.com',
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        organizationId: 'org-1',
      },
      expired: false,
    })
    ensureQueryDataMock.mockRejectedValueOnce(new SessionExpiredError())
    signOutMock.mockImplementationOnce(async () => {
      order.push('signOut')
    })
    navigateMock.mockImplementationOnce(async () => {
      order.push('navigate')
    })

    AppLayout()
    await vi.waitFor(() => {
      expect(navigateMock).toHaveBeenCalledTimes(1)
    })

    expect(order).toEqual(['signOut', 'navigate'])
    expect(navigateMock).toHaveBeenCalledWith({
      to: '/login',
      search: {
        redirect: '/orders',
        reason: 'session-expired',
      },
      replace: true,
    })
  })
})

describe('AppLayout organization onboarding gating', () => {
  afterEach(() => {
    pathnameMock.current = '/orders'
    useOptionalAppProfileMock.mockImplementation(() => null)
    vi.clearAllMocks()
  })

  it('renders onboarding inside AppShell when role is null on non-profile routes and transitions to Outlet when owner membership is added', () => {
    pathnameMock.current = '/'
    useOptionalAppProfileMock.mockReturnValue({
      me: baseMe,
      role: null,
      access: 'no-organization',
    })

    const onboardingHtml = renderToStaticMarkup(<AppLayout />)
    expect(onboardingHtml).toContain('data-testid="app-shell"')
    expect(onboardingHtml).toContain('data-testid="organization-onboarding"')
    expect(onboardingHtml).not.toContain('data-testid="route-outlet"')

    useOptionalAppProfileMock.mockReturnValue({
      me: ownerMe,
      role: 'owner',
      access: 'allow',
    })

    const dashboardHtml = renderToStaticMarkup(<AppLayout />)
    expect(dashboardHtml).toContain('data-testid="app-shell"')
    expect(dashboardHtml).toContain('data-testid="route-outlet"')
    expect(dashboardHtml).not.toContain('data-testid="organization-onboarding"')
  })

  it('does not block /profile when access is no-organization', () => {
    pathnameMock.current = '/profile'
    useOptionalAppProfileMock.mockReturnValue({
      me: baseMe,
      role: null,
      access: 'no-organization',
    })

    const profileHtml = renderToStaticMarkup(<AppLayout />)
    expect(profileHtml).toContain('data-testid="app-shell"')
    expect(profileHtml).toContain('data-testid="route-outlet"')
    expect(profileHtml).not.toContain('data-testid="organization-onboarding"')
  })

  it('renders Forbidden when role lacks permission for admin settings routes', () => {
    pathnameMock.current = '/settings/users'
    useOptionalAppProfileMock.mockReturnValue({
      me: {
        ...baseMe,
        memberships: [
          {
            organizationId: '10000000-0000-4000-8000-000000000001',
            organizationName: 'Studio Nusantara',
            role: 'viewer',
          },
        ],
        activeOrganizationId: '10000000-0000-4000-8000-000000000001',
      },
      role: 'viewer',
      access: 'forbidden',
    })

    const forbiddenHtml = renderToStaticMarkup(<AppLayout />)
    expect(forbiddenHtml).toContain('data-testid="app-shell"')
    expect(forbiddenHtml).toContain('data-testid="forbidden-ui"')
    expect(forbiddenHtml).not.toContain('data-testid="route-outlet"')
  })
})
