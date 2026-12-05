# Task 06: API Runtime RLS (`withRlsContext`), Domain-Neutral Baseline SQL, Onboarding, & Bugfixes

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Enforce real PostgreSQL Row-Level Security at runtime in `apps/api` via `withRlsContext`, strip finance-domain leftovers (`currency`, `/finance/me`, `modal pemilik`, `RECEIPTS_BUCKET`) from schema and API routes, add automatic first-organization onboarding + `POST /organizations`, fix cross-org avatar deletion and member cache invalidation, enable local signup/callback in `supabase/config.toml`, and add `rls.integration.test.ts`.

## Context & Constraints

- Decision #1 requires real runtime RLS via `SET LOCAL role = 'authenticated'` and `set_config('request.jwt.claims', ...)` inside a transaction (`withRlsContext`), plus active `RLS_TEST_DATABASE_URL` integration tests in CI.
- Decision #2 requires new `/signup` users with zero memberships not to hit a dead end: auto-create a default personal organization (`owner` membership) on first authenticated `/me` lookup when the user has 0 memberships, and expose `POST /organizations`.
- Decision #5 requires removing `currency` and `currency_scale` from `organizations` in `0000_baseline.sql` and `schema.ts`, and localizing API error messages via `@starter/shared` (`APP_LOCALE`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/drizzle/**`
- `template/apps/api/src/**`
- `template/apps/api/.env.example`
- `template/supabase/config.toml`

## Implementation Steps

1. Update `template/apps/api/drizzle/0000_baseline.sql` and `template/apps/api/src/db/schema.ts`:
   - Remove `currency`, `currency_scale`, `organizations_currency_code`, and `organizations_currency_scale` from `organizations`.
   - Ensure `GRANT USAGE ON SCHEMA public TO authenticated` and table/sequence grants for `authenticated` exist without recursive RLS loops.
2. Add `withRlsContext(db, principal, fn)` in `template/apps/api/src/db/` that runs a transaction setting `set_config('request.jwt.claims', JSON.stringify({ sub: principal.userId, role: 'authenticated' }), true)` and `SET LOCAL role = 'authenticated'`. Route all user-scoped and org-scoped Drizzle repository queries through `withRlsContext`, keeping owner-level DB access strictly isolated to `auth.users` member provisioning and initial first-org creation.
3. Update `template/apps/api/src/routes/me.ts` and `template/apps/api/src/routes/core.ts` (plus memory/drizzle repositories):
   - Auto-create a default organization + `owner` membership when an authenticated user on `/me` has zero memberships; add `POST /organizations` (`CreateOrganizationInputSchema`).
   - In `DELETE /members/:memberId`, delete the R2 avatar object only when `result.canDeleteAuthAccount === true`.
   - In `POST /members`, call `invalidatePrincipalCache(member.userId)`.
   - Remove `/finance/me` check and `'Hanya owner yang dapat mengubah modal pemilik'` from `middleware/auth.ts`, and remove `RECEIPTS_BUCKET` from `env.ts`.
   - Use `getMessages(resolveLocale(env.APP_LOCALE))` from `@starter/shared` for API error responses.
4. Update `template/supabase/config.toml` to set `enable_signup = true`, add `/api/auth/callback` and wildcard `/**` to `additional_redirect_urls`, and remove `[storage.buckets.receipts]`.
5. Update `template/apps/api/.env.example` (`APP_LOCALE=id`) and add `template/apps/api/src/db/rls.integration.test.ts` (running against `process.env.RLS_TEST_DATABASE_URL`, skipping cleanly offline when unset) verifying cross-tenant isolation under `withRlsContext`.

## Acceptance Criteria

- [ ] `organizations` in `0000_baseline.sql` and `schema.ts` has zero `currency` columns or constraints.
- [ ] User/org-scoped Drizzle queries run inside `withRlsContext` with `SET LOCAL role = 'authenticated'`.
- [ ] First authenticated `/me` for a 0-membership user bootstraps a default organization + `owner` membership, and `POST /organizations` works.
- [ ] `DELETE /members/:memberId` preserves R2 avatar when `canDeleteAuthAccount === false`, and `POST /members` invalidates principal cache.
- [ ] `apps/api` unit tests and `rls.integration.test.ts` pass.

## Verification

```bash
bun --cwd template/apps/api run test
bun --cwd template run typecheck
```
