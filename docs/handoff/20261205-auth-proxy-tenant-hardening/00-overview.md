# Handoff Overview: Auth Proxy, Antigravity-Only Plugin, and Tenant Onboarding Hardening

- **Date**: 2026-12-05
- **Goal**: Remove the deprecated `plugin-cursor/` distribution and silent `GET /me` personal-workspace auto-provision, fix the local Miniflare Service Binding `503` proxy fallback and auth error classification/copy in `template/`, and harden `plugin/` skills with explicit 2-path Owner/Member tenant onboarding and Supabase staging/production auth checklists.

## Architecture & Shared Contracts

- **Single-editor plugin distribution (`plugin/` only):** `plugin-cursor/`, `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`, and `--target cursor|all` CLI paths are deprecated and removed. `bin/cli.mjs`, `release-please-config.json`, and `tests/` target `plugin/` (Antigravity) exclusively.
- **Local Service Binding `503` fallback:** When `apps/web` runs under `@cloudflare/vite-plugin` and `apps/api` runs separately under `wrangler dev`, the local Miniflare stub for `env.API` returns `503 text/plain` (`Worker "..." not found.`). `fetchApiUpstream()` in `template/apps/web/src/lib/api.ts` falls back to `API_ORIGIN` / `http://localhost:3761` only for that stub response; genuine JSON `503` responses from `apps/api` pass through unchanged.
- **Tightened `503` classification & neutral auth copy:** `authErrorKind()` and `requestPasswordReset()` in `template/apps/web/src/lib/auth-client.ts` classify HTTP `503` as `'config'` only when the JSON payload includes `code: 'config'` or a configuration message, falling back to `'network'` otherwise. `template/apps/web/src/lib/login.ts`, `signup.tsx`, and `forgot-password.tsx` use neutral authentication copy for `config` and signup/reset fallback errors.
- **Explicit 2-path Owner/Member tenant model:** Roles (`owner`, `admin`, `viewer`) live on `public.memberships` (`UNIQUE(organization_id, user_id)`), never on the global user account, so one account can be `owner` in one organization and `member` in another. Silent auto-provision (`ensureDefaultOrganization` / `ensureOnboardedPrincipal`) on `GET /me` is deprecated and removed from `template/` so users intending to join an existing organization as a member do not receive an unwanted empty personal workspace.

## ADR Impact Assessment

- `docs/adr/0002-antigravity-only-plugin-distribution.md` scheduled in Wave 1 Task 01 (supersedes the multi-editor `plugin-cursor/` requirement in `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md`; updates `docs/adr/README.md`).
- `template/docs/adr/0009-explicit-owner-member-tenant-onboarding.md` scheduled in Wave 1 Task 03 (replaces silent personal-workspace auto-provision on `GET /me` with explicit 2-path Owner/Member tenant onboarding; updates `template/docs/adr/README.md`).

## Official Docs Verified

- `https://supabase.com/docs/guides/auth/rate-limits` (verified `2026-12-05`): Built-in Supabase mailer is capped at 2 emails/hour (`429 over_email_send_rate_limit`) and restricted to team members.
- `https://supabase.com/docs/guides/auth/auth-smtp` (verified `2026-12-05`): Custom SMTP lifts built-in hourly limits and is required for production email confirmation.
- `https://developers.cloudflare.com/workers/vite-plugin/` (verified `2026-12-05`): `@cloudflare/vite-plugin` runs single-worker local Miniflare; sibling Worker Service Bindings fail locally with `503 text/plain` (`Worker "..." not found.`) when the API Worker runs in a separate `wrangler dev` process.

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-remove-cursor-plugin-and-cli-cleanup.md](./01-remove-cursor-plugin-and-cli-cleanup.md) - Remove `plugin-cursor/`, local Cursor plugin install, CLI `--target cursor|all` paths, and record ADR 0002
- [ ] [02-template-auth-proxy-and-copy-fix.md](./02-template-auth-proxy-and-copy-fix.md) - Fix local Service Binding `503` fallback, `503` classification, and signup/forgot error copy in `template/`
- [ ] [03-deprecate-silent-auto-provision-in-template.md](./03-deprecate-silent-auto-provision-in-template.md) - Remove `ensureOnboardedPrincipal` / `ensureDefaultOrganization` auto-provision, update API tests/docs, and record template ADR 0009
- [ ] [04-harden-plugin-skills-auth-and-tenant-standards.md](./04-harden-plugin-skills-auth-and-tenant-standards.md) - Harden `plugin/` skills for 2-path Owner/Member onboarding, Supabase staging/prod auth checklists, and pre-flight proxy checks

### Wave 2 (After Wave 1)

- [ ] [05-update-cli-isolation-tests-and-full-gate.md](./05-update-cli-isolation-tests-and-full-gate.md) - Align CLI and isolation tests to 3-way SemVer parity and run the full quality gate (Depends on: `01`, `02`, `03`, `04`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Zero overlapping `Owned Files` across Tasks 01, 02, 03, and 04 in Wave 1 and Task 05 in Wave 2, with zero circular dependencies.
- **Semantic & Shared-Contract Impact:** Removing `plugin-cursor/` in Task 01 affects `tests/editor-isolation.test.mjs` and `tests/cli-smoke.test.mjs`, which are sequenced into Wave 2 Task 05. Removing `ensureDefaultOrganization` and `defaultWorkspaceName` in Task 03 updates `template/packages/shared/src/i18n.ts`, repository interfaces, routes, docs, and API tests atomically inside Task 03.
- **Validator & Intermediate-CI Safety:** `npm run test:cli` runs after Task 05 aligns test expectations with Task 01. `npm run lint:docs` stays green across every wave with zero domain-specific terms.
- **Downstream Coverage:** Task 05 runs the full repository quality gate (`lint:docs`, `test:docs`, `test:cli`, `test:plugin`, `test:template`).
