# Task 04: Harden Plugin Skills for Auth, Pre-Flight, and Tenant Onboarding

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Update `plugin/skills/mvp-bootstrap/SKILL.md`, `plugin/skills/mvp-migrate/SKILL.md`, and `plugin/skills/backend-data-standards/SKILL.md` to enforce the explicit 2-path Owner/Member tenant architecture, Supabase staging/production email checklists, and pre-flight proxy/env verification before browser UAT.

## Context & Constraints

- Every edit in `plugin/skills/` must stay app-agnostic and follow Natural Writing Style (`node scripts/lint-docs.mjs` enforces this).
- Never introduce Cursor-only tokens or paths into `plugin/` (`tests/editor-isolation.test.mjs` enforces this).
- Ensure `plugin/skills/` explicitly forbids silent `GET /me` personal-workspace auto-provision and guides projects to implement explicit Owner (create organization) vs Member (accept invitation) onboarding.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/mvp-migrate/SKILL.md`
- `plugin/skills/backend-data-standards/SKILL.md`

## Implementation Steps

1. Update `plugin/skills/backend-data-standards/SKILL.md` to codify the 2-path Owner/Member tenant standard: neutral signup, roles attached to `public.memberships` (`UNIQUE(organization_id, user_id)`) so one account can hold Owner and Member roles across different organizations, no silent auto-provision on `GET /me`, and explicit onboarding (`POST /organizations` or invitation acceptance).
2. Update `plugin/skills/mvp-bootstrap/SKILL.md` and `plugin/skills/mvp-migrate/SKILL.md`:
   - In Phase 1 / Wave 1 spec & migration guidance: require choosing and designing explicit Owner/Member onboarding (or invite-only seed for internal tools) so newly signed-up users never hit a dead-end screen.
   - In Human-Only Gate #1 (Staging): document Supabase built-in mailer limits (2 emails/hour, `429 over_email_send_rate_limit`), disabling `Confirm email` in staging for UAT, and using valid DNS email domains to avoid `email_address_invalid`.
   - In Pre-flight API/DB readiness before browser UAT: require running `<pm> run setup:check` and verifying `GET http://localhost:<port>/api/auth/session` through the local web origin.
   - In Human-Only Gate #2 (Production): require re-enabling `Confirm email` alongside Custom SMTP in Supabase Auth before production cutover.

## Acceptance Criteria

- [ ] All three skill files document the 2-path Owner/Member tenant model and forbid silent `GET /me` auto-provision.
- [ ] Gate #1, Gate #2, and pre-flight browser readiness include Supabase email/SMTP checks, `<pm> run setup:check`, and `/api/auth/session` proxy verification.
- [ ] `npm run lint:docs` and `npm run test:plugin` pass.

## Verification

```bash
npm run lint:docs && npm run test:plugin
```
