import { z } from 'zod/v4-mini'

export const APP_LOCALE_LIST = ['id', 'en'] as const
export const AppLocaleSchema = z.enum(['id', 'en'])
export type AppLocale = z.infer<typeof AppLocaleSchema>
export const DEFAULT_APP_LOCALE: AppLocale = 'id'

/** Resolves a raw value (e.g. `APP_LOCALE`) to `'id' | 'en'`, falling back to `'id'`. */
export function resolveLocale(value?: string | null): AppLocale {
  const base = value?.trim().toLowerCase().split(/[-_]/)[0]
  const parsed = AppLocaleSchema.safeParse(base)
  return parsed.success ? parsed.data : DEFAULT_APP_LOCALE
}

const id = {
  auth: {
    rateLimited: 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
    config: 'Konfigurasi autentikasi belum lengkap.',
    credentials: 'Email atau kata sandi salah.',
    pkceMissing: 'Sesi masuk tidak valid atau kedaluwarsa. Silakan ulangi.',
    oauthFailed: 'Masuk dengan penyedia eksternal gagal.',
    otpExpired: 'Kode verifikasi kedaluwarsa atau tidak valid.',
    validation: 'Data yang dikirim tidak valid.',
  },
  api: {
    validation: 'Data yang dikirim tidak valid.',
    unauthorized: 'Autentikasi diperlukan.',
    forbidden: 'Anda tidak memiliki akses untuk tindakan ini.',
    notFound: 'Data tidak ditemukan.',
    conflict: 'Data bertentangan dengan data yang sudah ada.',
    notImplemented: 'Fitur belum tersedia.',
    databaseUnavailable: 'Database tidak tersedia.',
    internal: 'Terjadi kesalahan internal.',
  },
  rbac: {
    ownerRequired: 'Hanya owner yang dapat melakukan tindakan ini.',
    adminRequired: 'Hanya owner atau admin yang dapat melakukan tindakan ini.',
    notMember: 'Anda bukan anggota organisasi ini.',
  },
  member: {
    created: 'Anggota berhasil ditambahkan.',
    updated: 'Anggota berhasil diperbarui.',
    removed: 'Anggota berhasil dihapus.',
    notFound: 'Anggota tidak ditemukan.',
    lastOwner: 'Organisasi harus memiliki setidaknya satu owner.',
    emailExists: 'Email sudah terdaftar.',
  },
  organization: {
    created: 'Organisasi berhasil dibuat.',
    notFound: 'Organisasi tidak ditemukan.',
    nameRequired: 'Nama organisasi wajib diisi.',
    nameTooLong: 'Nama organisasi maksimal 120 karakter.',
  },
  shell: {
    users: 'Pengguna',
    auditLogs: 'Riwayat audit',
  },
  onboarding: {
    title: 'Siapkan organisasi Anda',
    subtitle:
      'Akun Anda belum terhubung ke organisasi mana pun. Buat organisasi baru sebagai owner atau tunggu undangan dari admin.',
    ownerTitle: 'Buat organisasi baru',
    ownerDescription: 'Anda akan menjadi owner dan dapat mengelola anggota serta pengaturan.',
    orgNameLabel: 'Nama organisasi',
    orgNamePlaceholder: 'Contoh: Studio Nusantara',
    submitButton: 'Buat organisasi',
    submittingButton: 'Membuat organisasi...',
    successToast: 'Organisasi berhasil dibuat.',
    errorFallback: 'Gagal membuat organisasi. Coba lagi.',
    memberTitle: 'Bergabung lewat undangan',
    memberDescription:
      'Jika Anda diundang ke organisasi yang sudah ada, minta owner atau admin menambahkan email Anda, lalu muat ulang akses.',
    reloadButton: 'Muat ulang akses',
    reloadingButton: 'Memeriksa akses...',
    signOutButton: 'Keluar',
  },
}

type Dict = typeof id

const en: Dict = {
  auth: {
    rateLimited: 'Too many attempts. Please try again shortly.',
    config: 'Authentication is not fully configured.',
    credentials: 'Invalid email or password.',
    pkceMissing: 'Sign-in session is invalid or expired. Please retry.',
    oauthFailed: 'Sign-in with the external provider failed.',
    otpExpired: 'Verification code is expired or invalid.',
    validation: 'The submitted data is invalid.',
  },
  api: {
    validation: 'The submitted data is invalid.',
    unauthorized: 'Authentication is required.',
    forbidden: 'You do not have access to perform this action.',
    notFound: 'Resource not found.',
    conflict: 'The data conflicts with existing data.',
    notImplemented: 'This feature is not available yet.',
    databaseUnavailable: 'Database is unavailable.',
    internal: 'An internal error occurred.',
  },
  rbac: {
    ownerRequired: 'Only an owner can perform this action.',
    adminRequired: 'Only an owner or admin can perform this action.',
    notMember: 'You are not a member of this organization.',
  },
  member: {
    created: 'Member added successfully.',
    updated: 'Member updated successfully.',
    removed: 'Member removed successfully.',
    notFound: 'Member not found.',
    lastOwner: 'An organization must keep at least one owner.',
    emailExists: 'Email is already registered.',
  },
  organization: {
    created: 'Organization created successfully.',
    notFound: 'Organization not found.',
    nameRequired: 'Organization name is required.',
    nameTooLong: 'Organization name must be at most 120 characters.',
  },
  shell: {
    users: 'Users',
    auditLogs: 'Audit log',
  },
  onboarding: {
    title: 'Set up your organization',
    subtitle:
      'Your account is not linked to any organization yet. Create a new organization as owner or wait for an invitation from an admin.',
    ownerTitle: 'Create a new organization',
    ownerDescription: 'You will become the owner and can manage members and settings.',
    orgNameLabel: 'Organization name',
    orgNamePlaceholder: 'e.g. Acme Studio',
    submitButton: 'Create organization',
    submittingButton: 'Creating organization...',
    successToast: 'Organization created successfully.',
    errorFallback: 'Failed to create organization. Please try again.',
    memberTitle: 'Join via invitation',
    memberDescription:
      'If you were invited to an existing organization, ask its owner or admin to add your email, then reload your access.',
    reloadButton: 'Check access',
    reloadingButton: 'Checking access...',
    signOutButton: 'Sign out',
  },
}

export type Messages = Dict

const catalog: Record<AppLocale, Messages> = { id, en }

export function getMessages(locale?: AppLocale | string | null): Messages {
  return catalog[resolveLocale(locale)]
}
