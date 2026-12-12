# Handoff Overview: Split Kit and Template

- **Date**: 2026-12-12
- **Goal**: Separate `fullstack-mvp` into two standalone, greenfield-only repositories: `KangAbbad/fullstack-mvp-kit` (renamed from `KangAbbad/fullstack-mvp`, keeping the `plugin/` subfolder per Opsi A, focused on consistent output in the Antigravity harness) and `KangAbbad/fullstack-mvp-template` (new repository, instant greenfield fullstack boilerplate with zero plugin auto-install and minimal template-specific `.agents/` context).

## Architecture & Shared Contracts

- **Zero cross-repo coupling:** Neither repository depends on, downloads, or auto-installs the other.
  - `KangAbbad/fullstack-mvp-kit` works across any greenfield project and stack inside Antigravity without assuming `template/`, `setup:start`, TanStack, Hono, Drizzle, or Cloudflare.
  - `KangAbbad/fullstack-mvp-template` scaffolds and verifies a ready-to-run fullstack app without installing `fullstack-mvp-kit`, `antislop`, or any global Antigravity plugin.
- **Greenfield-only scope:** `plugin/skills/mvp-migrate/` is removed. Both repositories focus solely on greenfield projects.
- **Repository structure (`fullstack-mvp-kit`):**
  - Keep `plugin/` as a subfolder at repository root (Opsi A), preserving manifest path structure (`plugin/plugin.json`) and local symlink compatibility (`~/.gemini/config/plugins/fullstack-mvp-kit -> <repo>/plugin`).
  - Remove `template/`, `bin/`, boilerplate/CLI tests, and `plugin/skills/mvp-migrate/`.
  - Keep `evals/`, `scripts/`, `plugin/tests/`, `tests/lint-docs.test.mjs`, `tests/cross-layer-contract.test.mjs`, `tests/editor-isolation.test.mjs`, and `docs/adr/`.
- **Repository structure (`fullstack-mvp-template`):**
  - Extracted into a new sibling repository `../fullstack-mvp-template` (`git@github.com:KangAbbad/fullstack-mvp-template.git`) with full Git history preserved via `git filter-repo`.
  - Contains `template/`, `bin/cli.mjs` (scaffolder, `doctor`, `sync-infra`, `sync-mcp` only; all `REQUIRED_PLUGINS`, `PLUGIN_DIR`, `install-plugin`, `update-plugin`, and auto-plugin-install logic removed), CLI/setup/E2E tests, and independent `release-please` + CI.
  - `template/.agents/` keeps only minimal template-specific files (`rules/project-context.md` and `mcp_config.example.json`).
- **Intermediate CI safety:** Task 03 (Wave 2) and Tasks 04–07 (Wave 3) should land in the same feature branch and PR to `staging` so `staging` CI never executes deleted `template/` jobs after `template/` is removed.

## ADR Impact Assessment

New ADR scheduled in Wave 1 (Task 01): `docs/adr/0003-split-kit-and-template.md` (highest existing ADR is `0002-antigravity-only-plugin-distribution.md`), along with an index update in `docs/adr/README.md`.

## Official Docs Verified

- GitHub Docs, Renaming a repository (server-side redirects for `clone`/`fetch`/`push`, manual `git remote set-url` recommended, redirects break if old name is reused, hardcoded URLs and workflows must be updated): https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository (verified 2026-12-12)
- `git-filter-repo` documentation (`--path` and `--path-rename` on a fresh clone preferred over legacy `--subdirectory-filter`): https://htmlpreview.github.io/?https://github.com/newren/git-filter-repo/blob/docs/html/git-filter-repo.html (verified 2026-12-12)

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-adr-split-kit-and-template.md](./01-adr-split-kit-and-template.md) - Record ADR 0003 and update ADR index
- [ ] [02-extract-template-repo-and-strip-plugin-cli.md](./02-extract-template-repo-and-strip-plugin-cli.md) - Extract `KangAbbad/fullstack-mvp-template` with history and strip plugin installer from CLI

### Wave 2 (After Wave 1)

- [ ] [03-rename-repo-to-kit-and-prune-boilerplate.md](./03-rename-repo-to-kit-and-prune-boilerplate.md) - Rename repo to `fullstack-mvp-kit`, delete boilerplate/`mvp-migrate`, update manifests (Depends on: `01`, `02`)

### Wave 3 (After Wave 2, in Parallel)

- [ ] [04-decouple-greenfield-skills.md](./04-decouple-greenfield-skills.md) - Refactor kit skills to be stack-agnostic and greenfield-focused (Depends on: `03`)
- [ ] [05-update-kit-hooks-and-plugin-tests.md](./05-update-kit-hooks-and-plugin-tests.md) - Update manifest URL, audit hooks for non-template projects, and verify plugin tests (Depends on: `03`)
- [ ] [06-adapt-lint-docs-contracts-and-ci.md](./06-adapt-lint-docs-contracts-and-ci.md) - Remove `template/` paths from `lint-docs.mjs`, contract tests, and `.github/workflows/ci.yml` (Depends on: `03`)
- [ ] [07-update-kit-readme-and-evals.md](./07-update-kit-readme-and-evals.md) - Rewrite `README.md`, `plugin/README.md`, and `evals/skill-cases.mjs` for standalone kit (Depends on: `03`)

### Wave 4 (After Wave 3)

- [ ] [08-independent-verification-and-release-readiness.md](./08-independent-verification-and-release-readiness.md) - Verify both repositories independently end-to-end and prepare release readiness (Depends on: `02`, `04`, `05`, `06`, `07`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Every task in Wave 1 and Wave 3 owns disjoint files. Task 01 touches `docs/adr/*` while Task 02 operates exclusively in the sibling directory `../fullstack-mvp-template`. Task 03 runs alone in Wave 2 before Wave 3 fans out across `plugin/skills/**` (Task 04), `plugin/hooks/**` + `plugin/tests/**` (Task 05), `scripts/lint-docs.mjs` + `tests/` + `.github/workflows/ci.yml` (Task 06), and `README.md` + `plugin/README.md` + `evals/` (Task 07). Task 08 is verification-only.
- **Semantic & Shared-Contract Impact:** Task 02 extracts and validates `fullstack-mvp-template` before Task 03 removes `template/`, `bin/`, and boilerplate tests from `fullstack-mvp-kit`. Wave 3 updates all consumers of the renamed repository URL (`KangAbbad/fullstack-mvp-kit`) and removed `template/` paths in lockstep.
- **Validator & Intermediate-CI Safety:** Combining Task 03 and Tasks 04–07 into one feature branch/PR to `staging` ensures CI never executes `test:template` or `test:cli` after `template/` and `bin/` are deleted. `npm run lint:docs` remains valid throughout all waves.
- **Downstream Coverage:** Task 08 runs the full verification suite on `fullstack-mvp-kit` and performs an isolated zero-plugin scaffold and build test on `fullstack-mvp-template`.
