# Task 03: Babehwash CI/CD, Docs Linter & Governance Sync

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menutup seluruh temuan audit CI/CD, governance GitHub, dan kebersihan repo di `babehwash-laundry-beta` agar sejajar dengan `fullstack-mvp/template`.

## Context & Constraints

- Target repo adalah sibling repository `../babehwash-laundry-beta`.
- Perubahan hanya menyentuh workflow GitHub, `package.json`, `scripts/lint-docs.mjs`, `.gitignore`, dan penghapusan `docs/SIMULATE_ISSUE_CLOSE.md`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `../babehwash-laundry-beta/.github/workflows/ci.yml`
- `../babehwash-laundry-beta/.github/workflows/close-staging-issues.yml`
- `../babehwash-laundry-beta/.github/workflows/sync-main-to-staging.yml`
- `../babehwash-laundry-beta/scripts/lint-docs.mjs`
- `../babehwash-laundry-beta/package.json`
- `../babehwash-laundry-beta/.gitignore`
- `../babehwash-laundry-beta/docs/SIMULATE_ISSUE_CLOSE.md`

## Implementation Steps

1. Salin dan sesuaikan `.github/workflows/close-staging-issues.yml` dan `.github/workflows/sync-main-to-staging.yml` dari `fullstack-mvp/template/.github/workflows/` ke `../babehwash-laundry-beta/.github/workflows/`.
2. Perbarui `../babehwash-laundry-beta/.github/workflows/ci.yml` untuk menambahkan `permissions: { contents: read, pull-requests: read }`, job `branch-policy`, serta step `bun run lint:tw` dan `bun run lint:docs`.
3. Salin `scripts/lint-docs.mjs` ke `../babehwash-laundry-beta/scripts/lint-docs.mjs` dan tambahkan script `"lint:docs": "node scripts/lint-docs.mjs"` di `../babehwash-laundry-beta/package.json`.
4. Tambahkan `.gemini/` ke `../babehwash-laundry-beta/.gitignore` dan hapus file sementara `../babehwash-laundry-beta/docs/SIMULATE_ISSUE_CLOSE.md`.

## Acceptance Criteria

- [ ] `close-staging-issues.yml` dan `sync-main-to-staging.yml` ada di `../babehwash-laundry-beta/.github/workflows/`.
- [ ] `ci.yml` memiliki `branch-policy`, `lint:tw`, dan `lint:docs`.
- [ ] `bun run lint:docs` berjalan sukses di `../babehwash-laundry-beta`.

## Verification

```bash
cd ../babehwash-laundry-beta && bun run lint:docs && bun run format:check
```
