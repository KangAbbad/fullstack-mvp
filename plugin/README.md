# fullstack-mvp-kit

Antigravity Plugin bundling the engineering rules, workflow skills, tactile UI system, and deterministic `PreToolUse` safety hooks for [fullstack-mvp](https://github.com/KangAbbad/fullstack-mvp) and fullstack web MVPs. This plugin lives in [`plugin/`](https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin) inside the `fullstack-mvp` monorepo and targets Antigravity exclusively (`~/.gemini/config/plugins/fullstack-mvp-kit`).

## Install

```bash
agy plugin install https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin
```

Or install via the `fullstack-mvp` CLI or from a local clone of [`fullstack-mvp`](https://github.com/KangAbbad/fullstack-mvp):

```bash
# Install Antigravity plugin via the CLI
bunx github:KangAbbad/fullstack-mvp install-plugin

# Or install directly from ./plugin
agy plugin install ./plugin

# Or symlink ./plugin for live local development
mkdir -p ~/.gemini/config/plugins
ln -sfn "$(pwd)/plugin" ~/.gemini/config/plugins/fullstack-mvp-kit
```

**Required companion plugin:** [`antislop`](https://github.com/miqdadbadjuber/anti-slop) is a required companion plugin installed automatically alongside `fullstack-mvp-kit` by the `fullstack-mvp` CLI (or manually via `agy plugin install https://github.com/miqdadbadjuber/anti-slop`) so skill names stay cleanly separated.

## Updating

Because this plugin is distributed through GitHub rather than the Antigravity Marketplace, `agy plugin install` copies a static snapshot. Update to the latest release on `main` using the CLI:

```bash
# Check installed vs latest GitHub version
bunx github:KangAbbad/fullstack-mvp update-plugin --check

# Update fullstack-mvp-kit from GitHub main
bunx github:KangAbbad/fullstack-mvp update-plugin

# Update both fullstack-mvp-kit and companion antislop
bunx github:KangAbbad/fullstack-mvp update-plugin --all
```

Or run `agy` directly if you prefer not to use the CLI wrapper:

```bash
agy plugin uninstall fullstack-mvp-kit && agy plugin install https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin
```

To pin a specific release tag instead of tracking `main`:

```bash
bunx github:KangAbbad/fullstack-mvp update-plugin --ref v0.1.10-beta.2
# or:
agy plugin install https://github.com/KangAbbad/fullstack-mvp/tree/v0.1.10-beta.2/plugin
```

A passive `SessionStart` hook (`hooks/check-update.mjs`) checks GitHub once every 24 hours (skipping local symlink installs and CI) and notifies you when a newer version is available. Set `FULLSTACK_MVP_NO_UPDATE_CHECK=1` to disable the check.

## What Is Included

### Always-On Rules (`rules/AGENTS.md`)

- Engineering workflow & delivery discipline (discuss-before-edit, staging/PR governance, Conventional Commits, `release-please` SemVer, mandatory quality gate)
- Natural writing style & product-facing copy hygiene
- Reactive, non-blocking delegation for subagents and swarms

### Hooks (`hooks.json`)

- **Safety guard (`PreToolUse`, `hooks/safety-guard.mjs`):** Blocks forbidden shell commands deterministically before `run_command` executes (with quote-aware segment scanning and `git -C` support):
  - Bulk `git add -A`, `git add --all`, and bare `git add .` (allows explicit paths and `git add -u`)
  - `git commit --no-verify` / `-n`
  - Direct `git push` to `main` (or implicit `git push` / `HEAD` push while checked out on `main`) when a `staging` branch exists
  - `gh pr create` targeting `main` from branches other than `staging` or `release-please--*`
  - `gh pr merge ... --delete-branch` on `staging` (targeting `main` or merging `staging` into `main`)
  - `gh auth switch` (use per-process `GH_TOKEN` instead)
  - Unprofiled mutating `wrangler` commands (allows `--profile <name>` and `--dry-run`)
  - Grouped PR issue-closing syntax (`Closes #1, #2` instead of separate `Closes #N` keywords) and shell `sleep` polling loops (`while ... sleep`)
- **Edit guard (`PreToolUse` on `edit_file|write_file`, `hooks/edit-guard.mjs`):** Blocks unsafe file edits (`VITE_`-prefixed Supabase keys in `apps/web/` or env files, `service_role` in `apps/api/src/` or `apps/web/src/`, `<div onClick>` / `<span onClick>` in `apps/web/src/*.tsx`, `ALTER TYPE ... ADD VALUE` + `CREATE TABLE|POLICY` without `COMMIT;` in `apps/api/drizzle/*.sql`, Product-Facing Copy slop, bare `zod` imports, `antd` imports, `suppressHydrationWarning`, barrel `repositories/index.ts`, and sub-14px `text-xs` classes) and triggers `force_ask` confirmation on High Expected Pain paths (`apps/api/drizzle/*.sql`, `db/schema.ts`, `db/rls.ts`, `middleware/auth.ts`, `wrangler.jsonc`).
- **Swarm guard (`PreToolUse` on `swarm_wait|swarm`, `hooks/swarm-guard.mjs`):** Blocks `swarm_wait` polling, blocks spawning/switching to exhausted pools (`weekly === 0` or `disabled: true` from `check-swarm-quota.mjs`), and triggers `force_ask` before spawning Tier 3 flagship models.
- **Stop guard (`Stop`, `hooks/stop-guard.mjs`):** Checks modified files before ending a turn (at most once via `continuationActive`) to enforce a 3-5 step User Acceptance Checklist after `apps/web/src/` UI edits and automatic ADR impact evaluation after core architecture edits.
- **Update notifier (`SessionStart`, `hooks/check-update.mjs`):** Checks `plugin.json` on `main` at most once every 24 hours (1.5s timeout, silent offline failure) and prints a one-time reminder when a newer version is published.

### Scripts (`scripts/`)

- **Swarm quota pre-flight (`scripts/check-swarm-quota.mjs`):** Queries `agy usage --json` to compute live Weekly and 5-Hour remaining quota, detect exhausted pools (`weekly === 0` or `disabled: true`), and output budget zones and concurrency caps for `/swarm` Pre-Flight and Inter-Wave gates.

### Bundled Skills (`skills/`)

- **Workflow & Orchestration:** `mvp-bootstrap`, `mvp-migrate`, `session-handoff`, `strategy-handoff-breakdown`, `swarm`
- **Design & Code Craft:** `tactile-design` (MIT, `kosta4a/tactile-design`), `code-standard`
- **Contextual Domain Standards (on-demand):** `backend-data-standards`, `rest-api-design`, `sql-migrations`, `ui-ux-standards`
- **Docs & API Testing:** `api-test-collection`, `backend-feature-docs`, `frontend-feature-docs`

### Skill Compliance Evals (`eval:skills`)

Measure real model compliance against `rules/AGENTS.md` and `skills/*/SKILL.md` using deterministic code-based graders:

- `bun run eval:skills --list` — List all evaluation scenarios without spending tokens.
- `bun run eval:skills` — Run all 8 live scenarios via `agy --print` (`gemini-4-hydrogen-low` by default) and write detailed diagnostics to `.eval-results/latest.json`.
- `bun run eval:skills --case <id> --model <model-id>` — Run a targeted scenario or compare another model.
- `bun run test:plugin` — Run offline 0-token grader unit tests in `plugin/tests/eval-skills.test.mjs` against compliant and non-compliant fixtures.
