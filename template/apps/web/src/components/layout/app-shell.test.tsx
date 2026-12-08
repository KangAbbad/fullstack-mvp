import type { MeResponseDTO } from '@starter/shared/auth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from './app-shell'
import { SaasLanding } from './saas-landing'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({
      to,
      children,
      ...rest
    }: {
      to: string
      children?: ReactNode
      [key: string]: unknown
    }) => (
      <a href={to} {...rest}>
        {children}
      </a>
    ),
    useNavigate: () => vi.fn(),
    useRouterState: ({ select }: { select: (state: unknown) => unknown }) =>
      select({
        location: { pathname: '/' },
        matches: [],
      }),
  }
})

const sampleMe: MeResponseDTO = {
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'owner@example.com',
    fullName: 'Owner Demo',
    avatarPreset: 'preset-01',
    hasCustomAvatar: false,
    avatarUrl: null,
  },
  activeOrganizationId: '00000000-0000-4000-8000-000000000010',
  memberships: [
    {
      organizationId: '00000000-0000-4000-8000-000000000010',
      organizationName: 'Demo Org',
      role: 'owner',
    },
  ],
}

describe('AppShell archetypes & SaasLanding', () => {
  it('renders dashboard archetype with sidebar navigation', () => {
    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AppShell me={sampleMe} role="owner" archetype="dashboard">
          <div>dashboard-body</div>
        </AppShell>
      </QueryClientProvider>,
    )
    expect(html).toContain('dashboard-body')
    expect(html).toContain('data-slot="sidebar"')
  })

  it('renders minimal archetype as a clean top-bar layout without sidebar', () => {
    const html = renderToStaticMarkup(
      <AppShell me={sampleMe} role="owner" archetype="minimal">
        <div>minimal-body</div>
      </AppShell>,
    )
    expect(html).toContain('minimal-body')
    expect(html).not.toContain('data-slot="sidebar"')
    expect(html).toContain('href="/profile"')
  })

  it('renders SaasLanding with login and signup call-to-actions', () => {
    const html = renderToStaticMarkup(<SaasLanding />)
    expect(html).toContain('href="/login"')
    expect(html).toContain('href="/signup"')
  })
})
