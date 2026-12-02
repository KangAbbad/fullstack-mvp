# Task 11: CLI Presets (`--locale`, `--type`) & Architecture Docs

- **Wave**: 2
- **Depends On**: Task 02, Task 04
- **Status**: Todo

## Objective

Menambahkan opsi CLI `--locale <id|en>` dan `--type <dashboard|saas|minimal>` di `bin/cli.mjs` beserta smoke test-nya, serta melengkapi dokumentasi arsitektur (termasuk diagram Mermaid di root `README.md`) dan panduan troubleshooting di `template/docs/`.

## Context & Constraints

- CLI scaffolder (`bin/cli.mjs`) harus tetap ringkas dan bekerja tanpa flag tambahan (default `id` dan `dashboard`) agar kompatibel dengan penggunaan yang sudah ada.
- Opsi `--locale` mengisi nilai awal locale/timezone di environment template hasil scaffold, sedangkan `--type` mencatat tipe starter yang dipilih ke konfigurasi/prompt awal `mvp-bootstrap`.
- Dokumentasi baru di `README.md`, `template/docs/ARCHITECTURE.md`, dan `template/docs/TROUBLESHOOTING.md` harus lolos gate `lint:docs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `bin/cli.mjs`
- `tests/cli-smoke.test.mjs`
- `README.md`
- `template/docs/ARCHITECTURE.md`
- `template/docs/TROUBLESHOOTING.md`

## Implementation Steps

1. Tambahkan parsing flag `--locale` (`id` | `en`) dan `--type` (`dashboard` | `saas` | `minimal`) di `bin/cli.mjs`, termasuk validasi input dan pencetakan ringkasan pada output CLI.
2. Tambahkan test case untuk flag `--locale` dan `--type` pada `tests/cli-smoke.test.mjs`.
3. Tambahkan diagram arsitektur Mermaid (Browser → TanStack Start SSR/Cookie Bridge → Hono API Worker → Hyperdrive → Supabase Postgres RLS + R2) di `README.md`.
4. Buat `template/docs/ARCHITECTURE.md` (menjelaskan arsitektur runtime, auth bridge, dan tautan ke `docs/adr/`) serta `template/docs/TROUBLESHOOTING.md` (isu umum CORS, session cookie localhost, Hyperdrive cache, dan RLS).

## Acceptance Criteria

- [ ] `bin/cli.mjs` menerima `--locale` dan `--type` dengan validasi yang jelas dan tetap kompatibel mundur tanpa flag.
- [ ] `npm run test:cli` lolos seluruhnya.
- [ ] `README.md`, `ARCHITECTURE.md`, dan `TROUBLESHOOTING.md` lolos `node scripts/lint-docs.mjs`.

## Verification

```bash
npm run test:cli && node scripts/lint-docs.mjs
```
