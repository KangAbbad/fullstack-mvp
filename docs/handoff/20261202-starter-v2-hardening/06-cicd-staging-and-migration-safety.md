# Task 06: CI/CD Staging Auto-Deploy & DB Migration Guard

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Melengkapi pipeline CI/CD di `template/.github/workflows/` dengan workflow deploy otomatis ke `staging`, langkah pengaman migrasi database Drizzle sebelum `wrangler deploy`, serta validasi file migrasi di CI.

## Context & Constraints

- Saat ini `deploy.yml` hanya berjalan pada push ke `main` dan langsung memanggil `wrangler deploy` tanpa menjalankan migrasi database, sehingga berisiko menyebabkan schema mismatch saat kode Worker baru live.
- Deployment ke `staging` dan `production` harus memvalidasi keberadaan secret yang dibutuhkan (termasuk connection string migrasi jika diaktifkan) dan mendukung concurrency lock agar deploy tidak bertabrakan.
- Jangan mengubah perilaku `ci.yml` yang harus tetap terisolasi dari database remote.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/deploy.yml`
- `template/.github/workflows/deploy-staging.yml`
- `template/.github/workflows/ci.yml`

## Implementation Steps

1. Buat `template/.github/workflows/deploy-staging.yml` yang terpicu saat push ke branch `staging` (atau `workflow_dispatch`) untuk build dan deploy ke environment staging Cloudflare Workers.
2. Tambahkan langkah migrasi Drizzle (`bun run db:migrate`) yang terjaga (menggunakan secret `STAGING_MIGRATE_DATABASE_URL` / `PROD_MIGRATE_DATABASE_URL`, dengan validasi/guard yang jelas) sebelum `wrangler deploy` di `deploy-staging.yml` dan `deploy.yml`.
3. Perbarui `template/.github/workflows/ci.yml` untuk menambahkan pengecekan konsistensi skema/migrasi Drizzle (`drizzle-kit check` atau validasi file migrasi offline) tanpa menyentuh database remote.

## Acceptance Criteria

- [ ] Tersedia workflow `deploy-staging.yml` untuk branch `staging`.
- [ ] `deploy-staging.yml` dan `deploy.yml` menjalankan migrasi database secara aman sebelum `wrangler deploy`.
- [ ] `ci.yml` tetap terisolasi dari database remote dan memiliki validasi migrasi.

## Verification

```bash
cd template && bun run format:check && bun run lint && bun run typecheck && bun run test
```
