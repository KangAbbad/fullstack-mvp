# Handoff Overview: API-Owned Auth BFF Migration (`fullstack-mvp`)

- **Date**: 2026-12-05
- **Goal**: Memindahkan seluruh Auth BFF (Supabase Auth REST, PKCE OAuth, cookie `HttpOnly`, refresh lock, dan CSRF) dari `template/apps/web` ke `template/apps/api` serta menyelaraskan skill `plugin/`, `plugin-cursor/`, script setup, workflow CI/CD, dan test suite di `fullstack-mvp`.

## Architecture & Shared Contracts

- **Single Backend Auth & Data Boundary (`apps/api`)**: Seluruh `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_LOCALE`, `OAUTH_GOOGLE_ENABLED`, serta logika Auth REST + database/RLS hanya hidup di `apps/api`. `apps/web` tidak memiliki `.dev.vars`, `src/server/auth/*`, maupun secret Supabase.
- **Same-Origin Proxy & Two-Way Cookie Forwarding (`apps/web`)**: Browser tetap hanya berkomunikasi ke origin `apps/web` melalui `/api/*` (`apps/web/src/routes/api.$.ts` -> `proxyToApi` via Cloudflare Service Binding). Untuk route `/api/auth/*` (dan SSR bootstrap), `apps/web` meneruskan header `Cookie` ke `apps/api` serta menyalin penuh semua header `Set-Cookie` (`headers.getSetCookie()`) dari `apps/api` ke browser dengan `Cache-Control: private, no-store`.
- **Zero-Trust Downstream Resource Routes**: Endpoint resource di `apps/api` tetap memverifikasi JWT `Bearer` via JWKS (`SUPABASE_URL`) dan mengeksekusi query di dalam transaksi RLS.
- **Shared Contracts**: Kontrak di `template/packages/shared/src/auth.ts` tetap menjadi sumber tunggal untuk `MeResponseDTOSchema`, `AuthSessionResponseDTOSchema`, dan tipe error `rate_limited`.

## ADR Impact Assessment

- Membuat `template/docs/adr/0008-api-worker-auth-bff.md` (men-supersede `0006-bff-httponly-auth-session.md`) pada Wave 1 (Task 01) dan memperbarui `template/docs/adr/README.md`.

## Official Docs Verified

- **IETF RFC 10017 (OAuth 2.0 for Browser-Based Applications — BFF Pattern)**: https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps (verified `2026-12-05`)
- **Cloudflare Workers Service Bindings**: https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/ (verified `2026-12-05`)
- **Cloudflare Workers Pricing & Subrequests**: https://developers.cloudflare.com/workers/platform/pricing/ (verified `2026-12-05`)

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [x] [01-adr-and-auth-contracts.md](./01-adr-and-auth-contracts.md) - Tulis ADR `0008-api-worker-auth-bff.md` di template dan selaraskan kontrak `packages/shared/src/auth.ts`
- [x] [02-plugin-standards-update.md](./02-plugin-standards-update.md) - Perbarui skill `plugin/` dan `plugin-cursor/` agar standar Auth BFF menunjuk ke `apps/api`

### Wave 2 (After Wave 1)

- [x] [03-template-api-auth-bff.md](./03-template-api-auth-bff.md) - Pindahkan Auth BFF dan route `/auth/*` ke `template/apps/api` (Depends on: `01`)
- [x] [04-template-web-thin-proxy-and-ssr.md](./04-template-web-thin-proxy-and-ssr.md) - Sederhanakan `template/apps/web` menjadi UI + SSR + same-origin proxy `Cookie`/`Set-Cookie` (Depends on: `01`)
- [x] [05-template-infra-env-and-workflows.md](./05-template-infra-env-and-workflows.md) - Perbarui `.env.example`, `wrangler.jsonc`, `deploy*.yml`, `setup-infra.mjs`, docs, dan test CLI/infra (Depends on: `01`, `02`)

### Wave 3 (After Wave 2)

- [x] [06-e2e-verification-and-gate.md](./06-e2e-verification-and-gate.md) - Jalankan seluruh quality gate `fullstack-mvp` (`lint:docs`, `test:docs`, `test:cli`, `test:plugin`, `test:template`) (Depends on: `03`, `04`, `05`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Seluruh `Owned Files` di Wave 1 (`01`, `02`) dan Wave 2 (`03`, `04`, `05`) terpisah total per direktori/file tanpa tumpang tindih dalam satu wave.
- **Semantic & Shared-Contract Impact:** Penghapusan `template/apps/web/.dev.vars.example` dan pemindahan `SUPABASE_PUBLISHABLE_KEY` ke `template/apps/api` disinkronkan di `setup-infra.mjs`, `deploy*.yml`, docs, skill plugin, dan test CLI (`tests/setup-infra.test.mjs`, `tests/cli-smoke.test.mjs`).
- **Validator & Intermediate-CI Safety:** Perubahan `template/apps/api` (Task 03) dan `template/apps/web` (Task 04) berada pada Wave 2 yang sama dan diverifikasi bersama pada Wave 3 sehingga `test:template` tetap hijau.
- **Downstream Coverage:** Task 06 mencakup seluruh modul baru di `template/apps/api`, `template/apps/web`, `plugin/`, `plugin-cursor/`, dan `tests/*.test.mjs`.
