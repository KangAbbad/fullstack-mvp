import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionExpiredError } from '@/lib/me'

const { restoreSessionMock, signOutMock, navigateMock, ensureQueryDataMock } = vi.hoisted(() => ({
  restoreSessionMock: vi.fn(),
  signOutMock: vi.fn(),
  navigateMock: vi.fn(),
  ensureQueryDataMock: vi.fn(),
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
    useNavigate: () => navigateMock,
    useRouterState: () => '/orders',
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
  useOptionalAppProfile: () => null,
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

import { AppLayout } from './app-layout'

describe('AppLayout session expiration handling', () => {
  afterEach(() => {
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
