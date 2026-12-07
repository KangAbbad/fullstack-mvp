# Task 04: 2-Path Organization Onboarding UI & E2E Coverage

- **Wave**: 2
- **Depends On**: Task 01
- **Status**: Todo

## Objective

Replace the dead-end `NoOrganizationAccess` screen in `template/apps/web/src/components/auth/access.tsx` with a 2-path explicit Owner/Member onboarding UI per `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md`, so newly signed-up users can immediately create their first organization or refresh after receiving an invite.

## Context & Constraints

- Consumes the `@starter/shared/i18n` `onboarding` copy and `createOrganizationAndRefresh` helper from Task 01.
- Must follow `tactile-design` and `edit-guard.mjs` rules:
  - Minimum `14px` (`text-sm` or larger; never `text-xs`) for UI text.
  - Use semantic `<button>` / `Button` components (never `<div onClick>` or `<span onClick>`).
  - Product-facing copy only (no developer/internal jargon).
  - Use `zod/v4-mini` if validating form input client-side.
- Preserve `AppLayout` route protection: when `access === 'no-organization'`, render the onboarding UI inside `AppShell` (or clean centered card) without blocking `/profile` or sign-out.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/components/auth/access.tsx`
- `template/apps/web/src/components/auth/access.test.tsx`
- `template/apps/web/src/components/layout/app-layout.tsx`
- `template/apps/web/src/components/layout/app-layout.test.tsx`
- `template/e2e/auth-smoke.spec.ts`

## Implementation Steps

1. Upgrade `NoOrganizationAccess` (or export `OrganizationOnboarding` aliased/used by `NoOrganizationAccess`) in `template/apps/web/src/components/auth/access.tsx`:
   - **Owner path (primary card/form):** Input for organization name (validated with `CreateOrganizationInputSchema` from `@starter/shared/contracts`), submit button calling `createOrganizationAndRefresh({ name, queryClient })`, inline error display, loading state, and success toast via `@/stores/toast`.
   - **Member path (secondary section):** Clear bilingual guidance explaining that invited members should ask their organization admin to add them, with a **Reload / Check Access** button (`queryClient.invalidateQueries({ queryKey: ['me'] })`) and the **Sign Out** button (`signOut({ keepProfile: true })`).
2. Verify `template/apps/web/src/components/layout/app-layout.tsx` renders the updated component cleanly when `access === 'no-organization'` and immediately transitions to `<Outlet />` once `['me']` updates with the new `owner` membership.
3. Add unit/component tests in `template/apps/web/src/components/auth/access.test.tsx` and update `template/apps/web/src/components/layout/app-layout.test.tsx` covering:
   - Validation of empty/too-long organization names.
   - Successful `POST /api/organizations` submission transitioning out of `no-organization` state.
   - Member reload and sign-out actions.
4. Update `template/e2e/auth-smoke.spec.ts` to document/cover the onboarding form visibility when an authenticated user has zero memberships (when `E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD` are provided or via route smoke check).

## Acceptance Criteria

- [ ] Signed-up users with `memberships: []` see a clear 2-path onboarding screen (Create Organization form + Member invite instructions/reload/sign-out) instead of a dead-end screen.
- [ ] Submitting a valid organization name creates the org via `POST /api/organizations`, refreshes `['me']`, and immediately shows the dashboard as `owner`.
- [ ] All template quality checks (`lint`, `lint:tw`, `typecheck`, `test`, `build`) pass.

## Verification

```bash
cd template && bun run lint && bun run lint:tw && bun run typecheck && bun run test && bun run build
```
