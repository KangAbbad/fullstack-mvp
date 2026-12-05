# 0007: Skema Baseline Netral Domain dan Lokalisasi Dwi-Bahasa (`id`/`en`)

- **Status**: Accepted
- **Date**: 2026-12-05

## Context

Starter template sebelumnya membawa sisa kolom khusus domain keuangan (`currency` dan `currency_scale` beserta constraint-nya) pada tabel `organizations` di migrasi baseline serta asumsi bahasa antarmuka yang tidak seragam antara API dan Web. Bagi proyek turunan non-keuangan, kolom tersebut menjadi beban skema yang tidak relevan, sedangkan pesan error validasi dan autentikasi perlu konsisten dalam bahasa Indonesia (`id`) maupun Inggris (`en`).

Pengguna yang baru mendaftar lewat `/signup` juga sering berhenti pada state "belum memiliki organisasi" apabila tidak ada alur pembuatan workspace pertama secara otomatis atau onboarding organisasi yang jelas.

## Decision

1. **Skema Baseline Netral Domain**: Tabel `organizations` pada `apps/api/drizzle/0000_baseline.sql` dan `apps/api/src/db/schema.ts` hanya menyimpan kolom identitas dan metadata umum (`id`, `name`, `slug`, `created_at`, `updated_at`), tanpa kolom maupun constraint `currency` dan `currency_scale`. Proyek yang membutuhkan mata uang menambahkannya lewat migrasi domain tersendiri.
2. **Bootstrap Organisasi Pertama & `POST /organizations`**: Pada lookup `/me` terautentikasi pertama bagi pengguna yang belum memiliki baris di `memberships`, API secara otomatis membuatkan workspace personal default dengan peran `owner` (dalam batas transaksi berhak istimewa yang terdokumentasi di [ADR 0001](./0001-auth-es256-jwks-and-rls.md)). Pengguna juga dapat membuat organisasi tambahan lewat `POST /organizations` dengan kontrak `CreateOrganizationInputSchema` (`{ name }`).
3. **Kontrak Dwi-Bahasa (`id` | `en`) Terpusat**: `@starter/shared` mengekspor `AppLocaleSchema = z.enum(['id', 'en'])` serta kamus pesan terpusat `getMessages(locale)` yang dipakai bersama oleh `apps/api` (melalui `APP_LOCALE`, default `'id'`) dan `apps/web` (melalui `VITE_APP_LOCALE`, default `'id'`). Seluruh error autentikasi BFF memetakan kode deterministik melalui `AuthErrorCodeSchema` (`rate_limited`, `config`, `pkce_missing`, `oauth_failed`, `otp_expired`, `invalid_credentials`, `validation_failed`).

## Alternatives Considered

- **Menyimpan `currency` di tabel `organizations` sebagai nullable**: Tetap meninggalkan kolom dan constraint domain-spesifik di starter netral.
- **Memisahkan kamus pesan error di `apps/api` dan `apps/web`**: Menyebabkan teks error BFF, API, dan UI tidak sinkron saat mengganti bahasa.

## Consequences

### Positif

- Skema database baseline bersih untuk berbagai jenis produk tanpa migrasi penghapusan kolom.
- Pengguna baru langsung memiliki workspace aktif setelah konfirmasi/login pertama tanpa tersangkut di layar kosong.
- Perubahan bahasa default cukup dilakukan lewat `APP_LOCALE` dan `VITE_APP_LOCALE` atau opsi `--locale` saat scaffolding CLI.

### Negatif / Trade-off

- Proyek bertema keuangan perlu menambahkan kolom `currency` dan `currency_scale` secara eksplisit pada migrasi domain pertama.
- Penambahan pesan user-facing baru di API atau auth flow perlu didaftarkan di kamus `@starter/shared` untuk kedua bahasa (`id` dan `en`).
