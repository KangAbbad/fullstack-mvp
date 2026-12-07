# Task 07: Golden Scaffold E2E & Cross-Layer Regression Audit

- **Wave**: 3
- **Depends On**: Task 04, Task 05, Task 06
- **Status**: Todo

## Objective

Update golden scaffold and cross-layer contract tests to cover every new artifact (`QUICKSTART.md`, `setup-start.mjs`, `doctor`, `sync-mcp`, and organization onboarding), and run the complete repository quality gate across docs, CLI, plugin, template, and E2E scaffolding.

## Context & Constraints

- `tests/e2e/golden-scaffold-e2e.test.mjs` scaffolds a fresh project via `bin/cli.mjs` and validates generated files, placeholder replacement, package manager rewriting, and build/test health.
- `tests/cross-layer-contract.test.mjs` verifies contracts across `packages/shared`, `apps/api`, `apps/web`, and `scripts/`.
- All previous waves (Tasks 01–06) must be complete before running this final audit.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `tests/e2e/golden-scaffold-e2e.test.mjs`
- `tests/cross-layer-contract.test.mjs`

## Implementation Steps

1. Inspect `tests/e2e/golden-scaffold-e2e.test.mjs` and add assertions confirming a newly scaffolded project includes:
   - `docs/QUICKSTART.md` with `__PACKAGE_MANAGER__` placeholder replaced cleanly.
   - `scripts/setup-start.mjs` and `"setup:start"` in `package.json`.
   - Zero leftover `__PROJECT_NAME__`, `__PACKAGE_MANAGER__`, or `starter-app` placeholders in new files.
2. Inspect `tests/cross-layer-contract.test.mjs` and add checks if needed for the `POST /organizations` contract between `@starter/shared`, `apps/api`, and `apps/web/src/services/organizations/index.ts`.
3. Run the full quality gate across the entire monorepo (`lint:docs`, `test:docs`, `test:cli`, `test:plugin`, `test:template`, `test:e2e:scaffold`) and confirm all suites pass with zero failures.

## Acceptance Criteria

- [ ] `golden-scaffold-e2e.test.mjs` verifies `docs/QUICKSTART.md` and `scripts/setup-start.mjs` in scaffolded output.
- [ ] `cross-layer-contract.test.mjs` validates the organization onboarding contract across layers.
- [ ] Every test suite and linter in the verification command passes without skips or errors.

## Verification

```bash
bun run lint:docs && bun run test:docs && bun run test:cli && bun run test:plugin && bun run test:template && bun run test:e2e:scaffold
```
