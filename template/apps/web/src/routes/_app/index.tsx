import { createFileRoute } from '@tanstack/react-router'
import { PageHeader } from '@/components/layout/page-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { appLocale } from '@/lib/login'
import { useAppProfile } from '@/lib/use-app-profile'

const homeCopy = {
  id: {
    title: 'Beranda',
    organization: 'Organisasi',
    accountStatus: 'Status akun',
    active: 'Aktif',
    readyTitle: 'Siap dibangun',
    readyBody:
      'Ganti halaman ini dengan beranda publik, workspace, atau tampilan utama sesuai ide aplikasi Anda.',
  },
  en: {
    title: 'Home',
    organization: 'Organization',
    accountStatus: 'Account status',
    active: 'Active',
    readyTitle: 'Ready to build',
    readyBody:
      'Replace this page with a public landing page, workspace, or primary view tailored to your product.',
  },
}[appLocale]

export const Route = createFileRoute('/_app/')({
  head: () => ({
    meta: [{ title: '__PROJECT_NAME__' }],
  }),
  component: StarterHomePage,
})

function StarterHomePage() {
  const { me } = useAppProfile()
  const activeOrg =
    me?.memberships.find((m) => m.organizationId === me.activeOrganizationId)?.organizationName ??
    '__PROJECT_NAME__'

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title={homeCopy.title} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {homeCopy.organization}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tracking-tight">{activeOrg}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {homeCopy.accountStatus}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold tracking-tight">{homeCopy.active}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {homeCopy.readyTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{homeCopy.readyBody}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
