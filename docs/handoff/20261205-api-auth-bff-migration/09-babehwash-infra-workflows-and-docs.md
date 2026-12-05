# Task 09: Babehwash Infra, Deploy Workflows & Docs Sync

- **Wave**: 3
- **Depends On**: Task 03, Task 06
- **Status**: Todo

## Objective

Menyelaraskan `.env.example`, dokumentasi setup, `setup-infra.mjs`, serta workflow deploy staging dan production di `../babehwash-laundry-beta` dengan arsitektur Auth BFF di `apps/api`.

## Context & Constraints

- Target repo adalah `../babehwash-laundry-beta`.
- Sekaligus memperbaiki temuan audit pada `deploy-staging.yml` dan `deploy.yml`: jalankan `wrangler deploy` sebelum `wrangler secret bulk` dan hapus fallback `vars.PREVIEW_VITE_SUPABASE_URL`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `../babehwash-laundry-beta/.env.example`
- `../babehwash-laundry-beta/README.md`
- `../babehwash-laundry-beta/docs/ENVIRONMENT_SETUP.md`
- `../babehwash-laundry-beta/docs/TROUBLESHOOTING.md`
- `../babehwash-laundry-beta/apps/api/wrangler.jsonc`
- `../babehwash-laundry-beta/apps/web/wrangler.jsonc`
- `../babehwash-laundry-beta/.github/workflows/deploy-staging.yml`
- `../babehwash-laundry-beta/.github/workflows/deploy.yml`
- `../babehwash-laundry-beta/scripts/setup-infra.mjs`

## Implementation Steps

1. Perbarui `.env.example`, `README.md`, `docs/ENVIRONMENT_SETUP.md`, dan `docs/TROUBLESHOOTING.md` agar `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_LOCALE`, dan `OAUTH_GOOGLE_ENABLED` hanya didokumentasikan untuk `apps/api`.
2. Perbarui `.github/workflows/deploy-staging.yml` dan `.github/workflows/deploy.yml` agar `wrangler deploy` dijalankan lebih dulu, lalu menyinkronkan `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` hanya ke Worker `apps/api` via `wrangler secret bulk`, serta hapus `vars.PREVIEW_VITE_SUPABASE_URL`.
3. Perbarui `scripts/setup-infra.mjs` agar tidak menulis `apps/web/.dev.vars` dan tidak menyuntikkan secret Supabase ke `apps/web`.

## Acceptance Criteria

- [ ] Tidak ada referensi `apps/web/.dev.vars` atau `SUPABASE_PUBLISHABLE_KEY` pada `apps/web` di docs, scripts, maupun deploy workflows.
- [ ] `bun run lint:docs` dan `bun run format:check` lulus di `../babehwash-laundry-beta`.

## Verification

```bash
cd ../babehwash-laundry-beta && bun run lint:docs && bun run format:check
```
