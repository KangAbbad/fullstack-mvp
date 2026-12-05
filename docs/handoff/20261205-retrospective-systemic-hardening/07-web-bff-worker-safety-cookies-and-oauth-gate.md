# Task 07: Web BFF Worker Safety, Cookie Naming, `__Host-` Deletion, PKCE `state`, & Opt-In OAuth

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Fix all server-side BFF auth defects in `template/apps/web`: make `refresh-lock.ts` safe on Cloudflare Workers isolates, align cookie prefixes to `starter_app_*` so CLI slug replacement covers every cookie, fix `__Host-*` cookie deletion (`secure: true`), pass and verify PKCE `state` for Google OAuth, gate Google OAuth behind `OAUTH_GOOGLE_ENABLED`, localize `rateLimited()`, and allow `API_ORIGIN` env override in `lib/api.ts`.

## Context & Constraints

- Cloudflare `workerd` throws `Cannot perform I/O on behalf of a different request` if Request B awaits an in-flight `fetch()` Promise created inside Request A. Only plain serialized token data may be cached across requests within Supabase's reuse window, and every response returning refreshed tokens must call `applyTokenCookies`.
- RFC 6265bis requires `__Host-` cookies to always include `Secure` even when deleting (`Max-Age=0`).
- Decision #3 hides Google OAuth by default unless `OAUTH_GOOGLE_ENABLED=true`.
- Decision #5 localizes BFF error messages via `@starter/shared` (`APP_LOCALE`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/server/auth/**`
- `template/apps/web/src/routes/api.auth.*.ts`
- `template/apps/web/src/routeTree.gen.ts`
- `template/apps/web/src/lib/api.ts`
- `template/apps/web/src/lib/api.proxy.test.ts`
- `template/apps/web/src/lib/ssr-data.ts`
- `template/apps/web/.dev.vars.example`
- `template/apps/web/.env.example`
- `template/.env.example`

## Implementation Steps

1. Refactor `template/apps/web/src/server/auth/refresh-lock.ts` and `refresh-lock.test.ts`:
   - Remove cross-request shared `Promise` map (`inflightByRefreshToken`).
   - Cache only plain resolved `{ accessToken, refreshToken, expiresAt }` briefly by refresh token hash (within the Supabase reuse window) so concurrent requests do not share I/O objects, and ensure callers always invoke `applyTokenCookies` on their own response context.
2. Update `template/apps/web/src/server/auth/cookie-parse.ts` and `cookies.ts`:
   - Rename cookies to `'starter_app_access'`, `'starter_app_refresh'`, `'starter_app_pkce'`, keeping `LEGACY_SESSION_COOKIE_NAME = 'starter_app_session'`.
   - Fix `clearSessionCookies` / `deleteCookie` so `__Host-*` cookies always set `secure: true`.
3. Update `template/apps/web/src/server/auth/handlers.ts`, `oauth.ts`, `responses.ts`, `env.ts`, and `auth-helpers.test.ts`:
   - Add `OAUTH_GOOGLE_ENABLED` (boolean, default `false`) and `APP_LOCALE` (default `'id'`) to `env.ts`; include `oauthGoogleEnabled` in `GET /api/auth/session` response.
   - Return `503` / redirect `/login?error=config` when Google OAuth is disabled; pass `state: pkce.state` into the OAuth authorize URL and strictly require + compare `state` in `/api/auth/callback`.
   - Localize `rateLimited()` and auth errors using `getMessages(resolveLocale(env.APP_LOCALE))` from `@starter/shared`.
   - Remove barrel `template/apps/web/src/server/auth/index.ts` and import directly from concrete modules in `routes/api.auth.*.ts`.
4. Update `template/apps/web/src/lib/api.ts` and `api.proxy.test.ts` to read `process.env.API_ORIGIN` / `env.API_ORIGIN` before falling back to `'http://localhost:3761'`.
5. Update `template/.env.example`, `template/apps/web/.env.example`, and `template/apps/web/.dev.vars.example` with `APP_LOCALE=id`, `VITE_APP_LOCALE=id`, and `OAUTH_GOOGLE_ENABLED=false` (with zero `VITE_SUPABASE_*`).

## Acceptance Criteria

- [ ] `refresh-lock.ts` never shares in-flight `fetch()` Promises across requests and applies cookies on every response.
- [ ] All BFF cookies use `starter_app_*`, and `__Host-*` deletion passes `secure: true`.
- [ ] Google OAuth sends and verifies `pkce.state` and respects `OAUTH_GOOGLE_ENABLED` (default `false`).
- [ ] `apps/web` unit tests for `server/auth` and `api.proxy.test.ts` pass.

## Verification

```bash
bun --cwd template/apps/web run test
bun --cwd template run typecheck
```
