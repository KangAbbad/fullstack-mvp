# Handoff Overview: Vibe Coder Readiness (90% Non-Programmer)

- **Date**: 2026-12-07
- **Goal**: Reduce setup, onboarding, and post-signup friction in `fullstack-mvp` so 90% non-programmer vibe coders can go from zero to a working local and staging app without dead-end screens, manual JSON edits, or multi-script confusion, while keeping all existing security and ADR invariants intact.

## Architecture & Shared Contracts

- **Explicit Multi-Tenant Onboarding (ADR 0009):** Preserve `GET /me` returning `memberships: []` without auto-provisioning. Implement the required frontend 2-path onboarding UI (`POST /organizations` for Owners, clear waiting-for-invite guidance + reload for Members) using shared `@starter/shared/contracts` (`CreateOrganizationInputSchema`, `MembershipDTOSchema`) and `@starter/shared/i18n`.
- **API-Owned Auth BFF & RLS (ADR 0001 & ADR 0008):** Browser calls same-origin `/api/organizations` via `http.ts`; never expose Supabase keys or `VITE_SUPABASE_*` in `apps/web`.
- **CLI Backward Compatibility:** Preserve `--yes`, `-y`, `--no-global-mcp`, and `STARTER_NON_INTERACTIVE=1` behavior in `bin/cli.mjs` while adding `doctor`, `sync-mcp`, and friendlier interactive prompts.
- **Downstream Sync Alignment:** `scripts/setup-start.mjs` added under `template/scripts/` matches the `scripts/setup-*.mjs` pattern synced by `sync-infra` in `bin/cli.mjs`.

## ADR Impact Assessment

Inspected `docs/adr/` (highest: `0002-antigravity-only-plugin-distribution.md`) and `template/docs/adr/` (highest: `0010-cicd-supply-chain-environments-and-rollback.md`).

No ADR required: Tasks 01 and 04 implement the frontend explicit onboarding requirement already specified in `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md`. Adding CLI `doctor` / `sync-mcp`, `setup:start`, Transaction Pooler `:6543` rejection, and non-programmer coaching/docs does not alter core security, schema, or runtime boundaries.

## Official Docs Verified

- Supabase Connecting to Postgres (Session Pooler `:5432` vs Transaction Pooler `:6543`): `https://supabase.com/docs/guides/database/connecting-to-postgres` (verified 2026-12-07)
- Supabase Auth Redirect URLs: `https://supabase.com/docs/guides/auth/redirect-urls` (verified 2026-12-07)
- Cloudflare Hyperdrive Get Started: `https://developers.cloudflare.com/hyperdrive/get-started/` (verified 2026-12-07)

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-org-onboarding-i18n-and-service.md](./01-org-onboarding-i18n-and-service.md) - Add bilingual (`id`/`en`) onboarding copy in `@starter/shared/i18n` and client `POST /organizations` service + state refresh helper
- [ ] [02-cli-doctor-prompts-and-sync-mcp.md](./02-cli-doctor-prompts-and-sync-mcp.md) - Add `doctor` pre-flight check, beginner-friendly prompts, and `sync-mcp` subcommand to `bin/cli.mjs`
- [ ] [03-setup-infra-pooler-guard-and-checklist.md](./03-setup-infra-pooler-guard-and-checklist.md) - Reject Supabase Transaction Pooler (`:6543`) URIs in `setup-infra.mjs` and print post-setup Supabase Auth checklist

### Wave 2 (After Wave 1)

- [ ] [04-org-onboarding-ui-and-e2e.md](./04-org-onboarding-ui-and-e2e.md) - Upgrade `NoOrganizationAccess` into 2-path Owner/Member onboarding UI with tests and Playwright E2E coverage (Depends on: `01`)
- [ ] [05-unified-setup-start-wizard.md](./05-unified-setup-start-wizard.md) - Create idempotent `setup:start` wizard orchestrating `setup:cloudflare` -> `setup:staging` -> `setup:github` -> `setup:check` and verify `sync-infra` coverage (Depends on: `02`, `03`)
- [ ] [06-quickstart-docs-and-plugin-coaching.md](./06-quickstart-docs-and-plugin-coaching.md) - Add jargon-free `template/docs/QUICKSTART.md`, update `ENVIRONMENT_SETUP.md` / `template/README.md`, and refine `mvp-bootstrap` / `swarm` skills for non-programmers (Depends on: `02`, `03`)

### Wave 3 (After Wave 2)

- [ ] [07-e2e-scaffold-and-regression-audit.md](./07-e2e-scaffold-and-regression-audit.md) - Update golden scaffold and cross-layer contract tests and run full regression suite across CLI, template, plugin, and docs (Depends on: `04`, `05`, `06`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Zero overlapping `Owned Files` within any wave:
  - Wave 1 touches `template/packages/shared/src/i18n*` + `template/apps/web/src/services/organizations/*` + `template/apps/web/src/lib/organizations*` (Task 01), `bin/cli.mjs` + `tests/cli-smoke.test.mjs` + `README.md` (Task 02), and `template/scripts/setup-infra.mjs` + `tests/setup-infra.test.mjs` (Task 03).
  - Wave 2 touches `template/apps/web/src/components/**` + `template/e2e/auth-smoke.spec.ts` (Task 04), `template/scripts/setup-start.mjs` + `template/package.json` + `tests/setup-start.test.mjs` + `tests/sync-infra.test.mjs` (Task 05), and `template/docs/**` + `template/README.md` + `plugin/skills/**` (Task 06).
  - Wave 3 touches `tests/e2e/golden-scaffold-e2e.test.mjs` + `tests/cross-layer-contract.test.mjs` (Task 07).
- **Semantic & Shared-Contract Impact:** Task 01 exports i18n keys and `createOrganization` service consumed by Task 04 in Wave 2. Task 02 updates `bin/cli.mjs` (`doctor`, `sync-mcp`, `sync-infra` compatibility) and Task 03 exports/hardens `setup-infra.mjs` before Task 05 wraps them in `setup-start.mjs` and Task 06 documents them.
- **Validator & Intermediate-CI Safety:** Existing `edit-guard.mjs` rules (no `zod` bare import, no `<div onClick>`, no `text-xs`, no `VITE_SUPABASE_*`) and `lint-docs.mjs` phrasing rules are respected across every task. Each wave leaves `test:cli`, `test:plugin`, `test:template`, and `lint:docs` green.
- **Downstream Coverage:** Task 07 explicitly covers `QUICKSTART.md`, `setup-start.mjs`, `doctor`, and `sync-mcp` in `golden-scaffold-e2e.test.mjs` and `cross-layer-contract.test.mjs`, and runs the complete quality gate.
