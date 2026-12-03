# Task 06: Update setup-infra.mjs and Unit Tests

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Memperbarui `template/scripts/setup-infra.mjs` dan `tests/setup-infra.test.mjs` agar `setup:staging` mendukung patching Hyperdrive di `env.staging` dan opsi push staging secrets ke Cloudflare Worker serta GitHub Actions, sekaligus memperbaiki mismatch `PROD_MIGRATE_DATABASE_URL` di `setup:prod`.

## Context & Constraints

- Bergantung pada struktur `env.staging` di `wrangler.jsonc` (Task 01) dan kontrak secret di `deploy-staging.yml` (Task 02).
- `patchWranglerHyperdriveId` saat ini mengganti ID Hyperdrive pertama yang ditemukan di `wrangler.jsonc`. Setelah Task 01, `apps/api/wrangler.jsonc` memiliki placeholder production (`REPLACE_WITH_HYPERDRIVE_ID`) di top-level dan placeholder staging (`REPLACE_WITH_STAGING_HYPERDRIVE_ID`) di dalam `env.staging`.
- `runProdSetup` saat ini menyetel `PROD_DATABASE_URL`, sedangkan `deploy.yml` membaca `PROD_MIGRATE_DATABASE_URL`.
- Semua prompt untuk `CLOUDFLARE_API_TOKEN` harus mengarahkan user ke **Account API Token** (`Manage Account -> Account API Tokens`), bukan User API Token.
- Fungsi pure helper yang diekspor dari `setup-infra.mjs` harus tetap bersih agar mudah diuji di `tests/setup-infra.test.mjs` tanpa menyentuh jaringan atau kredensial nyata.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/scripts/setup-infra.mjs`
- `template/scripts/setup-cloudflare.mjs`
- `tests/setup-infra.test.mjs`
- `tests/setup-cloudflare.test.mjs`

## Implementation Steps

1. Perbarui `patchWranglerHyperdriveId(content, hyperdriveId, options)` (dan `inspectSetupState` jika relevan) di `template/scripts/setup-infra.mjs`:
   - Tambahkan dukungan target environment (`{ env: 'staging' | 'production' }`, default menyesuaikan kebutuhan agar backward-compatible).
   - Untuk `env: 'staging'`: prioritaskan patching ID Hyperdrive di dalam blok `env.staging` (atau placeholder `REPLACE_WITH_STAGING_HYPERDRIVE_ID`), dengan fallback ke top-level hanya jika blok `env.staging` tidak ada.
   - Untuk `env: 'production'`: patch ID Hyperdrive top-level di luar blok `env.staging`.
   - Perbarui `extractWranglerConfigMeta` / `inspectSetupState` agar status `Hyperdrive ID` di `setup:check` membaca status staging (`env.staging`) secara akurat, dan memisahkan daftar `r2_buckets` per environment (`staging` vs `production`) sehingga `setup:staging` hanya membuat atau memeriksa bucket staging (`*-uploads-staging`).
   - Perbarui `extractWranglerMeta` di `template/scripts/setup-cloudflare.mjs` (serta unit test di `tests/setup-cloudflare.test.mjs`) agar `setup:cloudflare check` membaca Hyperdrive ID dari `env.staging` (fallback ke top-level bila `env.staging` tidak ada) dan tidak mengeluarkan warning palsu `"run setup:staging next"` setelah staging selesai dikonfigurasi.
2. Tambahkan langkah opsional di bagian akhir `runStagingSetup` (setelah Hyperdrive & R2):
   - Tawarkan push Worker staging runtime secrets (`SUPABASE_URL`, `DATABASE_URL`) dengan flag `--env staging` pada `wrangler secret put`.
   - Jika `gh auth status` berhasil dan remote GitHub ada, tawarkan push GitHub Actions staging secrets dan variables:
     - Prompt `CLOUDFLARE_API_TOKEN` dengan keterangan **Account API Token** (`Manage Account -> Account API Tokens`, masked, opsional jika sudah diset).
     - Push Secrets: `CLOUDFLARE_API_TOKEN` (jika diisi), `CLOUDFLARE_ACCOUNT_ID` (jika diisi), `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_PUBLISHABLE_KEY`, `STAGING_MIGRATE_DATABASE_URL`, `PREVIEW_SUPABASE_PUBLISHABLE_KEY`.
     - Push Variable: `PREVIEW_VITE_SUPABASE_URL`.
3. Di `runProdSetup`:
   - Ubah `PROD_DATABASE_URL` menjadi `PROD_MIGRATE_DATABASE_URL`.
   - Perbarui teks prompt `CLOUDFLARE_API_TOKEN` agar menyebut **Account API Token**.
4. Di `tests/setup-infra.test.mjs`:
   - Tambah test untuk `patchWranglerHyperdriveId` dengan `wrangler.jsonc` yang memiliki top-level production + `env.staging` (memastikan staging patch tidak mengubah top-level production, dan production patch tidak mengubah `env.staging`).
   - Tambah test untuk inspeksi metadata/placeholder staging vs production.

## Acceptance Criteria

- [ ] `setup:staging` mem-patch Hyperdrive ID ke `env.staging` tanpa menimpa ID production top-level.
- [ ] `setup:staging` hanya mengelola R2 bucket staging, dan `setup:cloudflare check` membaca status Hyperdrive `env.staging` tanpa warning palsu.
- [ ] `setup:staging` menyediakan opsi push Worker staging runtime secrets (`--env staging`) dan GitHub Actions staging secrets/variables.
- [ ] `setup:prod` menyetel `PROD_MIGRATE_DATABASE_URL` sesuai `deploy.yml`.
- [ ] Seluruh prompt `CLOUDFLARE_API_TOKEN` menyebut **Account API Token**.
- [ ] `npm run test:cli` lulus seluruhnya.

## Verification

```bash
npm run test:cli
cd template && bun run format:check && bun run lint
```
