# Task 03: Harden `setup-infra.mjs` Pooler Guard & Post-Setup Auth Checklist

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Prevent one of the most common non-programmer setup errors by rejecting Supabase Transaction Pooler (`:6543`) URIs in `template/scripts/setup-infra.mjs` with an actionable fix message pointing to Session Pooler (`:5432`), and print a concise post-`setup:staging` Supabase Auth checklist (`Redirect URL` + disable `Confirm email`).

## Context & Constraints

- Official Supabase docs (`https://supabase.com/docs/guides/database/connecting-to-postgres`, verified 2026-12-07) and `template/docs/TROUBLESHOOTING.md`: Drizzle / `postgres-js` prepared statements and Cloudflare Hyperdrive require **Session Pooler (`:5432`)**, never Transaction Pooler (`:6543`).
- Official Supabase Auth docs (`https://supabase.com/docs/guides/auth/redirect-urls`, verified 2026-12-07): same-origin BFF callback requires `http://localhost:3760/api/auth/callback` in Supabase Auth Redirect URLs, and staging UAT should disable **Confirm email** to avoid the 2 emails/hour built-in mailer cap.
- `template/scripts/setup-infra.mjs` must remain non-secret-leaking (never print raw passwords or tokens).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/scripts/setup-infra.mjs`
- `tests/setup-infra.test.mjs`

## Implementation Steps

1. In `template/scripts/setup-infra.mjs` inside `buildPostgresPoolerUri` (and any URI validation helper):
   - Detect when the parsed `hostPort` ends with `:6543` (or `port === '6543'`).
   - Throw a clear, plain-language error explaining that port `6543` (Transaction Pooler) is incompatible with Drizzle/Hyperdrive and instructing the user to select **Method: Session pooler (port 5432)** in Supabase **Connect -> Connection String** (without echoing any password).
2. Extract or add a clean helper `formatPostStagingChecklist({ webOrigin })` in `setup-infra.mjs` and print it at the end of `runStagingSetup`:
   - Remind the user to open **Supabase Dashboard -> Authentication -> URL Configuration** and add `http://localhost:3760/api/auth/callback` (and `http://localhost:3760/**`).
   - Remind the user to disable **Confirm email** under **Authentication -> Sign In / Providers -> Email** during staging UAT (noting the 2 emails/hour built-in limit).
   - Tell the user the exact next command (`<pm> run dev` and open `http://localhost:3760`).
3. Add unit tests in `tests/setup-infra.test.mjs`:
   - Verify `buildPostgresPoolerUri` throws a helpful error when given a `:6543` Transaction Pooler URI and never leaks the password in the error message.
   - Verify `buildPostgresPoolerUri` continues to accept `:5432` Session Pooler URIs and URL-encodes special characters in passwords.
   - Verify `formatPostStagingChecklist` includes `:3760/api/auth/callback` and `Confirm email`.

## Acceptance Criteria

- [ ] `buildPostgresPoolerUri` rejects `:6543` URIs with a clear Session Pooler (`:5432`) message and zero secret leakage.
- [ ] `setup:staging` prints a clear, beginner-friendly Supabase Auth Redirect URL & Confirm Email checklist at completion.
- [ ] All tests in `tests/setup-infra.test.mjs` pass.

## Verification

```bash
node --test tests/setup-infra.test.mjs
```
