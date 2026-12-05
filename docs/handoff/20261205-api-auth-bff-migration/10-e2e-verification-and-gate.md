# Task 10: End-to-End Verification & Quality Gate

- **Wave**: 4
- **Depends On**: Task 04, Task 05, Task 06, Task 07, Task 08, Task 09
- **Status**: Todo

## Objective

Memverifikasi seluruh quality gate, test suite, build Worker, dan alur login/session/CRUD pada `fullstack-mvp` dan `babehwash-laundry-beta` setelah seluruh migrasi dan perbaikan audit selesai.

## Context & Constraints

- Tidak ada file produksi baru yang diubah kecuali perbaikan regresi bila ditemukan saat verifikasi.
- Pastikan tidak ada sisa secret, file sementara, atau error runtime saat build maupun dry-run deploy.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `docs/handoff/20261205-api-auth-bff-migration/00-overview.md`

## Implementation Steps

1. Jalankan seluruh suite verifikasi di `fullstack-mvp`: `lint:docs`, `test:docs`, `test:cli`, `test:plugin`, dan `test:template`.
2. Jalankan seluruh suite verifikasi di `../babehwash-laundry-beta`: `lint`, `lint:tw`, `lint:docs`, `format:check`, `typecheck`, `test`, dan `build`.
3. Verifikasi bundle Wrangler `--dry-run` untuk `apps/api` dan `apps/web` di kedua repo.
4. Tandai seluruh checklist task pada `00-overview.md` selesai.

## Acceptance Criteria

- [ ] Semua command verifikasi di `fullstack-mvp` lulus tanpa error atau warning.
- [ ] Semua command verifikasi di `../babehwash-laundry-beta` lulus tanpa error atau warning.
- [ ] Bundle client `apps/web` dipastikan bebas `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `@supabase/supabase-js`.

## Verification

```bash
npm run lint:docs && npm run test:docs && npm run test:cli && npm run test:plugin && npm run test:template
cd ../babehwash-laundry-beta && bun run lint && bun run lint:tw && bun run lint:docs && bun run format:check && bun run typecheck && bun run test && bun run build
```
