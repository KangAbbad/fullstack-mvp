# Task 01: Monorepo & Template ADRs, Architecture, Env Matrix, & Troubleshooting Docs

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create the monorepo root ADR system documenting isolated multi-editor plugin distribution and `sync-infra`, update existing template ADRs (`0001`, `0006`) and docs (`ARCHITECTURE.md`, `ENVIRONMENT_SETUP.md`, `TROUBLESHOOTING.md`) to match the locked 2026-12-05 decisions, and add template ADR `0007` for domain-neutral baseline schema and bilingual (`id`/`en`) localization.

## Context & Constraints

- Decision #1 locks real runtime PostgreSQL RLS (`withRlsContext` transaction setting `request.jwt.claims` and `SET LOCAL role = 'authenticated'`).
- Decision #2 & #3 lock auto-created/onboarded first organization for `/signup` and opt-in Google OAuth (`OAUTH_GOOGLE_ENABLED`).
- Decision #5 locks removing `currency` / `currency_scale` from baseline `organizations` and adding bilingual `id`/`en` support.
- Decision #7 & #8 lock `fullstack-mvp sync-infra` and strict 100% isolation between `plugin/` (Antigravity) and `plugin-cursor/` (Cursor).
- Downstream `babehwash-laundry-beta` feedback highlighted missing clarity on `.dev.vars` (Worker runtime secrets) vs `.env.local` (CLI/seed/E2E).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `docs/adr/README.md`
- `docs/adr/0000-template.md`
- `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md`
- `template/docs/adr/README.md`
- `template/docs/adr/0001-auth-es256-jwks-and-rls.md`
- `template/docs/adr/0006-bff-httponly-auth-session.md`
- `template/docs/adr/0007-domain-neutral-schema-and-bilingual-i18n.md`
- `template/docs/ARCHITECTURE.md`
- `template/docs/ENVIRONMENT_SETUP.md`
- `template/docs/TROUBLESHOOTING.md`

## Implementation Steps

1. Create `docs/adr/0000-template.md`, `docs/adr/README.md`, and `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md` capturing the single canonical source in `fullstack-mvp`, isolated `plugin/` vs `plugin-cursor/` bundles, zero cross-editor leakage gates, and `sync-infra`.
2. Update `template/docs/adr/0001-auth-es256-jwks-and-rls.md` to explicitly document `withRlsContext` (`SET LOCAL role = 'authenticated'` + `request.jwt.claims`) and the narrow privileged boundary for `auth.users` provisioning and initial first-org creation.
3. Update `template/docs/adr/0006-bff-httponly-auth-session.md` to document `workerd`-safe single-flight refresh (no cross-request `fetch()` Promise sharing), `<slug>_*` cookie naming, `__Host-` secure deletion, PKCE `state` verification, and opt-in `OAUTH_GOOGLE_ENABLED`.
4. Add `template/docs/adr/0007-domain-neutral-schema-and-bilingual-i18n.md` and register it in `template/docs/adr/README.md`.
5. Update `template/docs/ARCHITECTURE.md`, `template/docs/ENVIRONMENT_SETUP.md`, and `template/docs/TROUBLESHOOTING.md` with:
   - Clear `.dev.vars` (Worker runtime + third-party API secrets) vs `.env.local` (CLI/seed/E2E) placement matrix.
   - `APP_LOCALE` / `VITE_APP_LOCALE` and `OAUTH_GOOGLE_ENABLED` variables.
   - Accurate `withRlsContext` transaction behavior and Supabase email rate-limit (`429`) + PKCE callback troubleshooting.

## Acceptance Criteria

- [ ] Both `docs/adr/README.md` and `template/docs/adr/README.md` index every ADR file in their directory.
- [ ] All ADRs and template docs contain zero em dashes, zero AI-slop phrasing, and zero references to `VITE_SUPABASE_*`.
- [ ] `.dev.vars` vs `.env.local` placement matrix is unambiguous for third-party secrets and BFF keys.

## Verification

```bash
node scripts/lint-docs.mjs
./template/node_modules/.bin/prettier --check docs/adr template/docs
```
