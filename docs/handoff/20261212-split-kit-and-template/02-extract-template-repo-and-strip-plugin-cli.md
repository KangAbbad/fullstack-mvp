# Task 02: Extract `fullstack-mvp-template` Repository and Strip Plugin CLI

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create the standalone `KangAbbad/fullstack-mvp-template` repository in `../fullstack-mvp-template` with preserved Git history using `git filter-repo`, strip all plugin installation logic from `bin/cli.mjs`, ensure `template/.agents/` holds only minimal template-specific context, and verify all CLI, template, and E2E scaffold tests pass independently.

## Context & Constraints

- Target repository name: `KangAbbad/fullstack-mvp-template` (sibling local folder `../fullstack-mvp-template`).
- Extract from a fresh clone of `git@github.com:KangAbbad/fullstack-mvp.git` using `git filter-repo` so the original working directory is untouched while Task 01 runs in parallel.
- Keep only template-relevant history and paths: `template/`, `bin/`, `tests/cli-smoke.test.mjs`, `tests/setup-*.test.mjs`, `tests/sync-infra.test.mjs`, `tests/e2e/`, `tests/lint-docs.test.mjs` (or trimmed version), `scripts/lint-docs.mjs`, `.github/workflows/`, `.githooks/`, `.gitignore`, `.prettierignore`, `package.json`, `release-please-config.json`, `.release-please-manifest.json`, `CHANGELOG.md`, `README.md`.
- Template must only include minimal needed skills/rules: keep `template/.agents/rules/project-context.md` and `template/.agents/mcp_config.example.json`, and do NOT auto-install `fullstack-mvp-kit` or `antislop`.
- `bin/cli.mjs` keeps scaffolding, `doctor`, `sync-infra`, and `sync-mcp`, while removing `REQUIRED_PLUGINS`, `PLUGIN_DIR`, `install-plugin`, `update-plugin`, `--skip-plugins`, `--force-plugin-install`, and any `plugin/` checks.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `../fullstack-mvp-template/**` (external sibling repository; zero files modified inside `fullstack-mvp`)

## Implementation Steps

1. Check if `git-filter-repo` is installed (`git filter-repo --version`); install via `brew install git-filter-repo` if missing.
2. Create a fresh local clone in `../fullstack-mvp-template` from `git@github.com:KangAbbad/fullstack-mvp.git` (checking out `staging` and `main`), and filter out `plugin/`, `evals/`, `scripts/eval-skills.mjs`, `tests/editor-isolation.test.mjs`, `tests/cross-layer-contract.test.mjs`, and `docs/handoff/` + `docs/retrospective/` via `git filter-repo --invert-paths ...` (keeping `template/`, `bin/`, CLI/setup/e2e tests, and repo tooling).
3. Create the GitHub repository `KangAbbad/fullstack-mvp-template` (`gh repo create KangAbbad/fullstack-mvp-template --public` or private per owner preference; default public matching `fullstack-mvp`), set `origin` to `git@github.com:KangAbbad/fullstack-mvp-template.git`, and configure `staging` as the integration branch alongside `main`.
4. Edit `bin/cli.mjs`:
   - Remove `PLUGIN_DIR`, `REQUIRED_PLUGINS`, `readPluginVersion`, `installPlugin`, `updatePlugin`, `install-plugin`, `update-plugin`, and all post-scaffold plugin prompts/installs.
   - Update CLI help text, banner, and package references from `KangAbbad/fullstack-mvp` to `KangAbbad/fullstack-mvp-template`.
5. Audit `template/.agents/` to confirm only minimal template-specific context (`rules/project-context.md`, `mcp_config.example.json`) is present.
6. Update `package.json` (name `fullstack-mvp-template`, `files: ["bin", "template", "README.md"]`, remove `test:plugin`, `eval:guards`, `eval:skills`), `release-please-config.json` (remove `plugin/plugin.json` `extra-files` entry), `scripts/lint-docs.mjs`, `.github/workflows/ci.yml` (keep `cli`, `template`, `e2e`, `lint:docs`), `README.md`, and `tests/cli-smoke.test.mjs`.
7. Run the full template verification suite and push `main` and `staging` to `origin`.

## Acceptance Criteria

- [ ] `KangAbbad/fullstack-mvp-template` exists on GitHub with `main` and `staging` branches and preserved Git commit history.
- [ ] `bin/cli.mjs` contains zero references to `REQUIRED_PLUGINS`, `PLUGIN_DIR`, `install-plugin`, `update-plugin`, or `antislop`.
- [ ] `template/.agents/` contains only template-specific rules/config (`project-context.md`, `mcp_config.example.json`).
- [ ] `npm run test:cli`, `npm run test:template`, `npm run test:e2e:scaffold`, and `npm run lint:docs` all pass in `../fullstack-mvp-template`.

## Verification

```bash
cd ../fullstack-mvp-template && npm run lint:docs && npm run test:cli && npm run test:template && npm run test:e2e:scaffold
```
