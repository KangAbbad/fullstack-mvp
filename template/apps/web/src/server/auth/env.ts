import { resolveLocale, type AppLocale } from '@starter/shared/i18n'

export type AuthServerEnv = {
  supabaseUrl: string
  publishableKey: string
  oauthGoogleEnabled?: boolean
  appLocale?: AppLocale
}

export type AuthRuntimeFlags = {
  oauthGoogleEnabled: boolean
  appLocale: AppLocale
}

type RawWorkerBindings = {
  SUPABASE_URL?: unknown
  SUPABASE_PUBLISHABLE_KEY?: unknown
  OAUTH_GOOGLE_ENABLED?: unknown
  APP_LOCALE?: unknown
  API_ORIGIN?: unknown
}

function readTrimmedString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function parseBooleanEnv(value: unknown, defaultValue = false): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
  }
  return defaultValue
}

async function readCloudflareBindings(): Promise<RawWorkerBindings> {
  try {
    const cf = await import('cloudflare:workers')
    return (cf.env as RawWorkerBindings | undefined) ?? {}
  } catch {
    // Outside Cloudflare Workers (local Vite / tests) — fall through to process.env.
    return {}
  }
}

function readProcessBindings(): RawWorkerBindings {
  if (typeof process === 'undefined' || !process.env) return {}
  return {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    OAUTH_GOOGLE_ENABLED: process.env.OAUTH_GOOGLE_ENABLED,
    APP_LOCALE: process.env.APP_LOCALE,
    API_ORIGIN: process.env.API_ORIGIN,
  }
}

/**
 * Read non-secret BFF runtime flags (`OAUTH_GOOGLE_ENABLED`, `APP_LOCALE`) per-request.
 * Safe to call even when Supabase credentials are not configured.
 */
export async function getAuthRuntimeFlags(): Promise<AuthRuntimeFlags> {
  const cfEnv = await readCloudflareBindings()
  const procEnv = readProcessBindings()

  const rawOAuth = cfEnv.OAUTH_GOOGLE_ENABLED ?? procEnv.OAUTH_GOOGLE_ENABLED
  const rawLocale =
    readTrimmedString(cfEnv.APP_LOCALE) ?? readTrimmedString(procEnv.APP_LOCALE) ?? undefined

  return {
    oauthGoogleEnabled: parseBooleanEnv(rawOAuth, false),
    appLocale: resolveLocale(rawLocale),
  }
}

/**
 * Resolve optional `API_ORIGIN` binding/env override for server-to-API proxy calls.
 */
export async function getServerApiOrigin(): Promise<string | undefined> {
  const cfEnv = await readCloudflareBindings()
  const procEnv = readProcessBindings()
  const raw = readTrimmedString(cfEnv.API_ORIGIN) ?? readTrimmedString(procEnv.API_ORIGIN)
  return raw ? raw.replace(/\/+$/, '') : undefined
}

/**
 * Read Supabase Auth env per-request (Workers inject bindings per isolate/request).
 * NEVER use `VITE_SUPABASE_*` here — Auth credentials stay server-only (BFF HttpOnly session).
 */
export async function getAuthServerEnv(): Promise<AuthServerEnv | null> {
  const cfEnv = await readCloudflareBindings()
  const procEnv = readProcessBindings()

  const supabaseUrl =
    readTrimmedString(cfEnv.SUPABASE_URL) ?? readTrimmedString(procEnv.SUPABASE_URL)
  const publishableKey =
    readTrimmedString(cfEnv.SUPABASE_PUBLISHABLE_KEY) ??
    readTrimmedString(procEnv.SUPABASE_PUBLISHABLE_KEY)

  if (!supabaseUrl || !publishableKey) return null

  const flags = await getAuthRuntimeFlags()
  return {
    supabaseUrl: supabaseUrl.replace(/\/+$/, ''),
    publishableKey,
    oauthGoogleEnabled: flags.oauthGoogleEnabled,
    appLocale: flags.appLocale,
  }
}
