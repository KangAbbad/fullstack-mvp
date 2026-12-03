# Task 03: Environment Docs, Env Example, and README Sync

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menyeragamkan nama secret `PROD_MIGRATE_DATABASE_URL`, melengkapi dokumentasi secret dan variable GitHub Actions untuk staging, serta memperbarui panduan **Account API Token** di `template/docs/ENVIRONMENT_SETUP.md`, `template/.env.example`, dan `template/README.md`.

## Context & Constraints

- `template/.github/workflows/deploy.yml` membaca `PROD_MIGRATE_DATABASE_URL`, sedangkan `ENVIRONMENT_SETUP.md` dan `.env.example` masih menuliskan `PROD_DATABASE_URL`.
- `ENVIRONMENT_SETUP.md` saat ini mengarahkan pembuatan `CLOUDFLARE_API_TOKEN` ke `My Profile -> API Tokens` (User API Token) dan belum memiliki tabel untuk secret/variable staging (`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`, `STAGING_MIGRATE_DATABASE_URL`, `STAGING_VITE_API_URL`, `ENABLE_DB_MIGRATE`).
- Semua perubahan prose harus mematuhi aturan Natural Writing Style dan lolos `node scripts/lint-docs.mjs` (tanpa em dash di prose).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/ENVIRONMENT_SETUP.md`
- `template/.env.example`
- `template/README.md`

## Implementation Steps

1. Di `template/.env.example`:
   - Ubah `# PROD_DATABASE_URL=...` menjadi `# PROD_MIGRATE_DATABASE_URL=...` pada bagian `MODE 3: Production`.
2. Di `template/docs/ENVIRONMENT_SETUP.md`:
   - Ubah `PROD_DATABASE_URL` menjadi `PROD_MIGRATE_DATABASE_URL` pada tabel Repository Secrets Production.
   - Perbarui baris `CLOUDFLARE_API_TOKEN` agar mengarahkan ke **Cloudflare Dashboard -> Manage Account -> Account API Tokens -> Create Token** (template *Edit Cloudflare Workers*), sertakan catatan izin Worker baru (scope account/product-level Admin) serta `Zone -> Workers Routes: Write` untuk custom domain/route, dan tambahkan tautan docs resmi Cloudflare (`https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/`).
   - Tambahkan sub-tabel **Repository Secrets & Variables (Opsional untuk Staging Deploy `staging`)** yang mendokumentasikan `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`, `STAGING_MIGRATE_DATABASE_URL`, `STAGING_VITE_API_URL`, dan `ENABLE_DB_MIGRATE`.
   - Perbarui ringkasan `setup:staging` dan `setup:prod` di bagian atas agar sesuai dengan fitur terbaru.
3. Di `template/README.md`:
   - Perbarui deskripsi `setup:staging` di tabel CLI agar mencakup opsi push GitHub Actions staging secrets dan Worker staging secrets.

## Acceptance Criteria

- [ ] Tidak ada lagi referensi `PROD_DATABASE_URL` di `ENVIRONMENT_SETUP.md` dan `.env.example`; semuanya memakai `PROD_MIGRATE_DATABASE_URL`.
- [ ] `ENVIRONMENT_SETUP.md` mengarahkan ke **Account API Token** lengkap dengan tautan docs resmi dan catatan izin route/Worker baru.
- [ ] Secret dan variable staging (`STAGING_*` dan `ENABLE_DB_MIGRATE`) terdokumentasi di `ENVIRONMENT_SETUP.md`.
- [ ] `node scripts/lint-docs.mjs` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
```
