# Task 02: Shared Contracts, Domain Neutrality, & Bilingual (`id`/`en`) i18n

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Define all shared contracts in `template/packages/shared` so API, Web BFF, and UI tasks in Wave 2 can build in parallel against a stable contract: bilingual (`id`/`en`) message catalog, auth session & error code schemas, and `CreateOrganizationInputSchema`.

## Context & Constraints

- Decision #2 adds `POST /organizations` and first-org onboarding (`CreateOrganizationInputSchema`).
- Decision #5 requires real bilingual (`id`/`en`) support driven by `--locale` (`APP_LOCALE` / `VITE_APP_LOCALE`), removing hardcoded Indonesian-only error strings.
- Decision #3 requires `PublicAuthSessionSchema` to expose `oauthGoogleEnabled` so `/login` renders the Google button only when enabled on the server.
- Keep `packages/shared` runtime-agnostic (compatible with both Cloudflare Workers and browser bundles).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/packages/shared/src/**`
- `template/packages/shared/package.json`

## Implementation Steps

1. Add `template/packages/shared/src/i18n.ts` exporting `AppLocaleSchema = z.enum(['id', 'en'])`, `AppLocale`, `resolveLocale(value)`, and `getMessages(locale)` covering auth errors (`rateLimited`, `config`, `credentials`, `pkceMissing`, `oauthFailed`, `otpExpired`, `validation`), API/RBAC errors, and member/organization messages in both `id` and `en`.
2. Update `template/packages/shared/src/auth.ts` to export `PublicAuthSessionSchema` (with optional `oauthGoogleEnabled: z.boolean()`) and `AuthErrorCodeSchema`.
3. Update `template/packages/shared/src/contracts.ts` (and `index.ts` if present) to export `CreateOrganizationInputSchema` (`name` validated cleanly) and re-export the i18n helpers.
4. Add `template/packages/shared/src/i18n.test.ts` and update `template/packages/shared/src/auth.test.ts` to test locale fallback, key parity between `id` and `en`, and new schemas.

## Acceptance Criteria

- [ ] `id` and `en` dictionaries have 100% key parity verified by unit tests.
- [ ] `PublicAuthSessionSchema`, `AuthErrorCodeSchema`, and `CreateOrganizationInputSchema` validate valid and invalid inputs cleanly.
- [ ] `packages/shared` typechecks and passes all unit tests.

## Verification

```bash
bun --cwd template/packages/shared run test
bun --cwd template run typecheck
```
