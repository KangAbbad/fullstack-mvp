import { Link } from '@tanstack/react-router'
import { ArrowRightIcon, CheckCircle2Icon, LayersIcon, ShieldCheckIcon } from 'lucide-react'
import { AppLogoMark } from '@/components/layout/app-logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { appLocale } from '@/lib/login'

const landingCopy = {
  id: {
    signIn: 'Masuk',
    getStarted: 'Mulai Gratis',
    eyebrow: 'Workspace SaaS Siap Pakai',
    headline: 'Kelola tim dan operasional Anda dalam satu tempat.',
    subheadline:
      'Masuk untuk mengelola organisasi, mengundang anggota tim, dan memantau seluruh aktivitas secara aman.',
    primaryCta: 'Buat Akun Sekarang',
    secondaryCta: 'Sudah Punya Akun',
    features: [
      {
        title: 'Multi-Organisasi & Peran',
        body: 'Pisahkan ruang kerja antar-organisasi dengan peran Owner, Admin, dan Viewer.',
        icon: 'layers' as const,
      },
      {
        title: 'Akses Aman',
        body: 'Sesi terenkripsi di server dan kontrol akses berbasis peran sejak hari pertama.',
        icon: 'shield' as const,
      },
      {
        title: 'Riwayat Aktivitas Jelas',
        body: 'Pantau perubahan penting oleh setiap anggota tim lewat log audit terstruktur.',
        icon: 'check' as const,
      },
    ],
  },
  en: {
    signIn: 'Sign in',
    getStarted: 'Get started',
    eyebrow: 'Ready-to-Launch SaaS Workspace',
    headline: 'Manage your team and operations in one place.',
    subheadline:
      'Sign in to set up your organization, invite team members, and keep every workflow organized.',
    primaryCta: 'Create Free Account',
    secondaryCta: 'Sign In',
    features: [
      {
        title: 'Multi-Organization & Roles',
        body: 'Keep workspaces cleanly separated with Owner, Admin, and Viewer permissions.',
        icon: 'layers' as const,
      },
      {
        title: 'Secure Access',
        body: 'Server-managed sessions and role-based access control from day one.',
        icon: 'shield' as const,
      },
      {
        title: 'Clear Activity History',
        body: 'Track key team updates with a structured, searchable audit trail.',
        icon: 'check' as const,
      },
    ],
  },
}[appLocale]

function FeatureIcon({ kind }: { kind: 'layers' | 'shield' | 'check' }) {
  if (kind === 'layers') return <LayersIcon aria-hidden="true" className="size-5 text-primary" />
  if (kind === 'shield') {
    return <ShieldCheckIcon aria-hidden="true" className="size-5 text-primary" />
  }
  return <CheckCircle2Icon aria-hidden="true" className="size-5 text-primary" />
}

export function SaasLanding() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display text-lg font-bold">
            <AppLogoMark size="sm" />
            <span>__PROJECT_NAME__</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Button asChild variant="ghost">
              <Link to="/login">{landingCopy.signIn}</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">{landingCopy.getStarted}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-12 sm:px-6 sm:py-16">
        <section className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <span className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1 text-sm font-medium text-muted-foreground">
            {landingCopy.eyebrow}
          </span>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-[-0.02em] text-foreground sm:text-5xl">
            {landingCopy.headline}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {landingCopy.subheadline}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/signup">
                <span>{landingCopy.primaryCta}</span>
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/login">{landingCopy.secondaryCta}</Link>
            </Button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {landingCopy.features.map((feature) => (
            <Card key={feature.title}>
              <CardHeader className="gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10">
                  <FeatureIcon kind={feature.icon} />
                </div>
                <CardTitle className="text-lg font-semibold">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  )
}
