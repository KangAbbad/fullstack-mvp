# Task 05: Update CLI/Isolation Tests and Run Full Quality Gate

- **Wave**: 2
- **Depends On**: Task 01, Task 02, Task 03, Task 04
- **Status**: Todo

## Objective

Align `tests/editor-isolation.test.mjs` and `tests/cli-smoke.test.mjs` with the Antigravity-only plugin distribution (3-way SemVer parity + zero Cursor token leakage in `plugin/`) and verify the complete repository quality gate.

## Context & Constraints

- Wave 1 Task 01 removed `plugin-cursor/` and `--target cursor|all` from `bin/cli.mjs` and `release-please-config.json`.
- `tests/editor-isolation.test.mjs` must retain the guard ensuring `plugin/` contains zero Cursor-only tokens or paths, while removing `plugin-cursor/` assertions and checking 3-way SemVer parity (`package.json`, `.release-please-manifest.json`, `plugin/plugin.json`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `tests/editor-isolation.test.mjs`
- `tests/cli-smoke.test.mjs`

## Implementation Steps

1. Update `tests/editor-isolation.test.mjs` to remove `CURSOR_PLUGIN_DIR`, `runCursorGuard`, `plugin-cursor/` assertions, and `safety-guard` Cursor parity checks; keep the `plugin/` zero-Cursor-leakage test and enforce 3-way SemVer parity across `package.json`, `.release-please-manifest.json`, and `plugin/plugin.json`.
2. Update `tests/cli-smoke.test.mjs` to remove `--target cursor` test cases and assert Antigravity-only `install-plugin` / `update-plugin` behavior and help output.
3. Run the full quality gate across docs, CLI, plugin, and template (`lint:docs`, `test:docs`, `test:cli`, `test:plugin`, `test:template`).

## Acceptance Criteria

- [ ] `tests/editor-isolation.test.mjs` and `tests/cli-smoke.test.mjs` pass without referencing `plugin-cursor/`.
- [ ] All five repository quality gates pass with zero errors or warnings.

## Verification

```bash
npm run lint:docs && npm run test:docs && npm run test:cli && npm run test:plugin && npm run test:template
```
