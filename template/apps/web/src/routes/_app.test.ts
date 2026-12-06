import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionExpiredError } from '@/lib/me'

const { restoreSessionMock, signOutMock } = vi.hoisted(() => ({
  restoreSessionMock: vi.fn(),
  signOutMock: vi.fn(),
}))

vi.mock('@/lib/auth-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth-client')>()
  return {
    ...actual,
    restoreSession: restoreSessionMock,
    signOut: signOutMock,
  }
})

import { Route } from './_app'

describe('_app route beforeLoad', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('calls signOut before redirecting to /login?reason=session-expired when /api/me throws SessionExpiredError', async () => {
    vi.stubGlobal('window', {
      location: { origin: 'http://localhost:3000', pathname: '/orders', replace: vi.fn() },
    })

    restoreSessionMock.mockResolvedValueOnce({
      session: {
        email: 'sari@example.com',
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        organizationId: 'org-1',
      },
      expired: false,
    })
    signOutMock.mockResolvedValueOnce(undefined)

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    vi.spyOn(queryClient, 'ensureQueryData').mockRejectedValueOnce(new SessionExpiredError())

    const beforeLoad = Route.options.beforeLoad as (ctx: {
      context: { queryClient: QueryClient }
      location: { pathname: string }
    }) => Promise<unknown>

    await expect(
      beforeLoad({
        context: { queryClient },
        location: { pathname: '/orders' },
      }),
    ).rejects.toMatchObject({
      options: {
        to: '/login',
        search: {
          reason: 'session-expired',
          redirect: '/orders',
        },
        replace: true,
      },
    })

    expect(signOutMock).toHaveBeenCalledTimes(1)
  })
})
