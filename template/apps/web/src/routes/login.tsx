import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, redirect, useRouter } from '@tanstack/react-router'
import { CircleAlertIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useState, type FormEvent } from 'react'
import { AppLogoMark } from '@/components/layout/app-logo'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { fetchOauthGoogleEnabled, restoreSession, signIn } from '@/lib/auth-client'
import {
  authUi,
  loginCallbackErrorMessage,
  loginCopy,
  loginFieldErrors,
  loginSchema,
  parseLoginCallbackError,
  type LoginCallbackError,
} from '@/lib/login'
import { meQueryOptions } from '@/lib/me'
import { safeInternalPath } from '@/lib/session'

type LoginSearch = {
  redirect?: string
  reason?: 'session-expired'
  error?: LoginCallbackError
}

export const Route = createFileRoute('/login')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    const redirectTo =
      typeof search.redirect === 'string' ? safeInternalPath(search.redirect) : null
    const next: LoginSearch = {}
    if (redirectTo) next.redirect = redirectTo
    if (search.reason === 'session-expired') next.reason = 'session-expired'
    const callbackError = parseLoginCallbackError(search.error)
    if (callbackError) next.error = callbackError
    return next
  },
  beforeLoad: async ({ search }) => {
    if (search.reason === 'session-expired') return
    const restored = await restoreSession()
    if (restored.session && !restored.expired) {
      throw redirect({
        href: safeInternalPath(search.redirect) ?? '/',
        replace: true,
      })
    }
    if (restored.expired) {
      const searchNext: { redirect?: string; reason: 'session-expired' } = {
        reason: 'session-expired',
      }
      if (search.redirect) searchNext.redirect = search.redirect
      throw redirect({
        to: '/login',
        search: searchNext,
        replace: true,
      })
    }
  },
  head: () => ({
    meta: [{ title: `${authUi.login.title} - __PROJECT_NAME__` }],
  }),
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const router = useRouter()
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldError, setFieldError] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [oauthGoogleEnabled, setOauthGoogleEnabled] = useState(false)
  const expired = search.reason === 'session-expired'

  useLayoutEffect(() => {
    document.title = `${authUi.login.title} - __PROJECT_NAME__`
  }, [])

  useEffect(() => {
    let active = true
    void fetchOauthGoogleEnabled().then((enabled) => {
      if (active) setOauthGoogleEnabled(enabled)
    })
    return () => {
      active = false
    }
  }, [])

  async function submitLoginForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      setFieldError(loginFieldErrors(parsed.error))
      setFormError(null)
      return
    }

    setFieldError({})
    setFormError(null)
    setPending(true)
    try {
      const result = await signIn(parsed.data.email, parsed.data.password)
      queryClient.setQueryData(meQueryOptions().queryKey, result.me)
      await router.invalidate()
      await navigate({ href: safeInternalPath(search.redirect) ?? '/' })
    } catch (error) {
      setFormError(error instanceof Error ? error.message : loginCopy.unknown)
    } finally {
      setPending(false)
    }
  }

  const expiredBanner = expired ? (
    <div
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
    >
      <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{loginCopy.expired}</p>
    </div>
  ) : null

  const callbackErrorBanner = search.error ? (
    <div
      role="alert"
      data-testid="login-callback-error"
      className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"
    >
      <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{loginCallbackErrorMessage(search.error)}</p>
    </div>
  ) : null

  const formErrorAlert = formError ? (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"
    >
      <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{formError}</p>
    </div>
  ) : null

  const submitLabel = pending ? authUi.login.pending : authUi.login.submit

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-105 rounded-[28px] border border-border bg-card p-6 text-card-foreground sm:p-8">
        <div className="flex items-center gap-3">
          <AppLogoMark size="lg" />
          <p className="font-display text-base font-bold tracking-tight text-foreground">
            __PROJECT_NAME__
          </p>
        </div>

        <h1 className="mt-6 font-display text-2xl leading-tight font-extrabold tracking-[-0.03em] text-foreground sm:text-3xl">
          {authUi.login.title}
        </h1>

        <form noValidate className="mt-6 flex flex-col gap-4" onSubmit={submitLoginForm}>
          {expiredBanner}
          {callbackErrorBanner}
          {formErrorAlert}

          <FormField label={authUi.login.email} htmlFor="email" required error={fieldError.email}>
            <Input
              id="email"
              name="email"
              type="email"
              value={email}
              autoComplete="username"
              required
              disabled={pending}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>

          <FormField
            label={authUi.login.password}
            htmlFor="password"
            required
            error={fieldError.password}
          >
            <Input
              id="password"
              name="password"
              type="password"
              value={password}
              autoComplete="current-password"
              required
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>

          <Button type="submit" size="lg" loading={pending} className="mt-1 w-full">
            {submitLabel}
          </Button>
        </form>

        {oauthGoogleEnabled ? (
          <div className="mt-4 flex flex-col gap-3">
            <div
              className="flex items-center gap-3 text-xs text-muted-foreground"
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-border" />
              <span>{authUi.login.or}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button asChild variant="outline" size="lg" className="w-full">
              <a
                href={
                  search.redirect
                    ? `/api/auth/oauth/google/start?redirect=${encodeURIComponent(search.redirect)}`
                    : '/api/auth/oauth/google/start'
                }
              >
                {authUi.login.google}
              </a>
            </Button>
          </div>
        ) : null}

        <p className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
          <Link to="/forgot-password" className="font-medium text-primary hover:underline">
            {authUi.login.forgot}
          </Link>
          <span>
            {authUi.login.noAccount}{' '}
            <Link to="/signup" className="font-medium text-primary hover:underline">
              {authUi.login.signup}
            </Link>
          </span>
        </p>
      </section>
    </main>
  )
}
