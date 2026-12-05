# fullstack-mvp-kit-cursor

Cursor plugin bundling always-on `.mdc` rules, workflow and domain skills, tactile UI design, and deterministic `beforeShellExecution` safety hooks for [fullstack-mvp](https://github.com/KangAbbad/fullstack-mvp). This package lives in [`plugin-cursor/`](https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin-cursor) and installs into Cursor at `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`.

## Install & Update

Install or update via the `fullstack-mvp` CLI:

```bash
# Install into ~/.cursor/plugins/local/fullstack-mvp-kit-cursor
bunx github:KangAbbad/fullstack-mvp install-plugin --target cursor

# Check installed vs latest GitHub version
bunx github:KangAbbad/fullstack-mvp update-plugin --check --target cursor

# Update from GitHub main
bunx github:KangAbbad/fullstack-mvp update-plugin --target cursor
```

Or link a local clone for development:

```bash
mkdir -p ~/.cursor/plugins/local
ln -sfn "$(pwd)/plugin-cursor" ~/.cursor/plugins/local/fullstack-mvp-kit-cursor
```

Then enable or reload the plugin in Cursor Settings.

For project-level installation inside a consuming repository:

- Rules → `.cursor/rules/`
- Hooks → `.cursor/hooks.json` + `.cursor/hooks/`
- MCP example → `.cursor/mcp.json` (or user MCP config)
- Skills → `.cursor/skills/`

## MCP

`mcp.example.json` provides the Cloudflare and Supabase MCP server template in Cursor's `{ "mcpServers": { "<name>": { "url": "..." } } }` format. Copy it into your project `.cursor/mcp.json` (replacing `starter-app` and `YOUR_*_PROJECT_REF` placeholders) and authenticate through Cursor Settings → MCP.

## What Is Included

### Always-On Rules (`rules/*.mdc`)

- `engineering-workflow.mdc` — strategy-first approval, GitHub Issue tracking (`Refs #N` / `Closes #N` + `gh issue close`), official docs verification, ADRs, Principle-First SOP authoring, and live staging verification
- `git-branch-release.mdc` — `staging` → `main` governance, mandatory post-merge-to-staging checklist, commit hygiene, and `release-please` SemVer
- `quality-gates.mdc` — formatting, lint (`lint`, `lint:tw`, `lint:docs`), typecheck, test, build, and `node scripts/lint-docs.mjs`
- `writing-product-copy.mdc` — natural prose style and product-facing UI copy hygiene
- `delegation.mdc` — Cursor `Task` subagent delegation (`generalPurpose`, `explore`, `shell`) with disjoint file ownership and `AwaitShell`
- `project-context.mdc` — per-project template overlay for package manager, `shadcn/ui` preset, MCP bindings, and workflow transitions

### Hooks (`hooks/hooks.json`)

- **Safety guard (`beforeShellExecution`, `hooks/safety-guard.mjs`, `failClosed: true`):** Quote-aware segment scanner with `git -C` support that emits Cursor `{ permission: 'allow' | 'deny' | 'ask', user_message, agent_message }`:
  - Denies bulk `git add -A`, `git add --all`, and bare `git add .` (allows explicit paths and `git add -u`)
  - Denies `git commit --no-verify` / `-n`
  - Denies deleting `main` or `staging` locally or remotely (`git branch -d/-D`, `git push --delete`, refspec `:main`, or `gh api DELETE`)
  - Denies direct `git push` to `main` (explicit or implicit `HEAD` while on `main`) when `staging` exists (returns `ask` when no `staging` branch exists)
  - Denies `gh pr create --base main` from any branch other than `staging` or `release-please--*` (returns `ask` if head branch is unknown)
  - Denies `gh pr merge --delete-branch` / `-d` when merging `staging` → `main`
  - Denies `gh auth switch` (recommends per-process `GH_TOKEN="$(gh auth token -h github.com -u <owner>)" gh ...`)
  - Denies unprofiled mutating `wrangler` commands (allows `--profile <name>` and `--dry-run`)
- **Update notifier (`sessionStart`, `hooks/check-update.mjs`):** Fail-open check against `KangAbbad/fullstack-mvp` `main` `plugin-cursor/.cursor-plugin/plugin.json` once every 24 hours (skipping local symlink installs and CI). Emits Cursor `{ additional_context }` when a newer SemVer release exists, or `{}` otherwise. Set `FULLSTACK_MVP_NO_UPDATE_CHECK=1` to disable.

### Local Hook Checks

```bash
printf '%s' '{"command":"git add -A","cwd":"."}' | node hooks/safety-guard.mjs
# {"permission":"deny",...}

printf '%s' '{"command":"git add README.md","cwd":"."}' | node hooks/safety-guard.mjs
# {"permission":"allow"}

printf '%s' '{}' | node hooks/check-update.mjs
# {}
```

### Bundled Skills (`skills/`)

- `api-test-collection` — Bruno scoped flow tests and Hoppscotch collections
- `backend-data-standards` — tenant RLS, audit logs, JWKS + web BFF `HttpOnly` `/api/auth/*` sessions, server-only Supabase publishable keys, R2 uploads, and server-side pagination
- `backend-feature-docs` — backend implementation documentation template
- `code-standard` — TypeScript, Zod (`zod/v4-mini`), singular `*List` naming, semantic `<button type="button">`, modular Drizzle repositories, and UI/API conventions
- `frontend-feature-docs` — frontend implementation documentation template
- `mvp-bootstrap` — end-to-end MVP discovery, shell/device ergonomics, `DESIGN.md`, infrastructure setup, and delivery workflow
- `mvp-migrate` — non-destructive migration of existing repositories to the `fullstack-mvp` architecture
- `rest-api-design` — resource-first REST contracts, `Route -> Service -> Repository` layering, and slug/code identifier priority
- `session-handoff` — exhaustive turn-pair extraction, interactive checklist confirmation, and copy-ready handoff prompt builder
- `sql-migrations` — idempotent DDL, PostgreSQL `ALTER TYPE ... ADD VALUE` transaction safety, partial indexes, and multi-tenant RLS
- `strategy-handoff-breakdown` — puzzle-level wave task files under `docs/handoff/`, ADR & Cross-Task Conflict Audit, and GitHub Issues setup
- `swarm` — parallel Cursor `Task` orchestration (`generalPurpose`, `explore`, `shell`) with Pre-Flight Wave Gate, disjoint file ownership, and inter-wave delivery SOP
- `tactile-design` — layered tactile UI system, `14px` body floor, semantic controls, and mobile sheet patterns
- `ui-ux-standards` — UI/UX craft, singular `*List` code conventions, zero-CLS skeletons, overlays, and live browser verification
