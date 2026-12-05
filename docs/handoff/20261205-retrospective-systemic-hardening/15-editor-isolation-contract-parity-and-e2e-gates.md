# Task 15: Editor Isolation Tests, Contract Parity Suite, `sync-infra` Tests, & Full Quality Gates

- **Wave**: 4
- **Depends On**: Task 06, Task 07, Task 08, Task 09, Task 10, Task 11, Task 12, Task 13, Task 14, Task 16
- **Status**: Todo

## Objective

Lock in every systemic fix with deterministic automated test suites: create `tests/editor-isolation.test.mjs` and `tests/sync-infra.test.mjs`, expand `plugin/tests/plugin-integrity.test.mjs` and `tests/cli-smoke.test.mjs`, verify legacy sibling folders are removed, and run every root and template quality gate end-to-end.

## Context & Constraints

- Decision #8 requires automated verification that `plugin/` has zero Cursor leakage, `plugin-cursor/` (and `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`) has zero Antigravity leakage, all 4 version manifests match (`package.json`, `.release-please-manifest.json`, `plugin/plugin.json`, `plugin-cursor/.cursor-plugin/plugin.json`), and both `safety-guard.mjs` hooks enforce identical command blocks.
- Previous `cli-smoke.test.mjs` only checked `'demo_laundry_session'` and did not catch residual `bun` commands in `pnpm`/`npm` workflows or missing `main` branch.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/tests/plugin-integrity.test.mjs`
- `tests/editor-isolation.test.mjs`
- `tests/cli-smoke.test.mjs`
- `tests/sync-infra.test.mjs`

## Implementation Steps

1. Create `tests/editor-isolation.test.mjs`:
   - Scan `plugin/**` and assert zero Cursor-only tokens/paths (`cursor-plugin`, `.cursor/`, `beforeShellExecution`, `sessionStart`, `AwaitShell`, `additional_context`).
   - Scan `plugin-cursor/**` and assert zero Antigravity-only tokens/paths (`antigravity`, `.gemini`, `agy `, `invoke_subagent`, `swarm_pane`, `swarm_narrator`, `swarm_wait`, `read_board`, `ask_question`, `PreToolUse`).
   - Verify 4-way SemVer parity across `package.json`, `.release-please-manifest.json`, `plugin/plugin.json`, and `plugin-cursor/.cursor-plugin/plugin.json`.
   - Run identical dangerous command test cases against both `plugin/hooks/safety-guard.mjs` and `plugin-cursor/hooks/safety-guard.mjs` and assert equivalent block decisions in their native JSON formats.
2. Create `tests/sync-infra.test.mjs` testing `bin/cli.mjs sync-infra` in `--dry-run` and live modes against a fixture project (confirming `scripts/`, `.githooks/`, and `.github/workflows/` update with preserved slug + PM while `apps/` and `packages/` stay untouched).
3. Expand `plugin/tests/plugin-integrity.test.mjs` to assert zero `VITE_SUPABASE_*` instructions, zero `action:"channel"`, zero `13px` body floor contradictions, and zero dead relative/root-slash links.
4. Expand `tests/cli-smoke.test.mjs` to assert:
   - `demo_laundry_access`, `demo_laundry_refresh`, `demo_laundry_pkce`, `demo_laundry_org`, and `demo_laundry_session` in generated `cookie-parse.ts` / `cookies.ts` / `session.ts`.
   - Both `main` and `staging` git branches exist after scaffold.
   - Zero `bun` / `bunx` / `setup-bun` strings remain in any `.github/workflows/*.yml` or `package.json` when `--pm pnpm` or `--pm npm` is selected.
   - `--locale en` sets `APP_LOCALE=en` and `VITE_APP_LOCALE=en`.
5. Run all root and `template/` gates cleanly after final edits.

## Acceptance Criteria

- [ ] `node --test plugin/tests/*.test.mjs` passes 100%.
- [ ] `node --test tests/*.test.mjs` (including `editor-isolation.test.mjs`, `sync-infra.test.mjs`, `cli-smoke.test.mjs`) passes 100%.
- [ ] `node scripts/lint-docs.mjs` and `prettier --check .` pass 100%.
- [ ] All `template/` gates (`format:check`, `lint`, `lint:tw`, `lint:docs`, `typecheck`, `test`, `build`) pass 100%.

## Verification

```bash
node --test plugin/tests/*.test.mjs
node --test tests/*.test.mjs
node scripts/lint-docs.mjs
./template/node_modules/.bin/prettier --check .
bun --cwd template run lint && bun --cwd template run lint:tw && bun --cwd template run typecheck && bun --cwd template run test && bun --cwd template run build
```
