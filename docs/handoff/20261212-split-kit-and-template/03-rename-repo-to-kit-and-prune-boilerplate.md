# Task 03: Rename Repository to `fullstack-mvp-kit` and Prune Boilerplate

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Rename `KangAbbad/fullstack-mvp` to `KangAbbad/fullstack-mvp-kit`, delete `template/`, `bin/`, boilerplate/CLI tests, and `plugin/skills/mvp-migrate/`, and update root metadata (`package.json`, `release-please-config.json`, `plugin/plugin.json`).

## Context & Constraints

- **Precondition:** Task 02 must be completed and pushed to `KangAbbad/fullstack-mvp-template` before deleting `template/` and `bin/` from this repository.
- GitHub repository rename via `gh repo rename fullstack-mvp-kit --yes` creates temporary redirects, so local `origin` must be updated explicitly with `git remote set-url origin git@github.com:KangAbbad/fullstack-mvp-kit.git`.
- Verify the local Antigravity plugin symlink `~/.gemini/config/plugins/fullstack-mvp-kit` still resolves to `<repo>/plugin` (if the local folder is renamed later, update the symlink at the same time).
- Per user decision, `mvp-migrate` is removed completely (greenfield-only scope) and `plugin/` stays as a subfolder (Opsi A).
- Merge Task 03 together with Wave 3 (`04`–`07`) in one PR to `staging` so `staging` CI never runs stale `template/` checks.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/` (delete)
- `bin/` (delete)
- `tests/cli-smoke.test.mjs` (delete)
- `tests/setup-cloudflare.test.mjs` (delete)
- `tests/setup-github.test.mjs` (delete)
- `tests/setup-infra.test.mjs` (delete)
- `tests/setup-start.test.mjs` (delete)
- `tests/sync-infra.test.mjs` (delete)
- `tests/e2e/` (delete)
- `plugin/skills/mvp-migrate/` (delete)
- `package.json`
- `release-please-config.json`
- `plugin/plugin.json`

## Implementation Steps

1. Confirm Task 02 is complete and `KangAbbad/fullstack-mvp-template` is pushed.
2. Rename the GitHub repository (`gh repo rename fullstack-mvp-kit --yes`) and update local Git remote: `git remote set-url origin git@github.com:KangAbbad/fullstack-mvp-kit.git`.
3. Create an isolated feature branch from `staging` (for example `feat/split-kit-standalone`) and delete `template/`, `bin/`, `tests/cli-smoke.test.mjs`, `tests/setup-cloudflare.test.mjs`, `tests/setup-github.test.mjs`, `tests/setup-infra.test.mjs`, `tests/setup-start.test.mjs`, `tests/sync-infra.test.mjs`, `tests/e2e/`, and `plugin/skills/mvp-migrate/`.
4. Update `package.json`:
   - Rename `"name"` to `"fullstack-mvp-kit"` and update `"description"` to reflect the standalone Antigravity harness kit.
   - Remove `"bin"` and remove `"template"` / `"bin"` from `"files"` (keep `"plugin"` and `"README.md"`).
   - Remove `test:cli`, `test:e2e:scaffold`, and `test:template` from `"scripts"`; keep `lint:docs`, `test:docs`, `test:plugin`, `eval:guards`, `eval:skills`, and add/keep contract + editor isolation checks if appropriate.
5. Update `release-please-config.json` if any template references exist, keeping `plugin/plugin.json` synced in `extra-files`.
6. Update `plugin/plugin.json`:
   - Set `"homepage"` and `"repository"` to `https://github.com/KangAbbad/fullstack-mvp-kit`.
   - Update `"description"` and `"suggestedPrompts"` to focus on greenfield consistency in Antigravity without mentioning migration or template boilerplate specifics.
7. Verify `~/.gemini/config/plugins/fullstack-mvp-kit` symlink resolves cleanly.

## Acceptance Criteria

- [ ] `git remote -v` points to `git@github.com:KangAbbad/fullstack-mvp-kit.git`.
- [ ] `template/`, `bin/`, `tests/e2e/`, `tests/cli-smoke.test.mjs`, `tests/setup-*.test.mjs`, `tests/sync-infra.test.mjs`, and `plugin/skills/mvp-migrate/` are removed.
- [ ] `package.json` and `plugin/plugin.json` parse cleanly and point to `fullstack-mvp-kit`.
- [ ] `~/.gemini/config/plugins/fullstack-mvp-kit/plugin.json` is readable through the local symlink.

## Verification

```bash
git remote -v && node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); JSON.parse(require('fs').readFileSync('plugin/plugin.json','utf8'))" && test ! -d template && test ! -d bin && test ! -d plugin/skills/mvp-migrate && ls -L ~/.gemini/config/plugins/fullstack-mvp-kit/plugin.json
```
