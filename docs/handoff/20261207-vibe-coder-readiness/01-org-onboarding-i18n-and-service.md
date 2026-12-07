# Task 01: Organization Onboarding i18n & Client Service

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Add bilingual (`id` / `en`) organization onboarding copy to `@starter/shared/i18n` and implement the frontend organization creation service (`POST /organizations`) plus cache/store refresh helper so Wave 2 UI can onboard newly signed-up Owners without a dead-end screen.

## Context & Constraints

- Per `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md`, `GET /me` never auto-provisions an organization (`memberships: []` after signup).
- `apps/api/src/routes/organizations.ts` already exposes `POST /organizations`, accepting `CreateOrganizationInputSchema` (`{ name: string }`) and returning `201` with `MembershipDTO`.
- Frontend requests MUST go through same-origin `/api` (`getClientApiBaseUrl()` in `template/apps/web/src/services/http.ts`) with `credentials: 'include'` and `zod/v4-mini` validation (never bare `import ... from 'zod'`).
- Follow existing service/lib patterns in `template/apps/web/src/services/` and `template/apps/web/src/lib/me.ts`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/packages/shared/src/i18n.ts`
- `template/packages/shared/src/i18n.test.ts`
- `template/apps/web/src/services/organizations/index.ts`
- `template/apps/web/src/lib/organizations.ts`
- `template/apps/web/src/lib/organizations.test.ts`

## Implementation Steps

1. In `template/packages/shared/src/i18n.ts`, add an `onboarding` dictionary section to both `id` and `en` (ensuring `Dict` type parity) covering:
   - Page title & subtitle for users with `memberships: []`
   - Owner path labels: organization name input label, placeholder, submit button, loading state, success toast
   - Member path labels: waiting-for-invitation explanation, reload button, sign-out button
2. Add unit tests in `template/packages/shared/src/i18n.test.ts` verifying `id` and `en` `onboarding` keys are non-empty and structurally aligned.
3. Create `template/apps/web/src/services/organizations/index.ts` implementing `createOrganizationRequest(input: { name: string })`:
   - Validate input with `CreateOrganizationInputSchema` from `@starter/shared/contracts`.
   - Call `fetch(`${getClientApiBaseUrl()}/organizations`, { method: 'POST', credentials: 'include', headers: buildApiHeaders({ hasJsonBody: true }), body: JSON.stringify(parsed) })`.
   - Parse errors via the shared error helper pattern in `http.ts` and validate the `201` response with `MembershipDTOSchema`.
4. Create `template/apps/web/src/lib/organizations.ts` providing `createOrganizationAndRefresh({ name, queryClient })`:
   - Calls `createOrganizationRequest({ name })`.
   - Invalidates/refetches `['me']` via `queryClient.invalidateQueries({ queryKey: ['me'] })` and `queryClient.fetchQuery(meQueryOptions())` so `profileStore` updates immediately with the new `owner` membership and `activeOrganizationId`.
5. Add unit tests in `template/apps/web/src/lib/organizations.test.ts` mocking `fetch` to verify validation, `POST /api/organizations` payload, error propagation, and `['me']` query refresh.

## Acceptance Criteria

- [ ] `@starter/shared/i18n` exports complete `id` and `en` `onboarding` copy with matching types.
- [ ] `createOrganizationRequest` sends `POST /api/organizations` with `credentials: 'include'` and validates against `@starter/shared/contracts`.
- [ ] `createOrganizationAndRefresh` refreshes `['me']` and updates `profileStore` so `activeRole(me)` becomes `'owner'`.
- [ ] Unit tests in `i18n.test.ts` and `organizations.test.ts` pass.

## Verification

```bash
cd template && bun run typecheck && bun run test
```
