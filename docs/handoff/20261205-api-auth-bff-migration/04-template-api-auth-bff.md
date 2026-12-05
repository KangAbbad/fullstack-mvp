# Task 04: Move Auth BFF to Template API Worker

- **Wave**: 2
- **Depends On**: Task 01
- **Status**: Todo

## Objective

Memindahkan seluruh modul Auth BFF (`auth-rest`, `cookies`, `cookie-parse`, `csrf`, `handlers`, `oauth`, `pkce`, `rate-limit`, `refresh-lock`, `responses`, `session`) dan endpoint `/auth/*` dari `template/apps/web` ke `template/apps/api`.

## Context & Constraints

- `apps/api` berjalan di Hono on Cloudflare Workers (`workerd`); gunakan `hono/cookie` (`getCookie`, `setCookie`, `deleteCookie`) atau Web `Headers`/`Set-Cookie` standar yang kompatibel dengan `workerd` (tanpa dependensi `@tanstack/react-start/server`).
- Endpoint resource (`/me`, `/organizations/*`, dll.) tetap harus memvalidasi JWT lewat JWKS dan mengeksekusi query di dalam transaksi RLS.
- Middleware auth di `apps/api` mendukung pembacaan token dari header `Authorization: Bearer ...` maupun fallback cookie `HttpOnly` (dengan auto-refresh ter-serialize dan melampirkan `Set-Cookie` baru jika token hampir kedaluwarsa).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/src/env.ts`
- `template/apps/api/src/app.ts`
- `template/apps/api/src/app.test.ts`
- `template/apps/api/src/middleware/auth.ts`
- `template/apps/api/src/routes/auth.ts`
- `template/apps/api/src/auth/*`
- `template/apps/api/.env.example`

## Implementation Steps

1. Tambahkan `SUPABASE_PUBLISHABLE_KEY`, `APP_LOCALE`, dan `OAUTH_GOOGLE_ENABLED` ke `template/apps/api/src/env.ts` dan `template/apps/api/.env.example`.
2. Port modul `auth-rest.ts`, `cookies.ts`, `cookie-parse.ts`, `csrf.ts`, `handlers.ts`, `oauth.ts`, `pkce.ts`, `rate-limit.ts`, `refresh-lock.ts`, `responses.ts`, dan `session.ts` ke `template/apps/api/src/auth/` menggunakan API Hono/Web standar (`c.req.raw`, `c.header('Set-Cookie', ..., { append: true })`).
3. Daftarkan `authRoutes` pada `/auth` di `template/apps/api/src/app.ts` (`/auth/login`, `/auth/signup`, `/auth/logout`, `/auth/refresh`, `/auth/session`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/user`, `/auth/oauth/google/start`, `/auth/callback`).
4. Perbarui `template/apps/api/src/middleware/auth.ts` agar dapat membaca access/refresh cookie bila dipanggil lewat same-origin proxy tanpa Bearer eksplisit, atau tetap menerima `Authorization: Bearer`.
5. Pindahkan dan sesuaikan unit test (`auth-helpers.test.ts`, `auth-rest.test.ts`, `refresh-lock.test.ts`, serta test endpoint `/auth/*` di `app.test.ts`).

## Acceptance Criteria

- [ ] Seluruh endpoint `/auth/*` berjalan di `template/apps/api` dengan cookie `HttpOnly`, CSRF check, dan rate-limit envelope.
- [ ] Seluruh unit test di `template/apps/api` lulus.

## Verification

```bash
cd template && bun run --filter '@starter/api' typecheck && bun run test -- apps/api/
```
