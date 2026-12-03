# fullstack-mvp-kit

Antigravity Plugin bundling the engineering rules, workflow skills, tactile UI system, and deterministic `PreToolUse` safety hooks for [fullstack-mvp](https://github.com/KangAbbad/fullstack-mvp) and fullstack web MVPs. This plugin lives in [`plugin/`](https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin) inside the `fullstack-mvp` monorepo.

## Install

```bash
agy plugin install https://github.com/KangAbbad/fullstack-mvp/tree/main/plugin
```

Or from a local clone of [`fullstack-mvp`](https://github.com/KangAbbad/fullstack-mvp):

```bash
# Install from ./plugin
agy plugin install ./plugin

# Or symlink ./plugin for live local development
mkdir -p ~/.gemini/config/plugins
ln -sfn "$(pwd)/plugin" ~/.gemini/config/plugins/fullstack-mvp-kit
```

**Required companion plugin:** [`antislop`](https://github.com/miqdadbadjuber/anti-slop) is a required companion plugin installed automatically alongside `fullstack-mvp-kit` by the `fullstack-mvp` CLI (or manually via `agy plugin install https://github.com/miqdadbadjuber/anti-slop`) so skill names stay cleanly separated.

## What Is Included

### Always-On Rules (`rules/AGENTS.md`)
- Engineering workflow & delivery discipline (discuss-before-edit, staging/PR governance, Conventional Commits, `release-please` SemVer, mandatory quality gate)
- Natural writing style & product-facing copy hygiene
- Reactive, non-blocking delegation for subagents and swarms

### Deterministic Safety Hooks (`hooks.json` + `hooks/safety-guard.mjs`)
Blocks forbidden shell commands deterministically before `run_command` executes:
- Bulk `git add -A`, `git add --all`, and bare `git add .` (allows explicit paths and `git add -u`)
- `git commit --no-verify` / `-n`
- Direct `git push` to `main` when a `staging` branch exists
- Unprofiled mutating `wrangler` commands (allows `--profile <name>` and `--dry-run`)

### Bundled Skills (`skills/`)
- **Workflow & Orchestration:** `mvp-bootstrap`, `mvp-migrate`, `session-handoff`, `strategy-handoff-breakdown`, `swarm`
- **Design & Code Craft:** `tactile-design` (MIT, `kosta4a/tactile-design`), `code-standard`
- **Contextual Domain Standards (on-demand):** `backend-data-standards`, `rest-api-design`, `sql-migrations`, `ui-ux-standards`
- **Docs & API Testing:** `api-test-collection`, `backend-feature-docs`, `frontend-feature-docs`
