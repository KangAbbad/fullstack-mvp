# Task 03: Deprecate Silent Auto-Provision in Template

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Remove deprecated silent personal-workspace auto-provision on `GET /me` (`ensureOnboardedPrincipal`, `ensureDefaultOrganization`, `defaultWorkspaceName`), update API/RLS tests and template docs (`ARCHITECTURE.md`, `TROUBLESHOOTING.md`), and record `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md`.

## Context & Constraints

- Under the 2-path Owner/Member tenant model, roles live on `public.memberships` (`UNIQUE(organization_id, user_id)`), and a newly registered user starts with zero memberships until they either create an organization (`POST /organizations`, becoming `owner`) or accept an invitation (becoming `member`).
- Silent auto-provision on `GET /me` creates unwanted empty organizations for users who intend to join an existing organization as a member.
- Keep `template/docs/ARCHITECTURE.md`, `template/docs/TROUBLESHOOTING.md`, and `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md` app-agnostic (`lint:docs` checks `template/docs/`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/src/routes/me.ts`
- `template/apps/api/src/db/types.ts`
- `template/apps/api/src/db/drizzle-repository.ts`
- `template/apps/api/src/db/memory-repository.ts`
- `template/packages/shared/src/i18n.ts`
- `template/apps/api/src/routes/onboarding.test.ts`
- `template/apps/api/src/db/rls.integration.test.ts`
- `template/docs/ARCHITECTURE.md`
- `template/docs/TROUBLESHOOTING.md`
- `template/docs/adr/README.md`
- `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md`

## Implementation Steps

1. Remove `ensureOnboardedPrincipal()` from `template/apps/api/src/routes/me.ts` so `GET /me` returns the user's current `memberships` (empty array `[]` when newly signed up) without creating an organization.
2. Remove `ensureDefaultOrganization` from `template/apps/api/src/db/types.ts`, `template/apps/api/src/db/drizzle-repository.ts`, and `template/apps/api/src/db/memory-repository.ts`, keeping `createOrganization` / `bootstrapOrganization` for explicit `POST /organizations` calls.
3. Remove `defaultWorkspaceName` from `template/packages/shared/src/i18n.ts`.
4. Update `template/apps/api/src/routes/onboarding.test.ts` and `template/apps/api/src/db/rls.integration.test.ts` to assert `GET /me` returns `memberships: []` for a new user and to test explicit `POST /organizations` / `createOrganization` onboarding.
5. Update `template/docs/ARCHITECTURE.md` and `template/docs/TROUBLESHOOTING.md` to document explicit Owner/Member onboarding and add staging `Confirm email`, `429 over_email_send_rate_limit`, and `email_address_invalid` DNS validation guidance.
6. Create `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md` and register it in `template/docs/adr/README.md`.

## Acceptance Criteria

- [ ] `GET /me` no longer auto-provisions a personal organization for users with zero memberships.
- [ ] `ensureDefaultOrganization` and `defaultWorkspaceName` are removed from `template/`.
- [ ] `onboarding.test.ts`, `@starter/api` typecheck, `@starter/shared` typecheck, and `npm run lint:docs` pass.

## Verification

```bash
cd template && bun run test apps/api/src/routes/onboarding.test.ts && bun run --filter '@starter/api' typecheck && bun run --filter '@starter/shared' typecheck
cd .. && npm run lint:docs
```
