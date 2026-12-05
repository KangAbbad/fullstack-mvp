# Task 02: Update Plugin & Cursor Standards for API-Owned Auth BFF

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Memperbarui skill dan rule di `plugin/` dan `plugin-cursor/` agar standar `fullstack-mvp-kit` mencerminkan arsitektur baru: Auth BFF + seluruh secret Supabase hanya di `apps/api`, sedangkan `apps/web` murni UI + SSR + same-origin proxy.

## Context & Constraints

- Semua perubahan pada `plugin/` harus disinkronkan ke `plugin-cursor/` agar editor isolation test (`tests/editor-isolation.test.mjs`) dan `npm run test:plugin` tetap lulus.
- Hindari menuliskan path/nama proyek spesifik di luar contoh ilustratif berlabel.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/backend-data-standards/SKILL.md`
- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/mvp-migrate/SKILL.md`
- `plugin-cursor/skills/backend-data-standards/SKILL.md`
- `plugin-cursor/skills/mvp-bootstrap/SKILL.md`
- `plugin-cursor/skills/mvp-migrate/SKILL.md`

## Implementation Steps

1. Perbarui `plugin/skills/backend-data-standards/SKILL.md` pada bagian _Authentication security_ agar menyatakan `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` hanya disimpan di `apps/api` (`apps/api/.dev.vars` / wrangler secrets), bukan di `apps/web`, dan `apps/web` hanya mem-forward `Cookie`/`Set-Cookie` melalui same-origin `/api/*` Service Binding.
2. Perbarui `plugin/skills/mvp-bootstrap/SKILL.md` dan `plugin/skills/mvp-migrate/SKILL.md` pada bagian setup env/secrets dan BFF auth agar tidak lagi menginstruksikan `apps/web/.dev.vars` atau secret Supabase di `apps/web`.
3. Terapkan perubahan identik ke `plugin-cursor/skills/...`.

## Acceptance Criteria

- [ ] Tidak ada referensi `apps/web/.dev.vars` atau penyuntikan `SUPABASE_PUBLISHABLE_KEY` ke `apps/web` di skill `plugin/` maupun `plugin-cursor/`.
- [ ] `npm run lint:docs`, `npm run test:plugin`, dan `node --test tests/editor-isolation.test.mjs` lulus.

## Verification

```bash
npm run lint:docs && npm run test:plugin && node --test tests/editor-isolation.test.mjs
```
