# Handoff Overview: API-Owned Auth BFF Migration & Audit Remediation

- **Date**: 2026-12-05
- **Goal**: Memindahkan seluruh Auth BFF (Supabase Auth REST, PKCE OAuth, cookie `HttpOnly`, refresh lock, dan CSRF) dari `apps/web` ke `apps/api` di `fullstack-mvp` (template + plugin + tests) dan `babehwash-laundry-beta`, sekaligus menutup seluruh pelanggaran audit repo `babehwash-laundry-beta`.

## Architecture & Shared Contracts

- **Single Backend Auth & Data Boundary (`apps/api`)**: Seluruh `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_LOCALE`, `OAUTH_GOOGLE_ENABLED`, serta logika Auth REST + database/RLS hanya hidup di `apps/api`. `apps/web` tidak memiliki `.dev.vars`, `src/server/auth/*`, maupun secret Supabase.
- **Same-Origin Proxy & Two-Way Cookie Forwarding (`apps/web`)**: Browser tetap hanya berkomunikasi ke origin `apps/web` melalui `/api/*` (`apps/web/src/routes/api.$.ts` -> `proxyToApi` via Cloudflare Service Binding). Untuk route `/api/auth/*` (dan SSR bootstrap), `apps/web` meneruskan header `Cookie` ke `apps/api` serta menyalin penuh semua header `Set-Cookie` (`headers.getSetCookie()`) dari `apps/api` ke browser dengan `Cache-Control: private, no-store`.
- **Zero-Trust Downstream Resource Routes**: Endpoint resource di `apps/api` tetap memverifikasi JWT `Bearer` via JWKS (`SUPABASE_URL`) dan mengeksekusi query di dalam transaksi RLS, termasuk saat token dibaca atau di-refresh oleh middleware/BFF di `apps/api`.
- **Shared Contracts**: Kontrak di `packages/shared/src/auth.ts` tetap menjadi sumber tunggal untuk `MeResponseDTOSchema`, `AuthSessionResponseDTOSchema`, dan tipe error `rate_limited`.

## ADR Impact Assessment

- **Di `fullstack-mvp/template/docs/adr/`**: Membuat `0008-api-worker-auth-bff.md` (men-supersede `0006-bff-httponly-auth-session.md`) pada Wave 1 (Task 01) dan memperbarui `template/docs/adr/README.md`.
- **Di `babehwash-laundry-beta/docs/adr/`**: Membuat `0010-api-worker-auth-bff.md` (men-supersede `0009-bff-httponly-auth-session.md`) pada Wave 3 (Task 07) dan memperbarui `docs/adr/README.md`.

## Official Docs Verified

- **IETF RFC 10017 (OAuth 2.0 for Browser-Based Applications — BFF Pattern)**: https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps (verified `2026-12-05`)
- **Cloudflare Workers Service Bindings**: https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/ (verified `2026-12-05`)
- **Cloudflare Workers Pricing & Subrequests**: https://developers.cloudflare.com/workers/platform/pricing/ (verified `2026-12-05`)

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-adr-and-auth-contracts.md](./01-adr-and-auth-contracts.md) - Tulis ADR `0008-api-worker-auth-bff.md` di template dan selaraskan kontrak `packages/shared/src/auth.ts`
- [ ] [02-plugin-standards-update.md](./02-plugin-standards-update.md) - Perbarui skill `plugin/` dan `plugin-cursor/` agar standar Auth BFF menunjuk ke `apps/api`
- [ ] [03-babehwash-cicd-and-governance-sync.md](./03-babehwash-cicd-and-governance-sync.md) - Sinkronkan workflow CI/CD, `lint:docs`, `.gitignore`, dan hapus file simulasi sementara di `babehwash-laundry-beta`

### Wave 2 (After Wave 1)

- [ ] [04-template-api-auth-bff.md](./04-template-api-auth-bff.md) - Pindahkan Auth BFF dan route `/auth/*` ke `template/apps/api` (Depends on: `01`)
- [ ] [05-template-web-thin-proxy-and-ssr.md](./05-template-web-thin-proxy-and-ssr.md) - Sederhanakan `template/apps/web` menjadi UI + SSR + same-origin proxy Cookie/Set-Cookie (Depends on: `01`)
- [ ] [06-template-infra-env-and-workflows.md](./06-template-infra-env-and-workflows.md) - Perbarui `.env.example`, `wrangler.jsonc`, `deploy*.yml`, `setup-infra.mjs`, docs, dan test CLI/infra di `fullstack-mvp` (Depends on: `01`, `02`)

### Wave 3 (After Wave 2)

- [ ] [07-babehwash-api-auth-bff-and-audit-fixes.md](./07-babehwash-api-auth-bff-and-audit-fixes.md) - Migrasi Auth BFF ke `babehwash-laundry-beta/apps/api`, tulis ADR `0010`, tambah `writeAuditLog` & `invalidatePrincipalCache`, serta hapus manual JOIN dan barrel `index.ts` (Depends on: `03`, `04`)
- [ ] [08-babehwash-web-thin-proxy-and-ui-fixes.md](./08-babehwash-web-thin-proxy-and-ui-fixes.md) - Migrasi `babehwash-laundry-beta/apps/web` ke thin proxy + SSR, hapus barrel `index.ts`, ganti `handle*`, perbaiki ukuran teks `< 14px`, dan rapikan nama route (Depends on: `03`, `05`)
- [ ] [09-babehwash-infra-workflows-and-docs.md](./09-babehwash-infra-workflows-and-docs.md) - Sinkronkan `.env.example`, docs, `setup-infra.mjs`, serta perbaiki urutan `wrangler deploy` vs `wrangler secret bulk` di `babehwash-laundry-beta` (Depends on: `03`, `06`)

### Wave 4 (After Wave 3)

- [ ] [10-e2e-verification-and-gate.md](./10-e2e-verification-and-gate.md) - Jalankan seluruh quality gate dan verifikasi lintas repo `fullstack-mvp` dan `babehwash-laundry-beta` (Depends on: `04`, `05`, `06`, `07`, `08`, `09`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Seluruh `Owned Files` di Wave 1 (`01`, `02`, `03`), Wave 2 (`04`, `05`, `06`), dan Wave 3 (`07`, `08`, `09`) terpisah total per direktori/file tanpa tumpang tindih dalam satu wave.
- **Semantic & Shared-Contract Impact:** Penghapusan `apps/web/.dev.vars.example` dan pemindahan `SUPABASE_PUBLISHABLE_KEY` ke `apps/api` disinkronkan di seluruh script (`setup-infra.mjs`), workflow (`deploy*.yml`), dokumentasi, skill plugin, dan test CLI (`tests/setup-infra.test.mjs`, `tests/cli-smoke.test.mjs`).
- **Validator & Intermediate-CI Safety:** Perubahan `template/apps/api` (Task 04) dan `template/apps/web` (Task 05) berada pada Wave 2 yang sama dan diverifikasi bersama pada Wave 4 sebelum merge ke `staging` sehingga `test:template` tetap hijau.
- **Downstream Coverage:** Task 10 mencakup seluruh modul baru di `template/apps/api`, `template/apps/web`, `tests/*.test.mjs`, serta seluruh perbaikan backend, frontend, dan CI/CD di `babehwash-laundry-beta`.
