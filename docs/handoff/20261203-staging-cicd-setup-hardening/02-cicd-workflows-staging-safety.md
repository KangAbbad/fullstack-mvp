# Task 02: CI/CD Workflows Staging Safety and Account API Token Guide

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Membuat `template/.github/workflows/deploy-staging.yml` aman pada push awal ke `staging` (fallback dry-run saat secret Cloudflare belum dikonfigurasi, mengabaikan push docs murni, menargetkan `--env staging`), serta memperbarui panduan **Account API Token** di `preview.yml`, `deploy-staging.yml`, dan `deploy.yml`.

## Context & Constraints

- Saat ini `deploy-staging.yml` langsung gagal (`exit 1`) ketika `CLOUDFLARE_API_TOKEN` dan `CLOUDFLARE_ACCOUNT_ID` belum diset, sehingga push `docs(handoff)` pertama ke `staging` langsung merah.
- Pola fallback aman sudah ada di `preview.yml`: saat kredensial Cloudflare kosong, jalankan `wrangler deploy --dry-run` dan cetak ringkasan panduan setup di `$GITHUB_STEP_SUMMARY`.
- Sesuai dokumentasi resmi Cloudflare, CI/CD harus memakai **Account API Token** (`Manage Account -> Account API Tokens -> Create Token`) dengan template *Edit Cloudflare Workers*, izin product-level/account scope untuk deploy Worker baru pertama kali, dan `Zone -> Workers Routes: Write` jika memakai custom domain atau route.
- Tetap fail-fast di `deploy-staging.yml` bila secret hanya terpasang sebagian (misal kredensial Cloudflare sudah ada tetapi `STAGING_SUPABASE_URL` atau `STAGING_SUPABASE_PUBLISHABLE_KEY` kosong) atau bila `ENABLE_DB_MIGRATE=true` tanpa `STAGING_MIGRATE_DATABASE_URL`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/deploy-staging.yml`
- `template/.github/workflows/preview.yml`
- `template/.github/workflows/deploy.yml`

## Implementation Steps

1. Di `template/.github/workflows/deploy-staging.yml`:
   - Tambahkan `paths-ignore: ['docs/**', '**/*.md']` pada trigger `push.branches: [staging]`.
   - Ubah validasi agar membedakan dua kondisi:
     - Jika `CLOUDFLARE_API_TOKEN` dan `CLOUDFLARE_ACCOUNT_ID` keduanya kosong, set output/env flag `mode=dry-run` (tidak `exit 1`).
     - Jika salah satu kredensial Cloudflare ada (atau keduanya ada), wajibkan seluruh secret staging (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `STAGING_SUPABASE_URL` atau `PREVIEW_VITE_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY` atau `PREVIEW_SUPABASE_PUBLISHABLE_KEY`, serta `STAGING_MIGRATE_DATABASE_URL` jika `ENABLE_DB_MIGRATE=true`) dan `exit 1` jika ada yang kurang.
   - Pada step build, gunakan fallback placeholder aman jika mode adalah `dry-run` dan secret Supabase staging belum diisi, agar bundle tetap bisa diverifikasi.
   - Lewati step migrasi jika mode adalah `dry-run`.
   - Pada step deploy:
     - Saat mode live: jalankan `bun --cwd apps/api wrangler deploy --env staging` dan `bun --cwd apps/web wrangler deploy --env staging`, lalu tulis summary untuk `starter-app-api-staging` dan `starter-app-web-staging`.
     - Saat mode `dry-run`: jalankan `bun --cwd apps/api wrangler deploy --env staging --dry-run --outdir dist` dan `bun --cwd apps/web wrangler deploy --env staging --dry-run --outdir dist`, lalu tulis ringkasan langkah konfigurasi **Account API Token** dan secret staging di `$GITHUB_STEP_SUMMARY`.
2. Di `template/.github/workflows/preview.yml`:
   - Perbarui daftar langkah konfigurasi di `$GITHUB_STEP_SUMMARY` agar menjelaskan **Account API Token** (`Manage Account -> Account API Tokens`), syarat izin Worker baru, dan `Zone -> Workers Routes: Write` untuk custom domain/route.
3. Di `template/.github/workflows/deploy.yml`:
   - Perbarui pesan error validasi agar merujuk pada **Account API Token** untuk `CLOUDFLARE_API_TOKEN` jika token belum diset.

## Acceptance Criteria

- [ ] `deploy-staging.yml` memiliki `paths-ignore` untuk `docs/**` dan `**/*.md`.
- [ ] `deploy-staging.yml` menjalankan `wrangler deploy --env staging` pada mode live dan fallback `--dry-run` saat `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` belum dikonfigurasi.
- [ ] `deploy-staging.yml` tetap gagal cepat jika kredensial terpasang sebagian atau `ENABLE_DB_MIGRATE=true` tanpa `STAGING_MIGRATE_DATABASE_URL`.
- [ ] `preview.yml`, `deploy-staging.yml`, dan `deploy.yml` mencantumkan panduan **Account API Token** yang akurat.

## Verification

```bash
cd template && bun run format:check
node scripts/lint-docs.mjs
```
