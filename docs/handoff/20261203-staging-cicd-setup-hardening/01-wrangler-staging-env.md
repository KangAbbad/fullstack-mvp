# Task 01: Wrangler Staging Environment Isolation

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menambahkan blok `env.staging` di `template/apps/api/wrangler.jsonc` dan `template/apps/web/wrangler.jsonc` agar perintah `wrangler deploy --env staging` menargetkan Worker staging terpisah dan tidak pernah menimpa Worker production.

## Context & Constraints

- Saat ini kedua `wrangler.jsonc` hanya memiliki konfigurasi top-level (`starter-app-api` dan `starter-app-web`). Akibatnya, workflow staging dan production menulis ke Worker yang sama.
- Di Wrangler, resource bindings (`vars`, `hyperdrive`, `r2_buckets`, `services`) bersifat non-inheritable, sehingga harus dideklarasikan eksplisit di dalam `env.staging`.
- Pertahankan string `starter-app` pada nama Worker dan bucket di dalam template karena `bin/cli.mjs` mengganti `starter-app` dengan `<slug>` saat scaffolding proyek baru.
- Gunakan placeholder `REPLACE_WITH_STAGING_HYPERDRIVE_ID` untuk ID Hyperdrive staging agar dapat dibedakan dari top-level production placeholder `REPLACE_WITH_HYPERDRIVE_ID`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/wrangler.jsonc`
- `template/apps/web/wrangler.jsonc`

## Implementation Steps

1. Di `template/apps/api/wrangler.jsonc`:
   - Tambahkan `"ENVIRONMENT": "production"` di dalam `vars` top-level (bersama `WEB_ORIGIN`).
   - Tambahkan blok `"env": { "staging": { ... } }` yang berisi:
     - `"vars"`: `"ENVIRONMENT": "staging"` dan `"WEB_ORIGIN": "http://localhost:3760,http://127.0.0.1:3760"`.
     - `"hyperdrive"`: `[{ "binding": "HYPERDRIVE", "id": "REPLACE_WITH_STAGING_HYPERDRIVE_ID", "localConnectionString": "postgresql://postgres:postgres@127.0.0.1:3763/postgres" }]`.
     - `"r2_buckets"`: `[{ "binding": "UPLOADS_BUCKET", "bucket_name": "starter-app-uploads-staging" }]`.
2. Di `template/apps/web/wrangler.jsonc`:
   - Tambahkan blok `"env": { "staging": { "services": [{ "binding": "API", "service": "starter-app-api-staging" }] } }` agar Worker web staging terhubung ke Worker API staging.

## Acceptance Criteria

- [ ] `template/apps/api/wrangler.jsonc` memiliki top-level production dan `env.staging` terpisah dengan binding `HYPERDRIVE`, `UPLOADS_BUCKET`, dan `vars`.
- [ ] `template/apps/web/wrangler.jsonc` memiliki `env.staging` dengan service binding `API` ke `starter-app-api-staging`.
- [ ] Kedua perintah `wrangler deploy --dry-run` (production) dan `wrangler deploy --env staging --dry-run` (staging) berjalan tanpa error validasi config.

## Verification

```bash
cd template && bun --cwd apps/api wrangler deploy --dry-run --outdir dist
cd template && bun --cwd apps/api wrangler deploy --env staging --dry-run --outdir dist
cd template && bun --cwd apps/web wrangler deploy --env staging --dry-run --outdir dist
npm run test:cli
```
