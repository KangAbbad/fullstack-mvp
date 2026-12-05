# Task 11: Align Antigravity Plugin (`plugin/rules/AGENTS.md` & 14 `plugin/skills/`)

- **Wave**: 2
- **Depends On**: Task 01, Task 05
- **Status**: Todo

## Objective

Salvage the BFF Auth skill updates from `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`, harmonize all contradictions across the 14 Antigravity skills (`14px` floor, singular `*List`, semantic `<button>`, no Ant Design rules, updated `swarm` schema), add `ALTER TYPE ... ADD VALUE` migration guidance, fix dead links, and keep `plugin/` 100% pure Antigravity with zero Cursor leakage.

## Context & Constraints

- Decision #6 locks `ui-ux-standards` (`minimum 14px` text size across all screens) and `code-standard` (singular `*List` identifiers such as `userList`) as the single source of truth, while keeping semantic `<button>` (removing `<div onClick>` examples to preserve `antislop` R-39 accessibility).
- Decision #8 requires `plugin/` to remain 100% pure Antigravity (zero Cursor terms, `.cursor` paths, or `Task`/`AwaitShell` instructions).
- Stranded BFF Auth updates in `~/.cursor/plugins/local/fullstack-mvp-kit-cursor/skills/{mvp-bootstrap,mvp-migrate,backend-data-standards}/SKILL.md` must be salvaged into `plugin/skills/` (rewritten cleanly for Antigravity without Cursor references).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/rules/AGENTS.md`
- `plugin/skills/**`
- `plugin/README.md`

## Implementation Steps

1. Update `plugin/skills/mvp-bootstrap/SKILL.md`, `plugin/skills/mvp-migrate/SKILL.md`, and `plugin/skills/backend-data-standards/SKILL.md`:
   - Port the BFF Auth contract (`apps/web/.dev.vars` for `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY`, zero `VITE_SUPABASE_*`, `{WEB_ORIGIN}/api/auth/callback`, `.dev.vars` vs `.env.local` matrix).
   - Remove the duplicate Phase 3 branch/GitHub confirmation prompt that contradicted `strategy-handoff-breakdown`.
   - Require scanning `docs/adr/` max number before assigning new ADR numbers, freezing Wave 1 shared DTOs, testing fresh-DB `db:migrate`, and using per-process `GH_TOKEN` (never `gh auth switch`).
2. Resolve skill contradictions per Decision #6:
   - Update `plugin/skills/tactile-design/SKILL.md` to enforce a `14px` minimum body text floor (removing `13px, not 14` / `12px` body rules).
   - Update `plugin/skills/ui-ux-standards/SKILL.md` to align identifier naming with singular `*List` (`code-standard`) and label any illustrative domain examples explicitly.
   - Update `plugin/skills/code-standard/SKILL.md` to replace `<div onClick>` with semantic `<button type="button">` and remove obsolete Ant Design Button rules.
3. Update `plugin/skills/sql-migrations/SKILL.md` with the PostgreSQL `ALTER TYPE ... ADD VALUE` single-transaction `drizzle-kit migrate` trap (`COMMIT; BEGIN;` barrier or separate pre-applied enum migration).
4. Update `plugin/skills/swarm/SKILL.md` to match the live Antigravity `swarm` schema (`swarm_pane`, remove `swarm{action:"channel"}` and `swarm_narrator`, label illustrative model IDs, add post-wave integration verification and mandatory post-merge cleanup + `gh issue close` verification).
5. Fix dead links (`product-copy.md` in `plugin/rules/AGENTS.md`, `/docs/knowledge-base/09-bruno-scoped-flows.md` and slug vs UUID `organizationId` in `plugin/skills/api-test-collection/SKILL.md`) and update `plugin/README.md` for Antigravity-only install/update instructions.

## Acceptance Criteria

- [ ] Zero references to `VITE_SUPABASE_*` as active instructions in `plugin/skills/`.
- [ ] Zero typography or naming contradictions between `tactile-design`, `ui-ux-standards`, and `code-standard`.
- [ ] Zero dead links (`product-copy.md`, `/docs/knowledge-base/...`) and zero `action:"channel"` / `swarm_narrator` in `plugin/`.
- [ ] Zero Cursor-specific terms or paths inside `plugin/`.

## Verification

```bash
node scripts/lint-docs.mjs
node --test plugin/tests/plugin-integrity.test.mjs
```
