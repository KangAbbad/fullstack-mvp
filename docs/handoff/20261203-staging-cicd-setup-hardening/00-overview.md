# Handoff Overview: Staging CI/CD and Setup Hardening

- **Date**: 2026-12-03
- **Goal**: Merapikan pipeline CI/CD staging, isolasi environment Cloudflare Workers (`staging` dan `production`), sinkronisasi kontrak secret di `setup-infra.mjs` dan dokumentasi, panduan resmi **Account API Token** Cloudflare, serta penguatan aturan verifikasi dokumentasi resmi di `AGENTS.md`.

## Architecture & Shared Contracts

### 1. Wrangler Environments (`staging` vs `production`)

- Konfigurasi top-level di `template/apps/api/wrangler.jsonc` dan `template/apps/web/wrangler.jsonc` adalah environment **Production** (`starter-app-api`, `starter-app-web`).
- Blok `env.staging` di kedua `wrangler.jsonc` adalah environment **Staging**:
  - API Worker: `starter-app-api-staging` dengan `vars.ENVIRONMENT: "staging"`, binding `HYPERDRIVE` staging (`REPLACE_WITH_STAGING_HYPERDRIVE_ID`), dan `r2_buckets` `starter-app-uploads-staging`.
  - Web Worker: `starter-app-web-staging` dengan service binding `API` mengarah ke `starter-app-api-staging`.
- Placeholder `starter-app` tetap dipertahankan agar `bin/cli.mjs` otomatis menggantinya dengan `<slug>` saat scaffolding proyek baru.

### 2. GitHub Actions Secret & Variable Contract

- **Shared CI/CD:**
  - `CLOUDFLARE_API_TOKEN` (Secret): **Account API Token** Cloudflare (prefix `cfat_`).
  - `CLOUDFLARE_ACCOUNT_ID` (Secret): Account ID Cloudflare target.
  - `ENABLE_DB_MIGRATE` (Variable, opsional): isi `'true'` untuk mewajibkan migrasi Drizzle pra-deploy.
- **Staging (`deploy-staging.yml` & `preview.yml`):**
  - `STAGING_SUPABASE_URL` (Secret, atau fallback Variable `PREVIEW_VITE_SUPABASE_URL`).
  - `STAGING_SUPABASE_PUBLISHABLE_KEY` (Secret, format `sb_publishable_...`, atau fallback `PREVIEW_SUPABASE_PUBLISHABLE_KEY`).
  - `STAGING_MIGRATE_DATABASE_URL` (Secret, opsional kecuali `ENABLE_DB_MIGRATE=true`): URI Session Pooler (`:5432`) Supabase Staging.
  - `STAGING_VITE_API_URL` (Variable, opsional, default `/api`).
- **Production (`deploy.yml`):**
  - `PROD_SUPABASE_URL` (Secret).
  - `PROD_SUPABASE_PUBLISHABLE_KEY` (Secret).
  - `PROD_MIGRATE_DATABASE_URL` (Secret, diseragamkan menggantikan `PROD_DATABASE_URL`).
  - `PROD_VITE_API_URL` (Variable, opsional, default `/api`).

### 3. Cloudflare CI/CD Token Standard

Berdasarkan dokumentasi resmi Cloudflare (`developers.cloudflare.com`):

- CI/CD seperti GitHub Actions harus memakai **Account API Token** (`Manage Account -> Account API Tokens -> Create Token`), bukan User API Token (`My Profile -> API Tokens`), agar pipeline terisolasi ke satu akun dan tidak bergantung pada akun user pribadi.
- Gunakan template **Edit Cloudflare Workers** untuk deploy Worker.
- Deploy pertama kali untuk Worker baru membutuhkan scope account atau product-level Admin (token yang dikunci hanya ke satu Worker lama tidak dapat membuat Worker baru).
- Perubahan route atau custom domain saat deploy membutuhkan izin tambahan `Zone -> Workers Routes: Write` pada zone terkait.

## ADR Impact Assessment

- **ADR baru diperlukan:** `template/docs/adr/0005-cloudflare-staging-env-and-cicd-isolation.md` (dijadwalkan di Wave 1 pada Task 07).
- **Alasan:** Perubahan ini memisahkan batas runtime Cloudflare Workers (`top-level` Production vs `env.staging` Staging untuk API Worker, Web Worker service binding, Hyperdrive ID, dan R2 bucket), menetapkan standar **Account API Token** pada CI/CD, menambahkan dry-run fallback di `deploy-staging.yml`, dan menyeragamkan kontrak secret migrasi.

## Official Docs Verified

Diverifikasi pada `2026-12-03`:

- Cloudflare Account-owned API Tokens (rekomendasi CI/CD, prefix `cfat_`, izin Worker baru & `Zone -> Workers Routes: Write`): https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/
- Cloudflare Workers Roles & Permissions (`wrangler deploy` existing vs new Worker, route/custom domain permissions): https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Wrangler Environments & Non-inheritable Resource Bindings (`env.staging`, `services`, `hyperdrive`, `r2_buckets`): https://developers.cloudflare.com/workers/wrangler/environments/
- Prinsip AI Coding Agent Guardrails (pemisahan judgment pada rules teks vs enforcement deterministik pada hooks dan lint gates).
- Prinsip *Principle-Governed Scaffolding* untuk penulisan SOP/skill AI agent (pemisahan Explicit Invariants, Adaptive Principles, dan Labeled Illustrative Examples untuk mencegah *template overfitting* dan aturan implisit yang ambigu).

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-wrangler-staging-env.md](./01-wrangler-staging-env.md) - Tambah blok `env.staging` di `wrangler.jsonc` API dan Web
- [ ] [02-cicd-workflows-staging-safety.md](./02-cicd-workflows-staging-safety.md) - Amankan `deploy-staging.yml` dengan dry-run fallback, `paths-ignore`, `--env staging`, dan panduan Account API Token di workflow
- [ ] [03-env-docs-and-readme-sync.md](./03-env-docs-and-readme-sync.md) - Seragamkan `PROD_MIGRATE_DATABASE_URL`, lengkapi tabel staging CI/CD, dan perbarui panduan Account API Token di `ENVIRONMENT_SETUP.md`, `.env.example`, dan `README.md`
- [ ] [04-bootstrap-migrate-skills-sync.md](./04-bootstrap-migrate-skills-sync.md) - Sinkronkan Gate #1, Gate #2, `deploy-staging.yml`, dan `PROD_MIGRATE_DATABASE_URL` di `mvp-bootstrap` dan `mvp-migrate`
- [ ] [05-agent-research-verification-rule.md](./05-agent-research-verification-rule.md) - Perkuat aturan verifikasi dokumentasi resmi di `plugin/rules/AGENTS.md`
- [ ] [07-adr-cloudflare-staging-cicd-isolation.md](./07-adr-cloudflare-staging-cicd-isolation.md) - Catat keputusan isolasi staging/CI/CD pada ADR `0005` dan perbarui indeks ADR
- [ ] [08-anti-oversight-handoff-template-and-lint-gate.md](./08-anti-oversight-handoff-template-and-lint-gate.md) - Tambah section wajib di template handoff dan validasi deterministik ADR + docs di `scripts/lint-docs.mjs`
- [ ] [10-session-handoff-skill.md](./10-session-handoff-skill.md) - Buat skill baru `session-handoff` (ekstraksi seluruh pasangan percakapan, konfirmasi `ask_question`, dan generator handoff prompt bersih)

### Wave 2 (After Wave 1)

- [ ] [06-setup-infra-staging-secrets-and-tests.md](./06-setup-infra-staging-secrets-and-tests.md) - Perbarui `setup-infra.mjs` dan `setup-cloudflare.mjs` (`env.staging` Hyperdrive patch, isolasi R2 bucket, push staging secrets, `PROD_MIGRATE_DATABASE_URL`) dan unit test (Depends on: `01`, `02`)
- [ ] [11-handoff-cross-task-conflict-audit.md](./11-handoff-cross-task-conflict-audit.md) - Tambah langkah wajib Cross-Task Conflict & Semantic Audit di skill `strategy-handoff-breakdown` (Depends on: `08`)

### Wave 3 (After Wave 2)

- [ ] [09-principle-first-implicit-explicit-sop-audit.md](./09-principle-first-implicit-explicit-sop-audit.md) - Audit dan perketat pemisahan prinsip adaptif, aturan eksplisit, dan contoh ilustratif berlabel di `AGENTS.md` dan seluruh skill (Depends on: `04`, `05`, `08`, `10`, `11`)
