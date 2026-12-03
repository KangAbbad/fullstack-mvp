# Task 07: ADR 0005 for Cloudflare Staging Environment and CI/CD Isolation

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Mencatat keputusan arsitektur pemisahan environment Cloudflare Workers (`top-level` Production vs `env.staging` Staging), standar Account API Token untuk CI/CD, dry-run fallback pada `deploy-staging.yml`, serta kontrak secret migrasi ke dalam ADR `0005`.

## Context & Constraints

- Sesuai `template/docs/adr/README.md`, keputusan yang mengubah batas runtime antar-Worker (API, Web, Hyperdrive, R2) dan pipeline deployment lintas environment wajib dicatat sebagai Architecture Decision Record (ADR).
- Ikuti format `template/docs/adr/0000-template.md` dengan bagian `Status`, `Date`, `Context`, `Decision`, `Alternatives Considered`, dan `Consequences` (`Positif` dan `Negatif / Trade-off`).
- Pastikan ADR baru terdaftar di tabel indeks `template/docs/adr/README.md` agar konsisten dan lolos pengecekan integritas indeks ADR.
- Semua prose harus mematuhi aturan Natural Writing Style dan lolos `node scripts/lint-docs.mjs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md`
- `template/docs/adr/README.md`

## Implementation Steps

1. Buat `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md` berdasarkan `template/docs/adr/0000-template.md` dengan detail berikut:
   - **Status**: Accepted
   - **Date**: 2026-12-03
   - **Context**: `wrangler.jsonc` sebelumnya hanya memiliki konfigurasi top-level, sehingga `deploy-staging.yml` dan `deploy.yml` menargetkan Worker yang sama. Workflow staging juga langsung gagal saat secret belum dikonfigurasi pada push awal, dan panduan token sebelumnya masih mengarahkan ke User API Token.
   - **Decision**:
     - Top-level `wrangler.jsonc` dikhususkan untuk Production (`starter-app-api`, `starter-app-web`), sedangkan blok `env.staging` dipakai untuk Staging (`starter-app-api-staging`, `starter-app-web-staging`, `starter-app-uploads-staging`, dan Hyperdrive staging terpisah).
     - CI/CD GitHub Actions memakai **Account API Token** (`Manage Account -> Account API Tokens`) agar terisolasi per akun Cloudflare dan tidak terikat ke akun user pribadi.
     - `deploy-staging.yml` mengabaikan perubahan docs murni (`paths-ignore`) dan fallback ke `--dry-run` jika kredensial Cloudflare belum dikonfigurasi, namun tetap fail-fast jika kredensial parsial atau `ENABLE_DB_MIGRATE=true` tanpa `STAGING_MIGRATE_DATABASE_URL`.
     - Kontrak secret migrasi diseragamkan menggunakan `STAGING_MIGRATE_DATABASE_URL` dan `PROD_MIGRATE_DATABASE_URL`.
   - **Alternatives Considered**:
     - Memisahkan file `wrangler.staging.jsonc` terpisah (ditolak karena menambah duplikasi konfigurasi dan menyulitkan `bin/cli.mjs` / `setup-infra.mjs`).
     - Memakai User API Token (`My Profile -> API Tokens`) untuk CI/CD (ditolak karena terikat ke izin user pribadi dan berisiko putus jika anggota tim berubah).
   - **Consequences**: Jelaskan dampak positif (isolasi staging/production aman, push awal tidak merah, rotasi token tim lebih aman) dan trade-off (resource bindings di Wrangler non-inheritable sehingga wajib dideklarasikan ulang di `env.staging`).
2. Daftarkan ADR `0005` ke tabel indeks di `template/docs/adr/README.md`.

## Acceptance Criteria

- [ ] `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md` lengkap mengikuti `0000-template.md`.
- [ ] `template/docs/adr/README.md` mencatat ADR `0005` di tabel indeks.
- [ ] `node scripts/lint-docs.mjs` dan `npm run test:docs` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
```
