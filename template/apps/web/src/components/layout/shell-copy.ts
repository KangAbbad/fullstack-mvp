import { appLocale } from '@/lib/login'

/** Bilingual (`id`/`en`) shell copy resolved from `VITE_APP_LOCALE` via `@starter/shared` locale. */
const shellCopyCatalog = {
  id: { users: 'Pengguna', auditLogs: 'Riwayat audit' },
  en: { users: 'Users', auditLogs: 'Audit log' },
} as const

export const shellCopy = shellCopyCatalog[appLocale]
