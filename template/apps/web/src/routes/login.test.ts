import { afterEach, describe, expect, it, vi } from 'vitest'

const { restoreSessionMock } = vi.hoisted(() => ({
  restoreSessionMock: vi.fn(),
}))

vi.mock('@/lib/auth-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth-client')>()
  return {
    ...actual,
    restoreSession: restoreSessionMock,
  }
})

import { Route } from './login'

describe('login route beforeLoad', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('skips restoreSession and does not redirect when reason is session-expired', async () => {
    const beforeLoad = Route.options.beforeLoad as (ctx: {
      search: { redirect?: string; reason?: 'session-expired' }
    }) => Promise<unknown>

    await expect(
      beforeLoad({ search: { reason: 'session-expired', redirect: '/dashboard' } }),
    ).resolves.toBeUndefined()
    expect(restoreSessionMock).not.toHaveBeenCalled()
  })

  it('redirects to target path when an active session is restored without session-expired reason', async () => {
    restoreSessionMock.mockResolvedValueOnce({
      session: {
        email: 'sari@example.com',
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
        organizationId: 'org-1',
      },
      expired: false,
    })

    const beforeLoad = Route.options.beforeLoad as (ctx: {
      search: { redirect?: string; reason?: 'session-expired' }
    }) => Promise<unknown>

    await expect(beforeLoad({ search: { redirect: '/orders' } })).rejects.toMatchObject({
      options: {
        href: '/orders',
        replace: true,
      },
    })
    expect(restoreSessionMock).toHaveBeenCalledTimes(1)
  })
})
