# Task 06: End-to-End Verification & Quality Gate (`fullstack-mvp`)

- **Wave**: 3
- **Depends On**: Task 03, Task 04, Task 05
- **Status**: Todo

## Objective

Memverifikasi seluruh quality gate, test suite, dan build Worker pada `fullstack-mvp` setelah seluruh migrasi Auth BFF ke `template/apps/api` selesai.

## Context & Constraints

- Tidak ada file produksi baru yang diubah kecuali perbaikan regresi bila ditemukan saat verifikasi.
- Pastikan bundle client `template/apps/web` bebas `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `@supabase/supabase-js`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `docs/handoff/20261205-api-auth-bff-migration/00-overview.md`

## Implementation Steps

1. Jalankan seluruh suite verifikasi di `fullstack-mvp`: `lint:docs`, `test:docs`, `test:cli`, `test:plugin`, dan `test:template`.
2. Verifikasi bundle Wrangler `--dry-run` untuk `template/apps/api` dan `template/apps/web`.
3. Tandai seluruh checklist task pada `00-overview.md` selesai.

## Acceptance Criteria

- [ ] Semua command verifikasi di `fullstack-mvp` lulus tanpa error atau warning.
- [ ] Bundle client `template/apps/web` bebas `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `@supabase/supabase-js`.

## Verification

```bash
npm run lint:docs && npm run test:docs && npm run test:cli && npm run test:plugin && npm run test:template
```
