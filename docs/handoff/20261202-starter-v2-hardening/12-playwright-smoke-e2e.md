# Task 12: Playwright Smoke E2E Suite

- **Wave**: 3
- **Depends On**: Task 08, Task 09
- **Status**: Todo

## Objective

Menambahkan setup Playwright smoke E2E test di `template/` untuk memverifikasi alur kritikal browser nyata (halaman login, navigasi ke signup/forgot-password, redirect route terproteksi ke `/login`, dan halaman 404).

## Context & Constraints

- Unit test Vitest di `template` sudah menguji logika terisolasi dengan in-memory repository, tetapi belum memverifikasi integrasi browser nyata (SSR + TanStack Router client hydration).
- Konfigurasi Playwright harus terpisah dari `bun run test` (Vitest) dengan script tersendiri (`test:e2e`) agar unit test tetap cepat dan tidak membutuhkan browser binary saat CI ringan.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/playwright.config.ts`
- `template/e2e/auth-smoke.spec.ts`
- `template/package.json`

## Implementation Steps

1. Tambahkan `@playwright/test` di `devDependencies` dan script `"test:e2e": "playwright test"` di `template/package.json`.
2. Buat `template/playwright.config.ts` yang menjalankan web server lokal (`vite dev` / `vite preview`) pada port `3760` secara otomatis saat E2E dijalankan.
3. Buat `template/e2e/auth-smoke.spec.ts` yang menguji:
   - Akses `/` tanpa sesi ter-redirect ke `/login`.
   - Halaman `/login` merender form dan tautan ke `/signup` serta `/forgot-password` berfungsi.
   - Akses route tidak dikenal merender komponen 404 yang rapi.

## Acceptance Criteria

- [ ] `template/playwright.config.ts` dan `template/e2e/auth-smoke.spec.ts` tersedia dan lolos typecheck.
- [ ] Script `test:e2e` terdaftar di `template/package.json`.
- [ ] `bun run typecheck` dan `bun run build` di `template` tetap lolos.

## Verification

```bash
cd template && bun run typecheck && bun run build
```
