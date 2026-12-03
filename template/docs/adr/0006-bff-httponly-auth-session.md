# 0006: BFF HttpOnly Auth Session (TanStack + RFC 10017)

- **Status**: Accepted
- **Date**: 2026-12-03
- **Supersedes**: [0002](./0002-ssr-httponly-cookie-bridge.md)

## Context

ADR 0002 mendefinisikan *cookie bridge* di mana browser tetap login lewat Supabase client (`@supabase/supabase-js`), menyimpan token di `localStorage`/memory, lalu menyalin access token ke cookie `HttpOnly` lewat `POST/DELETE /api/session` agar SSR TanStack Start bisa prefetch. Model itu masih mengekspos access dan refresh token ke JavaScript browser, membutuhkan `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` di bundle client, dan membuat refresh tetap hidup di browser.

Dokumentasi resmi Supabase untuk SSR (`@supabase/ssr`) menyatakan cookie `HttpOnly` “tidak diperlukan” / terbatas untuk SPA kaya karena browser perlu membaca refresh token, dan library default menulis cookie session yang dapat dibaca JS. Starter ini memilih arah berlawanan: **true BFF** sesuai kerangka [RFC 10017 (OAuth for Browser-Based Apps)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps) dan primitif autentikasi TanStack Start — token **tidak pernah** masuk ke JS browser; refresh hanya di server web worker.

Batasan tetap dari [ADR 0001](./0001-auth-es256-jwks-and-rls.md): tanpa `service_role` di runtime; API worker hanya verifier JWKS.

## Decision

1. **Lokasi BFF di `apps/web`**: Auth BFF hidup di TanStack Start server routes / server functions pada web worker (same-origin dengan SPA). API worker **bukan** OAuth/login client; cookie session harus same-origin dengan frontend.
2. **Namespace `/api/auth/*`**: Login, signup, logout, refresh, session metadata, password recovery/update, OAuth start, dan callback PKCE diganti dari sinkronisasi client → cookie menjadi grant Auth REST di server. Respons session ke browser hanya metadata non-secret (`authenticated`, `email`, `expiresAt`, `organizationId`) — **tanpa** access/refresh token.
3. **Cookie HttpOnly server-held**: Access dan refresh disimpan lewat `setCookie` / `getCookie` / `deleteCookie` dari `@tanstack/react-start/server` (NEVER `setResponseHeader('Set-Cookie')`). Atribut: `HttpOnly`, `Secure` (HTTPS), `SameSite=Lax`, `Path=/`, tanpa `Domain`; prefer prefix `__Host-` di staging/prod HTTPS. Access `Max-Age` ≈ sisa `exp` JWT; refresh `Max-Age` jauh ke depan (Auth yang mengontrol revoke).
4. **Same-origin proxy Bearer inject**: Browser memanggil resource API hanya lewat same-origin `/api/...` dengan `credentials: 'same-origin'`. Proxy (`/api/$`) membaca access cookie, refresh proaktif/serialize bila near-expiry atau 401, inject `Authorization: Bearer <access>` ke upstream API (service binding), strip `Cookie` upstream, dan set `Cache-Control: private, no-store` pada respons yang menyentuh session.
5. **Publishable key server-only di web worker**: `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) hanya di env/server secrets web worker (wrangler / `.dev.vars` / server env Start). Frontend **NEVER** bundle atau baca `VITE_SUPABASE_*` dan **NEVER** mengimpor `@supabase/supabase-js` di client path. BFF memanggil Auth REST dengan header `apikey` publishable — bukan `service_role`.
6. **Divergensi sengaja dari `@supabase/ssr`**: Kita **tidak** memakai default cookie non-HttpOnly `@supabase/ssr` maupun pola “browser holds refresh token”. Refresh token single-use di-serialize di BFF/proxy agar reuse di luar interval tidak me-revoke seluruh session. OAuth (Google pertama) memakai PKCE + `state` di cookie HttpOnly pendek; callback exchange di server yang sama.

## Alternatives Considered

- **Mempertahankan ADR 0002 (client sync token → cookie bridge)**: Ditolak karena access/refresh tetap di JS, `VITE_SUPABASE_*` tetap di client, dan refresh tetap browser-side — tidak memenuhi “tokens never in JS”.
- **Mengikuti default `@supabase/ssr` (cookie terbaca JS)**: Ditolak karena bertentangan dengan tujuan XSS-resistant HttpOnly dan model TanStack/RFC BFF; library browser Supabase tidak dipakai.
- **Menempatkan BFF login di `apps/api`**: Ditolak karena cookie session harus same-origin dengan SPA; API worker tetap verifier JWT saja (JWKS), bukan pemegang cookie browser.
- **Memakai `service_role` untuk Auth Admin di BFF**: Ditolak — melanggar ADR 0001 dan memperbesar blast radius.

## Consequences

### Positif

- Access dan refresh token tidak pernah tersedia ke script browser; risiko pencurian token via XSS turun drastis.
- Bundle client bebas `VITE_SUPABASE_*` dan bebas `@supabase/supabase-js`.
- SSR dan client memakai kontrak cookie yang sama; proxy memastikan API tetap menerima Bearer yang diverifikasi JWKS.
- Selaras TanStack authentication server primitives dan kerangka RFC 10017 BFF.

### Negatif / Trade-off

- Kompleksitas BFF di web worker: Auth REST client, CSRF Origin pada non-GET auth, rate-limit login/signup/recover, serialisasi refresh single-use.
- CI/CD dan wrangler harus menyuntikkan `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` ke **web** worker (bukan bake ke Vite client).
- Redirect URL Supabase Dashboard harus mengarah ke `/api/auth/callback` (bukan hanya hash/query di browser).
- `WEB_ORIGIN` CORS pada API menjadi jalur cadangan; browser default ke same-origin `/api` + service binding.
