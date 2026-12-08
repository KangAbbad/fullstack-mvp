import type { MeResponseDTO, RoleDTO } from '@starter/shared/auth'
import { Link, useRouterState } from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { AppLogoMark } from '@/components/layout/app-logo'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { shellCopy } from '@/components/layout/shell-copy'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { isNavActive, pageTitle, visibleNav } from '@/lib/access'
import { STARTER_TYPE, type StarterArchetype } from '@/lib/starter-type'
import { uiStore } from '@/stores/ui'

const THEME_STORAGE_KEY = 'starter-app:theme'

function resolveSubRouteInfo(
  pathname: string,
): { label: string; parentTo: '/' | '/settings/users' } | null {
  if (pathname === '/settings/users' || pathname.startsWith('/settings/users/')) {
    return { label: shellCopy.users, parentTo: '/settings/users' }
  }
  if (pathname === '/settings/audit-logs' || pathname.startsWith('/settings/audit-logs/')) {
    return { label: shellCopy.auditLogs, parentTo: '/settings/users' }
  }
  return null
}

export function AppShell({
  me,
  role,
  archetype = STARTER_TYPE,
  children,
}: {
  me: MeResponseDTO
  role: RoleDTO | null
  archetype?: StarterArchetype
  children: ReactNode
}) {
  const activePathname = useRouterState({ select: (state) => state.location.pathname })
  const ssrSidebarOpen = useRouterState({
    select: (state) => {
      for (const match of state.matches ?? []) {
        const val = (match.context as { ssrSidebarOpen?: boolean } | undefined)?.ssrSidebarOpen
        if (typeof val === 'boolean') return val
      }
      return undefined
    },
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (savedTheme === 'light' || savedTheme === 'dark') {
        uiStore.theme.set(savedTheme)
      }
    } catch {
      // Ignore storage access errors.
    }
  }, [])

  const sectionTitle = pageTitle(activePathname)
  const subRoute = resolveSubRouteInfo(activePathname)
  const breadcrumbTrail = subRoute ? (
    <>
      <BreadcrumbItem className="hidden md:inline-flex">
        <BreadcrumbLink asChild className="inline-flex min-h-6 items-center">
          <Link to={subRoute.parentTo}>{sectionTitle}</Link>
        </BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator className="hidden md:inline-flex" />
      <BreadcrumbItem className="min-w-0">
        <BreadcrumbPage className="truncate">{subRoute.label}</BreadcrumbPage>
      </BreadcrumbItem>
    </>
  ) : (
    <BreadcrumbItem className="min-w-0">
      <BreadcrumbPage className="truncate">{sectionTitle}</BreadcrumbPage>
    </BreadcrumbItem>
  )

  if (archetype === 'minimal') {
    const nav = visibleNav(role)
    return (
      <div className="flex min-h-svh flex-col bg-background text-foreground">
        <header className="sticky top-0 z-30 border-b border-border bg-card">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-display text-base font-bold"
            >
              <AppLogoMark size="sm" />
              <span>__PROJECT_NAME__</span>
            </Link>
            <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
              {nav.map((item) => (
                <Button
                  key={item.id}
                  asChild
                  variant={isNavActive(activePathname, item.to) ? 'secondary' : 'ghost'}
                  size="sm"
                >
                  <Link to={item.to}>{item.label}</Link>
                </Button>
              ))}
              <Button
                asChild
                variant={isNavActive(activePathname, '/profile') ? 'secondary' : 'ghost'}
                size="sm"
              >
                <Link to="/profile">{pageTitle('/profile')}</Link>
              </Button>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    )
  }

  return (
    <SidebarProvider ssrOpen={ssrSidebarOpen}>
      <AppSidebar me={me} role={role} />
      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-card px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-14">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 h-4" />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap overflow-hidden">
                <BreadcrumbItem className="hidden sm:inline-flex">
                  <BreadcrumbLink asChild className="inline-flex min-h-6 items-center">
                    <Link to="/">__PROJECT_NAME__</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:inline-flex" />
                {breadcrumbTrail}
              </BreadcrumbList>
            </Breadcrumb>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
