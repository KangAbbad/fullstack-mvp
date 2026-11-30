import { useSelector } from '@legendapp/state/react'
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { PageNavigationIsland } from '@/components/layout/page-navigation-island'
import { getApiBaseUrl } from '@/lib/api'
import { meSnapshotStorageKey } from '@/lib/session'
import { cn } from '@/lib/utils'
import { uiStore } from '@/stores/ui'
import appCss from '@/styles/app.css?url'

function buildEarlyDashboardScript(apiBaseUrl: string): string {
  const safeBase = JSON.stringify(apiBaseUrl)
  const safeMeKey = JSON.stringify(meSnapshotStorageKey)
  return `(function(){try{if(location.pathname!=="/")return;var s=sessionStorage.getItem(${safeMeKey});if(!s)return;var snap=JSON.parse(s);var orgId=snap&&snap.me&&snap.me.activeOrganizationId;if(!orgId)return;var tok=null,now=Date.now();for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&/^sb-[a-z0-9-]+-auth-token$/i.test(k)){var raw=localStorage.getItem(k);if(!raw)continue;var obj=JSON.parse(raw);if(obj&&obj.access_token&&obj.expires_at&&obj.expires_at*1000>now+60000){tok=obj.access_token;break}}}if(!tok)return;var parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());var y,m,d;for(var j=0;j<parts.length;j++){if(parts[j].type==="year")y=parts[j].value;else if(parts[j].type==="month")m=parts[j].value;else if(parts[j].type==="day")d=parts[j].value}if(!y||!m||!d)return;var today=y+"-"+m+"-"+d,from=today,to=today;var url=${safeBase}+"/organizations/"+orgId+"/dashboard?from="+from+"&to="+to;window.__MANATEK_EARLY_DASHBOARD__={orgId:orgId,from:from,to:to,promise:fetch(url,{method:"GET",headers:{Accept:"application/json",Authorization:"Bearer "+tok},cache:"no-store"})};}catch(_){}})();`
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  head: ({ matches }) => {
    const isSsrAuthenticated = matches.some((match) =>
      Boolean((match.context as { ssrAuthenticated?: boolean } | undefined)?.ssrAuthenticated),
    )

    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title: '__PROJECT_NAME__' },
        { name: 'description', content: 'Aplikasi keuangan internal __PROJECT_NAME__' },
      ],
      links: [
        { rel: 'stylesheet', href: appCss },
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      ],
      scripts: isSsrAuthenticated ? [] : [{ children: buildEarlyDashboardScript(getApiBaseUrl()) }],
    }
  },
  shellComponent: RootDocument,
  component: RootComponent,
  notFoundComponent: NotFound,
})

function RootComponent() {
  return (
    <>
      <PageNavigationIsland />
      <Outlet />
    </>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  const theme = useSelector(uiStore.theme)

  return (
    <html lang="id" className={cn(theme === 'dark' && 'dark')}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function NotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center bg-background px-4 py-10 text-foreground">
      <section className="rounded-[28px] border border-border bg-card p-6 text-card-foreground sm:p-8">
        <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Halaman yang Anda buka tidak tersedia.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[#cdffad] active:scale-[0.98]"
          >
            Kembali ke dasbor
          </Link>
        </div>
      </section>
    </main>
  )
}
