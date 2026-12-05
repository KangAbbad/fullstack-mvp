# Task 05: Update Template Infra, Workflows, Setup Scripts & CLI Tests

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Menyelaraskan konfigurasi environment, `wrangler.jsonc`, workflow deploy GitHub Actions, `setup-infra.mjs`, dokumentasi template, dan test CLI/infra di `fullstack-mvp` agar seluruh secret Supabase hanya dikelola di `apps/api`.

## Context & Constraints

- `tests/setup-infra.test.mjs` dan `tests/cli-smoke.test.mjs` memverifikasi perilaku `setup-infra.mjs` dan scaffolding `template/`.
- Jangan menyisakan instruksi `apps/web/.dev.vars` atau `wrangler secret ... --cwd apps/web` untuk `SUPABASE_*`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.env.example`
- `template/README.md`
- `template/docs/ENVIRONMENT_SETUP.md`
- `template/docs/TROUBLESHOOTING.md`
- `template/apps/api/wrangler.jsonc`
- `template/apps/web/wrangler.jsonc`
- `template/.github/workflows/deploy-staging.yml`
- `template/.github/workflows/deploy.yml`
- `template/scripts/setup-infra.mjs`
- `tests/setup-infra.test.mjs`
- `tests/cli-smoke.test.mjs`

## Implementation Steps

1. Perbarui `template/.env.example`, `template/README.md`, `template/docs/ENVIRONMENT_SETUP.md`, dan `template/docs/TROUBLESHOOTING.md` agar `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_LOCALE`, dan `OAUTH_GOOGLE_ENABLED` hanya dikonfigurasi pada `apps/api`.
2. Perbarui `template/.github/workflows/deploy-staging.yml` dan `template/.github/workflows/deploy.yml` agar hanya menyinkronkan `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` ke Worker `apps/api` (bukan `apps/web`), dengan urutan `wrangler deploy` lebih dulu baru `wrangler secret bulk`.
3. Perbarui `template/scripts/setup-infra.mjs`, `template/apps/api/wrangler.jsonc`, dan `template/apps/web/wrangler.jsonc` agar tidak membuat `apps/web/.dev.vars` ataupun menyuntikkan secret Supabase ke `apps/web`.
4. Perbarui assertion di `tests/setup-infra.test.mjs` dan `tests/cli-smoke.test.mjs` sesuai perilaku baru.

## Acceptance Criteria

- [ ] `setup-infra.mjs` tidak menulis `apps/web/.dev.vars` dan hanya menyinkronkan secret Supabase ke `apps/api`.
- [ ] `npm run test:cli` dan `npm run lint:docs` lulus.

## Verification

```bash
npm run lint:docs && npm run test:cli
```
