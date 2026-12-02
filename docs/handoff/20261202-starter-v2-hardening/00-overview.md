# Handoff Overview: Starter v2 Hardening, ADR System, and Principle-First Docs Gate

- **Date**: 2026-12-02
- **Goal**: Menyempurnakan `fullstack-mvp` dan plugin `fullstack-mvp-kit` pada 8 area kunci agar benar-benar app-agnostic, production-ready, dilengkapi sistem ADR, serta memiliki SOP berbasis prinsip dengan gate verifikasi gaya bahasa dokumentasi.

## Architecture & Shared Contracts

1. **App-Agnostic Semantic CSS Tokens (`apps/web/src/styles/app.css`)**
   - Token sisa domain keuangan (`--expense-soft`, `--due-soft`, `bg-expense-soft`, `text-expense`, `bg-due-soft`, `text-due`) digantikan oleh token semantik umum (`destructive`, `warning`, `info`, `success` beserta varian `-soft` jika diperlukan).
   - Komponen `Money` boleh tetap mendukung prop variant domain-specific secara internal, tetapi memetakan stylenya ke token semantik umum.

2. **Centralized Locale & Timezone (`packages/shared/src/locale.ts`)**
   - Satu sumber kebenaran untuk `DEFAULT_LOCALE` (default `'id-ID'`) dan `DEFAULT_TIMEZONE` (default `'Asia/Jakarta'`), dapat di-override via environment variable (`PUBLIC_LOCALE` / `APP_LOCALE` & `APP_TIMEZONE`).
   - Seluruh formatter tanggal, komponen picker, audit log filter, dan `<html lang>` membaca konfigurasi ini.

3. **Backend Observability & Hardening (`apps/api/src/`)**
   - Middleware global di `app.ts`: `secureHeaders()`, `requestId()`, structured JSON logger (mencatat `requestId`, `method`, `path`, `status`, `durationMs`), dan rate-limit middleware opsional berbasis Cloudflare Rate Limiting binding.
   - `app.onError` mengekspor hook error reporting opsional dan tidak membocorkan detail internal ke response client.
   - `GET /health` tetap menjadi liveness probe cepat, sementara `GET /health/ready` memverifikasi konektivitas database.

4. **Lightweight ADR System (`template/docs/adr/`)**
   - Menggunakan format ringan MADR/Nygard (`Context`, `Decision`, `Alternatives Considered`, `Consequences`) dan tabel indeks di `template/docs/adr/README.md`.
   - Mencakup 4 ADR baseline (`0001`–`0004`) untuk mengunci invarians arsitektur inti starter kit.

5. **Principle-First SOP & Docs Verification Gate (`scripts/lint-docs.mjs`)**
   - Panduan SOP/skill ditulis berbasis prinsip, tujuan, dan invarians agar AI agent tidak terpaku pada satu contoh pekerjaan.
   - Gate otomatis `lint:docs` memverifikasi kebersihan dokumentasi dari kebocoran domain lama, frasa AI-slop/formulaik, dan tautan relatif yang rusak.

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-semantic-theme-tokens.md](./01-semantic-theme-tokens.md) - Migrasi token CSS sisa domain keuangan ke token semantik umum di `apps/web`
- [ ] [02-locale-timezone-config.md](./02-locale-timezone-config.md) - Sentralisasi konfigurasi `DEFAULT_LOCALE` dan `DEFAULT_TIMEZONE` di `@starter/shared`
- [ ] [03-api-production-hardening.md](./03-api-production-hardening.md) - Penambahan `secureHeaders`, `requestId`, structured logging, rate limit opsional, dan `/health/ready`
- [ ] [04-adr-system-template.md](./04-adr-system-template.md) - Penyusunan sistem ADR di `template/docs/adr/` beserta template dan 4 ADR baseline
- [ ] [05-docs-phrasing-lint-gate.md](./05-docs-phrasing-lint-gate.md) - Pembuatan skrip `lint:docs` dan integrasinya ke root `package.json` serta CI
- [ ] [06-cicd-staging-and-migration-safety.md](./06-cicd-staging-and-migration-safety.md) - Penambahan deploy otomatis `staging` dan guard migrasi Drizzle sebelum `wrangler deploy`
- [ ] [07-api-email-and-cron-patterns.md](./07-api-email-and-cron-patterns.md) - Pola abstraksi `Mailer` dan entry point `scheduled()` Cloudflare Workers

### Wave 2 (After Wave 1)

- [ ] [08-web-root-error-boundary-and-toast.md](./08-web-root-error-boundary-and-toast.md) - Pembersihan `__root.tsx`, penambahan global `errorComponent`, dan sistem `Toaster` (Depends on: `01`, `02`)
- [ ] [09-auth-signup-and-password-recovery.md](./09-auth-signup-and-password-recovery.md) - Halaman Sign Up, Forgot Password, Reset Password, dan pembaruan token di `login.tsx` (Depends on: `01`, `02`)
- [ ] [10-plugin-principle-sop-and-adr-gate.md](./10-plugin-principle-sop-and-adr-gate.md) - Pembaruan `AGENTS.md`, `mvp-bootstrap`, dan `mvp-migrate` dengan aturan ADR, SOP implisit, dan gate docs (Depends on: `04`, `05`)
- [ ] [11-cli-presets-and-architecture-docs.md](./11-cli-presets-and-architecture-docs.md) - Flag `--locale` & `--type` di `bin/cli.mjs` plus diagram arsitektur dan panduan troubleshooting (Depends on: `02`, `04`)

### Wave 3 (After Wave 2)

- [ ] [12-playwright-smoke-e2e.md](./12-playwright-smoke-e2e.md) - Setup Playwright smoke E2E untuk alur auth, redirect proteksi, dan halaman 404 (Depends on: `08`, `09`)
