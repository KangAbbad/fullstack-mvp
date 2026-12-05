# Handoff Overview: Retrospective Systemic Hardening

- **Date**: 2026-12-05
- **Goal**: Menuntaskan seluruh temuan retrospektif sistemik 2026-12-04 dan 8 keputusan arsitektur/produk terkunci: menegakkan runtime PostgreSQL RLS nyata, merapikan alur BFF Auth + onboarding organisasi pertama + i18n dua bahasa, melengkapi paritas `setup:prod`/`setup:staging` tanpa mutasi `gh` global, membangun distribusi plugin terisolasi murni untuk Antigravity dan Cursor dari satu sumber kebenaran, menambahkan subcommand CLI `sync-infra`, serta memasang gate deterministik anti-regresi.

## Architecture & Shared Contracts

1. **Runtime PostgreSQL RLS (`withRlsContext`):**
   Every user-scoped and organization-scoped Drizzle query in `apps/api` runs inside a transaction that executes `SELECT set_config('request.jwt.claims', json_build_object('sub', userId, 'role', 'authenticated')::text, true)` and `SET LOCAL role = 'authenticated'`. Owner-level DB queries are strictly isolated to `auth.users` member provisioning and initial first-organization bootstrap on first authenticated `/me` lookup.
2. **Shared Auth, Onboarding, & Bilingual (`id`|`en`) Contracts (`@starter/shared`):**
   - `AppLocaleSchema = z.enum(['id', 'en'])` and shared message catalog `getMessages(locale)` used by both `apps/api` (`APP_LOCALE`, default `'id'`) and `apps/web` (`VITE_APP_LOCALE`, default `'id'`).
   - `PublicAuthSessionSchema` exported from `@starter/shared` (`authenticated`, `email`, `expiresAt`, `organizationId`, `requiresConfirmation?`, `oauthGoogleEnabled?`), paired with `AuthErrorCodeSchema` (`rate_limited`, `config`, `pkce_missing`, `oauth_failed`, `otp_expired`, `invalid_credentials`, `validation_failed`).
   - `CreateOrganizationInputSchema` (`{ name }`), automatic provisioning of a default personal workspace (`owner` membership) on first authenticated `/me` lookup when a newly signed-up user has zero memberships, and `POST /organizations`.
   - Baseline `organizations` table stripped of finance-only `currency` and `currency_scale` columns and constraints.
3. **Cookie & BFF Worker Safety Contract:**
   - Cookie names in `template/apps/web/src/server/auth/cookie-parse.ts` use `'starter_app_access'`, `'starter_app_refresh'`, `'starter_app_pkce'`, `'starter_app_org'`, and `'starter_app_session'` (legacy clear) so `bin/cli.mjs` rewrites `'starter_app'` to `<slug>` uniformly across all cookies.
   - `__Host-*` cookie deletion always passes `secure: true`.
   - `refresh-lock.ts` never awaits a `fetch()` Promise created by another `Request` context on Cloudflare `workerd`; it caches plain serialized token data briefly within the reuse window and calls `applyTokenCookies` on every request consuming refreshed tokens.
   - Google OAuth button on `/login` is hidden by default (`OAUTH_GOOGLE_ENABLED=true` opt-in) and passes `state: pkce.state` on authorize while verifying `state` on callback.
4. **Design, Code Standard, & Strict Multi-Editor Isolation Contract:**
   - `ui-ux-standards` (`minimum 14px` text size across all viewports) and `code-standard` (singular `*List` collection names such as `userList`, semantic `<button type="button">` instead of `<div onClick>`, no unnecessary `index.ts` barrels) act as the single source of truth.
   - `plugin/` is 100% pure Antigravity (`~/.gemini/config/plugins/fullstack-mvp-kit`); `plugin-cursor/` is 100% pure Cursor (`~/.cursor/plugins/local/fullstack-mvp-kit-cursor`). Automated tests forbid any cross-editor token, path, tool name, or hook-payload leakage between the two directories, and legacy sibling folders `fullstack-mvp-kit` and `fullstack-mvp-kit-cursor` are permanently deleted once diffs are salvaged into Git.
5. **Infra, Scoped GitHub Auth, & `sync-infra` Contract:**
   - Setup scripts never run `gh auth switch` (which mutates `~/.config/gh/hosts.yml` globally); they resolve repo owner from `origin` or selected login and pass `GH_TOKEN="$(gh auth token -h github.com -u <login>)"` per child process.
   - `setup:github` defaults the missing-`origin` prompt to `'1'` (`Create new GitHub repo`), defaults `requiredApprovals` to `0` (with a prompt for `>0` in team mode), and creates initial `main` and `staging` branches.
   - `fullstack-mvp sync-infra [target-dir] [--dry-run]` updates `scripts/setup-*.mjs`, `scripts/lint-*.mjs`, `.githooks/pre-commit`, and `.github/workflows/*.yml` (preserving target slug and `bun`/`pnpm`/`npm` package manager) without touching `apps/` or `packages/`.

## ADR Impact Assessment

- **New monorepo root ADR scheduled in Wave 1 (Task 01):** `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md` (with `docs/adr/README.md` and `docs/adr/0000-template.md`).
- **Template ADRs updated/created in Wave 1 (Task 01):**
  - Update `template/docs/adr/0001-auth-es256-jwks-and-rls.md` to specify runtime `withRlsContext` transaction scoping.
  - Update `template/docs/adr/0006-bff-httponly-auth-session.md` to specify `workerd`-safe refresh, `<slug>_*` cookie naming, opt-in Google OAuth, and PKCE `state`.
  - Add `template/docs/adr/0007-domain-neutral-schema-and-bilingual-i18n.md` (registered in `template/docs/adr/README.md`).

## Official Docs Verified

Verified on `2026-12-05`:

- Cloudflare Workers Isolate Model & Cross-Request I/O Restriction (`Cannot perform I/O on behalf of a different request`): https://developers.cloudflare.com/workers/runtime-apis/handlers/fetch/ and https://developers.cloudflare.com/workers/observability/errors/
- Cloudflare Wrangler Environments, Secrets, Hyperdrive, & Account API Tokens: https://developers.cloudflare.com/workers/wrangler/environments/ and https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/
- PostgreSQL `ALTER TYPE ... ADD VALUE` Transaction Commit Visibility & `SET LOCAL` / `set_config`: https://www.postgresql.org/docs/current/sql-altertype.html and https://www.postgresql.org/docs/current/functions-admin.html#FUNCTIONS-ADMIN-SET
- Supabase Row-Level Security (`auth.uid()`, `request.jwt.claims`, `authenticated` role), PKCE Redirect URLs, Rate Limits, & Publishable Keys: https://supabase.com/docs/guides/database/postgres/row-level-security , https://supabase.com/docs/guides/auth/redirect-urls , https://supabase.com/docs/guides/auth/rate-limits , and https://supabase.com/docs/guides/getting-started/api-keys
- IETF HTTP State Management (`__Host-` Cookie Prefix `Secure` Requirement): https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-rfc6265bis
- GitHub Repository Rulesets & Issue Auto-Close Behavior on Default Branch: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets and https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue
- Cursor Plugin Manifest (`.cursor-plugin/plugin.json`) & Hooks (`beforeShellExecution`, `sessionStart`): https://cursor.com/docs/context/hooks and https://cursor.com/docs/plugins

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-monorepo-and-template-adrs-docs.md](./01-monorepo-and-template-adrs-docs.md) - Root & template ADRs, architecture, env matrix, and troubleshooting docs
- [ ] [02-shared-contracts-domain-neutrality-and-i18n.md](./02-shared-contracts-domain-neutrality-and-i18n.md) - Shared auth schemas, org onboarding input, and bilingual `id`/`en` dictionary
- [ ] [03-precommit-hooks-and-lint-docs-portability.md](./03-precommit-hooks-and-lint-docs-portability.md) - Partial-staging-safe `.githooks/pre-commit`, `.prettierignore`, `.gitignore`, and portable `lint-docs.mjs`
- [ ] [04-monorepo-ci-release-sync-and-issue-close-workflows.md](./04-monorepo-ci-release-sync-and-issue-close-workflows.md) - PR-to-`main` guard, `sync-main-to-staging.yml`, and hardened `close-staging-issues.yml`
- [ ] [05-safety-guard-hook-hardening.md](./05-safety-guard-hook-hardening.md) - Quote-parser fix, `git push`/`gh pr`/`gh auth switch` guards in `plugin/hooks/safety-guard.mjs`

### Wave 2 (After Wave 1)

- [ ] [06-api-runtime-rls-baseline-schema-and-onboarding.md](./06-api-runtime-rls-baseline-schema-and-onboarding.md) - Runtime `withRlsContext`, domain-neutral baseline SQL, auto-org onboarding, avatar/cache fixes, and RLS CI tests (Depends on: `01`, `02`)
- [ ] [07-web-bff-worker-safety-cookies-and-oauth-gate.md](./07-web-bff-worker-safety-cookies-and-oauth-gate.md) - `workerd`-safe `refresh-lock.ts`, `starter_app_*` cookies, `__Host-` delete fix, PKCE `state`, opt-in Google OAuth, and `API_ORIGIN` override (Depends on: `01`, `02`)
- [ ] [08-web-auth-ux-rate-limit-and-i18n.md](./08-web-auth-ux-rate-limit-and-i18n.md) - `rateLimit`/`validation` error handling, `?error=` banners, opt-in Google button, bilingual auth routes, and E2E smoke (Depends on: `02`)
- [ ] [09-setup-scripts-prod-parity-and-scoped-gh-auth.md](./09-setup-scripts-prod-parity-and-scoped-gh-auth.md) - Complete `setup:prod` Hyperdrive/R2/`WEB_ORIGIN`, pre-deploy secret handling, per-process `GH_TOKEN`, responsive prompts, and `requiredApprovals=0` default (Depends on: `01`)
- [ ] [10-template-workflows-pm-neutrality-and-rls-ci.md](./10-template-workflows-pm-neutrality-and-rls-ci.md) - Template CI `lint:tw`/`lint:docs`/fresh-DB migrate/RLS test, PM-neutral deploy/preview workflows, and secret batching (Depends on: `03`, `04`)
- [ ] [11-antigravity-plugin-skills-and-rules-alignment.md](./11-antigravity-plugin-skills-and-rules-alignment.md) - Salvage BFF skill updates, harmonize 14 skills (`14px`, singular `*List`, semantic `<button>`), `ALTER TYPE` rule, `swarm` schema fix, and dead link cleanup (Depends on: `01`, `05`)

### Wave 3 (After Wave 2)

- [ ] [12-isolated-cursor-plugin-bundle-and-legacy-cleanup.md](./12-isolated-cursor-plugin-bundle-and-legacy-cleanup.md) - Build 100% isolated `plugin-cursor/`, sync `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`, lock version in `release-please-config.json`, and delete legacy folders (Depends on: `05`, `11`)
- [ ] [13-cli-sync-infra-multi-editor-and-pm-rewrites.md](./13-cli-sync-infra-multi-editor-and-pm-rewrites.md) - `bin/cli.mjs` `sync-infra`, `--target antigravity|cursor|all`, `--pm pnpm|npm` workflow parity, `starter_app` cookie rewrites, `--locale`, initial `main`+`staging`, and `README.md` (Depends on: `07`, `09`, `10`, `11`)
- [ ] [14-template-readme-and-web-neutral-copy-polish.md](./14-template-readme-and-web-neutral-copy-polish.md) - Template `README.md`, `.agents/` cleanup, `14px` & singular `*List` & semantic `<button>` alignment, and bilingual app-shell polish (Depends on: `06`, `07`, `08`)
- [ ] [16-swarm-preflight-interactive-questions.md](./16-swarm-preflight-interactive-questions.md) - Ubah konfirmasi Pre-Flight Quota & Wave Budget Gate di `plugin/skills/swarm/SKILL.md` menjadi interactive `ask_question` seperti `/grill-me` (Depends on: `11`)

### Wave 4 (After Wave 3)

- [ ] [15-editor-isolation-contract-parity-and-e2e-gates.md](./15-editor-isolation-contract-parity-and-e2e-gates.md) - `tests/editor-isolation.test.mjs`, `tests/sync-infra.test.mjs`, expanded `cli-smoke.test.mjs` & `plugin-integrity.test.mjs`, and full quality gate run (Depends on: `06`, `07`, `08`, `09`, `10`, `11`, `12`, `13`, `14`, `16`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Every task in Waves 1, 2, 3, and 4 owns a strictly disjoint set of files or directories (including Wave 3 Task 16 owning `plugin/skills/swarm/SKILL.md`, while Task 12 owns `plugin-cursor/**`, Task 13 owns `bin/cli.mjs` + `README.md`, and Task 14 owns `template/...`). Shared contract files (`template/packages/shared/**`) are locked in Wave 1 Task 02 before API (Task 06) and Web (Tasks 07, 08, 14) run in Waves 2-3.
- **Semantic & Shared-Contract Impact:** `0000_baseline.sql` and `apps/api/src/db/schema.ts` stay together in Task 06 so removing `currency` and `currency_scale` never breaks intermediate typechecks. Cookie rename (`starter_app_access|refresh|pkce`) stays paired with `LEGACY_SESSION_COOKIE_NAME = 'starter_app_session'` in Task 07 until `bin/cli.mjs` (Task 13) and `cli-smoke.test.mjs` (Task 15) verify all four cookie names.
- **Validator & Intermediate-CI Safety:** Task 03 extends `scripts/lint-docs.mjs` to enforce `Cross-Task Conflict & Semantic Audit` only on handoffs dated `>= 20261205` while keeping `>= 20261203` for the first two sections, so historical handoffs (`20261202`, `20261203`) stay green. `plugin/` and `plugin-cursor/` stay separated in Tasks 11 and 12 before Task 15 runs cross-editor isolation tests.
- **Downstream Coverage:** Wave 4 Task 15 verifies every new module and contract (`plugin/` vs `plugin-cursor/` zero leakage, 4-way manifest lock, `sync-infra` behavior, `pnpm`/`npm` generated workflows, `id`/`en` locale wiring, `main`+`staging` scaffold branches, and zero `VITE_SUPABASE_*` leaks).
