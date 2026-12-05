# 0006: BFF HttpOnly Auth Session (TanStack + RFC 10017)

- **Status**: Superseded by [0008](./0008-api-worker-auth-bff.md)
- **Date**: 2026-12-03
- **Supersedes**: [0002](./0002-ssr-httponly-cookie-bridge.md)

## Context

ADR 0002 mendefinisikan _cookie bridge_ di mana browser tetap login lewat Supabase client (`@supabase/supabase-js`), menyimpan token di `localStorage`/memory, lalu menyalin access token ke cookie `HttpOnly` lewat `POST/DELETE /api/session` agar SSR TanStack Start bisa prefetch. Model itu masih mengekspos access dan refresh token ke JavaScript browser, membutuhkan variabel Supabase client-side di bundle browser, dan membuat refresh tetap hidup di browser.

Dokumentasi resmi Supabase untuk SSR (`@supabase/ssr`) menyatakan cookie `HttpOnly` terbatas untuk SPA kaya karena browser perlu membaca refresh token, dan library default menulis cookie session yang dapat dibaca JS. Starter ini memilih arah berlawanan: **true BFF** sesuai kerangka [RFC 10017 (OAuth for Browser-Based Apps)](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-browser-based-apps) dan primitif autentikasi TanStack Start. Token **tidak pernah** masuk ke JS browser, dan refresh hanya berjalan di server web worker.

Batasan tetap dari [ADR 0001](./0001-auth-es256-jwks-and-rls.md): tanpa `service_role` di runtime; API worker hanya verifier JWKS.

## Decision

1. **Lokasi BFF di `apps/web`**: Auth BFF hidup di TanStack Start server routes / server functions pada web worker (same-origin dengan SPA). API worker **bukan** OAuth/login client; cookie session harus same-origin dengan frontend.
2. **Namespace `/api/auth/*`**: Login, signup, logout, refresh, session metadata, password recovery/update, OAuth start, dan callback PKCE diganti dari sinkronisasi client ke cookie menjadi grant Auth REST di server. Respons session ke browser hanya metadata non-secret (`authenticated`, `email`, `expiresAt`, `organizationId`, `requiresConfirmation`, `oauthGoogleEnabled`), **tanpa** access maupun refresh token.
3. **Cookie HttpOnly server-held & Penamaan `<slug>_*`**: Access, refresh, PKCE, dan organization context disimpan lewat `setCookie` / `getCookie` / `deleteCookie` dari `@tanstack/react-start/server` (NEVER `setResponseHeader('Set-Cookie')`). Nama cookie memakai pola `<slug>_access`, `<slug>_refresh`, `<slug>_pkce`, dan `<slug>_org` (ditambah pembersihan cookie legasi `<slug>_session`), yang ditulis seragam oleh `bin/cli.mjs` dari basis `starter_app_*`. Atribut: `HttpOnly`, `Secure` (HTTPS), `SameSite=Lax`, `Path=/`, tanpa `Domain`; prefer prefix `__Host-` di staging/prod HTTPS. Penghapusan cookie `__Host-*` wajib selalu menyertakan `secure: true` sesuai spesifikasi RFC 6265bis.
4. **Same-origin proxy Bearer inject & `workerd`-safe refresh**: Browser memanggil resource API hanya lewat same-origin `/api/...` dengan `credentials: 'same-origin'`. Proxy (`/api/$`) membaca access cookie, melakukan refresh proaktif/terserialisasi bila mendekati kedaluwarsa atau 401, menyuntikkan `Authorization: Bearer <access>` ke upstream API (service binding), menghapus `Cookie` ke upstream, dan menyetel `Cache-Control: private, no-store` pada respons yang menyentuh session. Karena Cloudflare `workerd` melarang berbagi Promise `fetch()` lintas konteks `Request` (`Cannot perform I/O on behalf of a different request`), `refresh-lock.ts` tidak boleh menunggu Promise `fetch()` milik request lain; koordinasi refresh hanya menyimpan data token terserialisasi secara singkat dalam jendela reuse dan selalu memanggil `applyTokenCookies` pada setiap request yang memakai token hasil refresh.
5. **Publishable key server-only di web worker**: `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) hanya disimpan di env/server secrets web worker (wrangler / `.dev.vars` / server env Start). Frontend **NEVER** membundle kunci Supabase client-side dan **NEVER** mengimpor `@supabase/supabase-js` di jalur browser. BFF memanggil Auth REST dengan header `apikey` publishable.
6. **PKCE `state` & Opt-in Google OAuth**: Tombol login Google pada `/login` disembunyikan secara default dan hanya aktif bila `OAUTH_GOOGLE_ENABLED=true`. Alur OAuth mengirim `state: pkce.state` saat authorize dan memverifikasi kecocokan `state` di `/api/auth/callback` melalui cookie HttpOnly berumur pendek.

## Alternatives Considered

- **Mempertahankan ADR 0002 (client sync token ke cookie bridge)**: Ditolak karena access/refresh tetap berada di JS, kunci Supabase client tetap masuk ke bundle browser, dan refresh tetap berjalan di browser.
- **Mengikuti default `@supabase/ssr` (cookie terbaca JS)**: Ditolak karena bertentangan dengan tujuan XSS-resistant HttpOnly dan model TanStack/RFC BFF; library browser Supabase tidak dipakai.
- **Menempatkan BFF login di `apps/api`**: Ditolak karena cookie session harus same-origin dengan SPA; API worker tetap verifier JWT saja (JWKS), bukan pemegang cookie browser.
- **Berbagi Promise `fetch()` lintas request di `refresh-lock.ts`**: Ditolak karena memicu error runtime `workerd` saat request kedua mencoba membaca body atau I/O dari request pertama.
- **Memakai `service_role` untuk Auth Admin di BFF**: Ditolak karena melanggar ADR 0001 dan memperbesar blast radius.

## Consequences

### Positif

- Access dan refresh token tidak pernah tersedia ke script browser; risiko pencurian token via XSS turun drastis.
- Bundle client bebas dari variabel Supabase browser dan bebas `@supabase/supabase-js`.
- Refresh single-use aman di runtime isolate Cloudflare Workers tanpa error I/O lintas request.
- SSR dan client memakai kontrak cookie yang sama; proxy memastikan API tetap menerima Bearer yang diverifikasi JWKS.
- Selaras TanStack authentication server primitives dan kerangka RFC 10017 BFF.

### Negatif / Trade-off

- Kompleksitas BFF di web worker: Auth REST client, CSRF Origin pada non-GET auth, rate-limit login/signup/recover, serta koordinasi refresh single-use.
- CI/CD dan wrangler harus menyuntikkan `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` ke **web** worker (bukan ke build Vite client).
- Redirect URL Supabase Dashboard harus mengarah ke `/api/auth/callback` (bukan hanya hash/query di browser).
- `WEB_ORIGIN` CORS pada API menjadi jalur cadangan; browser default ke same-origin `/api` + service binding.
