# Task 02: Fix Template Auth Proxy `503` Fallback and Error Copy

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Fix the local Miniflare Service Binding `503 text/plain` proxy failure in `template/apps/web/src/lib/api.ts`, tighten HTTP `503` classification in `template/apps/web/src/lib/auth-client.ts`, and replace login-specific error copy leaked into `/signup` and `/forgot-password`.

## Context & Constraints

- When `apps/web` runs via `@cloudflare/vite-plugin` (`vite dev`) and `apps/api` runs separately via `wrangler dev`, the local Miniflare stub for `env.API` returns `503 text/plain` with `Worker "..." not found.` instead of forwarding to `apps/api`.
- Genuine `503` JSON responses returned by `apps/api` (such as `{ code: 'config', error: '...' }`) must pass through untouched without fallback.
- `template/apps/web/src/lib/ssr-data.ts` also calls `fetchApiUpstream()`, so placing the fallback inside `fetchApiUpstream()` fixes both `/api/*` proxy routes and SSR `/me` bootstrap.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/lib/api.ts`
- `template/apps/web/src/lib/auth-client.ts`
- `template/apps/web/src/lib/login.ts`
- `template/apps/web/src/routes/signup.tsx`
- `template/apps/web/src/routes/forgot-password.tsx`
- `template/apps/web/src/lib/api.proxy.test.ts`
- `template/apps/web/src/lib/auth-client.test.ts`
- `template/apps/web/src/lib/login.test.ts`

## Implementation Steps

1. In `template/apps/web/src/lib/api.ts`, add `isMissingLocalServiceBindingResponse(response, bodyText)` and update `fetchApiUpstream()` so a `503` `text/plain` response from `apiBinding` matching `Worker "..." not found.` falls back to `fetch(${origin}${normalizedPath}, init)` while preserving genuine JSON `503` responses.
2. In `template/apps/web/src/lib/auth-client.ts`, update `authErrorKind()` and `requestPasswordReset()` so `503` maps to `'config'` only when the JSON payload includes `code: 'config'` or a configuration error message, mapping all other `503` responses to `'network'`. Update `signUp()` to use context-appropriate error handling.
3. In `template/apps/web/src/lib/login.ts`, `template/apps/web/src/routes/signup.tsx`, and `template/apps/web/src/routes/forgot-password.tsx`, make `config` error messages neutral across `id` and `en` catalogs and add signup/forgot fallback copy so non-login pages never display *"Tidak bisa masuk. Coba lagi."* or *"Unable to sign in. Try again."*.
4. Add and update unit tests in `api.proxy.test.ts`, `auth-client.test.ts`, and `login.test.ts` covering the local Service Binding fallback, JSON `503` passthrough, `503` classification, and signup/forgot error copy.

## Acceptance Criteria

- [ ] Local Service Binding `503 text/plain` (`Worker "..." not found.`) falls back to `API_ORIGIN` / `http://localhost:3761` in `fetchApiUpstream()`.
- [ ] Non-JSON `503` responses classify as `'network'`, while JSON `{ code: 'config' }` `503` responses classify as `'config'`.
- [ ] `/signup` and `/forgot-password` display context-appropriate error messages instead of login-only copy.
- [ ] All unit tests and web typechecks pass.

## Verification

```bash
cd template && bun run test apps/web/src/lib/api.proxy.test.ts apps/web/src/lib/auth-client.test.ts apps/web/src/lib/login.test.ts && bun run --filter '@starter/web' typecheck
```
