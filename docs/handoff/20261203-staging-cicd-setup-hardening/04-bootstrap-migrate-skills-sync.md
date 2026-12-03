# Task 04: Bootstrap and Migrate Skills Sync

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menyinkronkan alur Gate #1, Gate #2, CI/CD `deploy-staging.yml`, penggunaan **Account API Token**, dan nama secret `PROD_MIGRATE_DATABASE_URL` di `plugin/skills/mvp-bootstrap/SKILL.md` dan `plugin/skills/mvp-migrate/SKILL.md`.

## Context & Constraints

- `plugin/skills/mvp-bootstrap/SKILL.md` baris 70 masih mencantumkan `PROD_DATABASE_URL` alih-alih `PROD_MIGRATE_DATABASE_URL`, dan baris 33 belum menyebut bahwa `setup:staging` juga mendukung push Worker staging secrets dan GitHub Actions staging secrets secara opsional.
- `plugin/skills/mvp-migrate/SKILL.md` Wave 5 baru menyebut `ci.yml`, `preview.yml`, `deploy.yml`, belum menyebut `deploy-staging.yml`.
- Semua prose harus mematuhi aturan Natural Writing Style dan lolos `node scripts/lint-docs.mjs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/mvp-migrate/SKILL.md`

## Implementation Steps

1. Di `plugin/skills/mvp-bootstrap/SKILL.md`:
   - Pada Phase 2 (`setup:staging`), jelaskan bahwa selain file env lokal, Hyperdrive `env.staging`, dan R2, `setup:staging` juga menawarkan push Worker staging runtime secrets dan GitHub Actions staging secrets/variables jika `gh` sudah terautentikasi.
   - Pada Phase 2 checklist dan Phase 5, sebutkan **Account API Token** (`Manage Account -> Account API Tokens`) untuk `CLOUDFLARE_API_TOKEN`.
   - Pada Phase 5 baris 70, ganti `PROD_DATABASE_URL` menjadi `PROD_MIGRATE_DATABASE_URL`.
2. Di `plugin/skills/mvp-migrate/SKILL.md`:
   - Pada Wave 5, tambahkan `deploy-staging.yml` bersama `ci.yml`, `preview.yml`, dan `deploy.yml`.
   - Pada Phase 2 (`setup:staging`) dan Phase 5 (`setup:prod`), selaraskan deskripsi secret staging/production dan **Account API Token**.

## Acceptance Criteria

- [ ] `plugin/skills/mvp-bootstrap/SKILL.md` menggunakan `PROD_MIGRATE_DATABASE_URL` dan menyebut opsi push staging secrets serta **Account API Token**.
- [ ] `plugin/skills/mvp-migrate/SKILL.md` mencantumkan `deploy-staging.yml` di Wave 5 dan selaras dengan alur `setup:staging` / `setup:prod`.
- [ ] `node scripts/lint-docs.mjs` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
```
