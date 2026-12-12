# Task 06: Adapt `lint:docs`, Contract Tests, and CI for Standalone Kit

- **Wave**: 3
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Remove all `template/` and CLI/boilerplate paths from `scripts/lint-docs.mjs`, `tests/lint-docs.test.mjs`, `tests/cross-layer-contract.test.mjs`, and `.github/workflows/ci.yml` so the repository's validation gates reflect `fullstack-mvp-kit` alone.

## Context & Constraints

- [scripts/lint-docs.mjs](../../../scripts/lint-docs.mjs) currently lists `template/README.md`, `template/docs`, `template/.agents/rules/project-context.md` in `SCAN_TARGETS` and `template/docs/adr` in `ADR_DIRS`.
- `tests/cross-layer-contract.test.mjs` currently checks `template/docs/`, `template/README.md`, and `template/.agents/`. Keep kit-relevant cross-layer checks (`plugin/rules`, `plugin/skills`, `docs/adr`, `README.md`, `plugin/README.md`) and drop template-only assertions.
- `.github/workflows/ci.yml` currently triggers on `template/**` and runs template/CLI/E2E jobs that fail once `template/` and `bin/` are deleted. Preserve all Action SHA pins, `permissions`, `concurrency`, and `timeout-minutes` rules from `AGENTS.md`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `scripts/lint-docs.mjs`
- `tests/lint-docs.test.mjs`
- `tests/cross-layer-contract.test.mjs`
- `.github/workflows/ci.yml`

## Implementation Steps

1. Edit `scripts/lint-docs.mjs` to remove `template/*` entries from `SCAN_TARGETS` and `template/docs/adr` from `ADR_DIRS`.
2. Edit `tests/lint-docs.test.mjs` to remove tests importing or executing `../template/scripts/lint-docs.mjs` and replace `template/` fixtures with kit fixtures where needed.
3. Edit `tests/cross-layer-contract.test.mjs` to remove `template/` references while preserving kit rule/skill/ADR contract invariants.
4. Edit `.github/workflows/ci.yml` to drop `template/**`, `cli`, and `e2e` path filters/jobs, running `lint:docs`, `test:docs`, `test:plugin`, `eval:guards`, `eval:skills`, `tests/cross-layer-contract.test.mjs`, and `tests/editor-isolation.test.mjs`. Keep every third-party GitHub Action pinned to a 40-character commit SHA.

## Acceptance Criteria

- [ ] Zero references to `template/` remain in `scripts/lint-docs.mjs`, `tests/lint-docs.test.mjs`, `tests/cross-layer-contract.test.mjs`, and `.github/workflows/ci.yml`.
- [ ] All GitHub Actions in `.github/workflows/ci.yml` remain pinned to full 40-char commit SHAs.
- [ ] `npm run lint:docs`, `npm run test:docs`, `tests/cross-layer-contract.test.mjs`, and `tests/editor-isolation.test.mjs` all pass.

## Verification

```bash
npm run lint:docs && npm run test:docs && node --test tests/cross-layer-contract.test.mjs tests/editor-isolation.test.mjs
```
