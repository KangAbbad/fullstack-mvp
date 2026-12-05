import { getMessages, resolveLocale, type AppLocale, type Messages } from '@starter/shared/i18n'
import type { Context } from 'hono'
import type { ApiEnv } from '../env'
import type { RepositoryError } from './errors'

export type ApiMessages = Messages & {
  avatar: {
    mimeType: string
    fileRequired: string
    fileEmpty: string
    tooLarge: string
    storageUnavailable: string
  }
}

const avatarMessages: Record<AppLocale, ApiMessages['avatar']> = {
  id: {
    mimeType: 'Format avatar harus JPEG, PNG, atau WebP.',
    fileRequired: 'File avatar wajib diisi.',
    fileEmpty: 'File avatar kosong.',
    tooLarge: 'Ukuran avatar melebihi 2 MB.',
    storageUnavailable: 'Penyimpanan berkas belum dikonfigurasi.',
  },
  en: {
    mimeType: 'Avatar must be a JPEG, PNG, or WebP image.',
    fileRequired: 'An avatar file is required.',
    fileEmpty: 'The avatar file is empty.',
    tooLarge: 'The avatar exceeds 2 MB.',
    storageUnavailable: 'File storage is not configured.',
  },
}

/** Resolves API messages from `APP_LOCALE` (`id` by default) using the shared catalog. */
export function messagesFromEnv(env: { APP_LOCALE?: string | undefined } | undefined): ApiMessages {
  const locale = resolveLocale(env?.APP_LOCALE)
  return { ...getMessages(locale), avatar: avatarMessages[locale] }
}

export function messagesOf(c: Context<ApiEnv>): ApiMessages {
  return messagesFromEnv(c.env)
}

/** Maps repository domain errors to localized messages instead of leaking stored copy. */
export function repositoryErrorMessage(messages: ApiMessages, error: RepositoryError): string {
  if (error.code === 'not_found') return messages.api.notFound
  if (error.message.includes('Email')) return messages.member.emailExists
  if (error.message.includes('harus tetap punya owner')) return messages.member.lastOwner
  return messages.api.conflict
}

export function repositoryErrorStatus(error: RepositoryError): 404 | 409 {
  return error.code === 'not_found' ? 404 : 409
}
