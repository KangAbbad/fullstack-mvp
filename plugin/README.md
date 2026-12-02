# fullstack-mvp-kit

Antigravity Plugin bundling the engineering rules, workflow skills, tactile UI system, and deterministic `PreToolUse` safety hooks for [fullstack-mvp-starter](https://github.com/KangAbbad/fullstack-mvp-starter) and fullstack web MVPs.

## Install

```bash
agy plugin install https://github.com/KangAbbad/fullstack-mvp-kit
```

*(Recommended companion plugin: [`antislop`](https://github.com/antislop-ai/antislop) installed separately so skill names stay cleanly separated.)*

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
- **Workflow & Orchestration:** `mvp-bootstrap`, `mvp-migrate`, `strategy-handoff-breakdown`, `swarm`
- **Design & Code Craft:** `tactile-design` (MIT, `kosta4a/tactile-design`), `code-standard`
- **Contextual Domain Standards (on-demand):** `backend-data-standards`, `rest-api-design`, `sql-migrations`, `ui-ux-standards`
- **Docs & API Testing:** `api-test-collection`, `backend-feature-docs`, `frontend-feature-docs`
