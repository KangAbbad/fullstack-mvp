import { getMessages } from '@starter/shared/i18n'
import { appLocale } from '@/lib/login'

/** Bilingual (`id`/`en`) shell copy resolved from `VITE_APP_LOCALE` via `@starter/shared`. */
export const shellCopy = getMessages(appLocale).shell
