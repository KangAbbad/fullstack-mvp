# Task 01: Remove Cursor Plugin Distribution and Clean Up CLI

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Permanently remove the deprecated `plugin-cursor/` distribution from the repository and local device (`~/.cursor/plugins/local/fullstack-mvp-kit-cursor`), simplify `bin/cli.mjs` and `release-please-config.json` to Antigravity-only `plugin/`, and record `docs/adr/0002-antigravity-only-plugin-distribution.md`.

## Context & Constraints

- Multi-editor Cursor distribution is deprecated; `fullstack-mvp` now distributes only `plugin/` for Antigravity.
- Keep `plugin/` free of Cursor tokens; `tests/editor-isolation.test.mjs` and `tests/cli-smoke.test.mjs` are updated in Wave 2 Task 05.
- Follow `Natural Writing Style` for all documentation and ADR prose (`node scripts/lint-docs.mjs` enforces this).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin-cursor/` (delete directory)
- `bin/cli.mjs`
- `release-please-config.json`
- `README.md`
- `docs/adr/README.md`
- `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md`
- `docs/adr/0002-antigravity-only-plugin-distribution.md`

## Implementation Steps

1. Delete `~/.cursor/plugins/local/fullstack-mvp-kit-cursor` from the local device.
2. Delete the `plugin-cursor/` directory from the repository.
3. Update `bin/cli.mjs` to remove `CURSOR_PLUGIN_DIR`, `CURSOR_PLUGIN_NAME`, `runCursorPluginCommand`, `--target cursor|all` handling, and related help text so plugin commands target Antigravity (`plugin/`) only.
4. Remove `plugin-cursor/.cursor-plugin/plugin.json` from `extra-files` in `release-please-config.json`.
5. Update `README.md` and `docs/adr/README.md` to remove `plugin-cursor/` and Cursor installation instructions.
6. Mark `docs/adr/0001-isolated-multi-editor-plugin-and-sync-infra.md` as superseded on multi-editor Cursor distribution, and create `docs/adr/0002-antigravity-only-plugin-distribution.md` documenting the Antigravity-only plugin decision.

## Acceptance Criteria

- [ ] `plugin-cursor/` and `~/.cursor/plugins/local/fullstack-mvp-kit-cursor` do not exist.
- [ ] `bin/cli.mjs`, `release-please-config.json`, `README.md`, and `docs/adr/README.md` contain no active references to `plugin-cursor` or `fullstack-mvp-kit-cursor`.
- [ ] `docs/adr/0002-antigravity-only-plugin-distribution.md` exists and `node scripts/lint-docs.mjs` passes.

## Verification

```bash
test ! -d plugin-cursor && test ! -e ~/.cursor/plugins/local/fullstack-mvp-kit-cursor
rg -n "plugin-cursor|fullstack-mvp-kit-cursor" bin/ release-please-config.json README.md || true
npm run lint:docs
```
