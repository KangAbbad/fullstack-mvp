import { describe, expect, it } from 'vitest'
import { AppLocaleSchema, getMessages, resolveLocale } from './i18n'

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

describe('i18n', () => {
  it('AppLocaleSchema accepts only id and en', () => {
    expect(AppLocaleSchema.safeParse('id').success).toBe(true)
    expect(AppLocaleSchema.safeParse('en').success).toBe(true)
    expect(AppLocaleSchema.safeParse('fr').success).toBe(false)
  })

  it('resolveLocale falls back to id', () => {
    expect(resolveLocale(undefined)).toBe('id')
    expect(resolveLocale(null)).toBe('id')
    expect(resolveLocale('')).toBe('id')
    expect(resolveLocale('fr')).toBe('id')
    expect(resolveLocale('en')).toBe('en')
    expect(resolveLocale(' EN-us ')).toBe('en')
    expect(resolveLocale('id-ID')).toBe('id')
  })

  it('id and en have identical keys and non-empty strings', () => {
    const idKeys = keys(getMessages('id')).sort()
    expect(keys(getMessages('en')).sort()).toEqual(idKeys)
    for (const l of ['id', 'en'] as const) {
      for (const k of idKeys) {
        const v = k
          .split('.')
          .reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], getMessages(l))
        expect(typeof v === 'string' && v.length > 0).toBe(true)
      }
    }
  })

  it('getMessages differs per locale and covers auth errors', () => {
    expect(getMessages('en').auth.credentials).not.toBe(getMessages('id').auth.credentials)
    for (const k of [
      'rateLimited',
      'config',
      'credentials',
      'pkceMissing',
      'oauthFailed',
      'otpExpired',
      'validation',
    ]) {
      expect(getMessages('id').auth).toHaveProperty(k)
    }
  })

  it('covers onboarding copy for id and en with matching non-empty keys', () => {
    const idOnboarding = getMessages('id').onboarding
    const enOnboarding = getMessages('en').onboarding
    const requiredKeys = [
      'title',
      'subtitle',
      'ownerTitle',
      'ownerDescription',
      'orgNameLabel',
      'orgNamePlaceholder',
      'submitButton',
      'submittingButton',
      'successToast',
      'errorFallback',
      'memberTitle',
      'memberDescription',
      'reloadButton',
      'reloadingButton',
      'signOutButton',
    ] as const

    expect(Object.keys(enOnboarding).sort()).toEqual(Object.keys(idOnboarding).sort())
    for (const k of requiredKeys) {
      expect(idOnboarding).toHaveProperty(k)
      expect(enOnboarding).toHaveProperty(k)
      expect(idOnboarding[k].trim().length).toBeGreaterThan(0)
      expect(enOnboarding[k].trim().length).toBeGreaterThan(0)
      expect(enOnboarding[k]).not.toBe(idOnboarding[k])
    }
  })
})
