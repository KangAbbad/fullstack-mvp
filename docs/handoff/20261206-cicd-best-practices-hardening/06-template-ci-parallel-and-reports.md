# Task 06: Parallelize Template CI Workflow with Test Reports and Artifacts

- **Wave**: 2
- **Depends On**: Task 01, Task 03
- **Status**: Todo

## Objective

Refactor `template/.github/workflows/ci.yml` from a single serial `check` job into parallel jobs (`Static Checks`, `Integration & RLS Tests`, `Build`), pin all actions to full commit SHAs, add `timeout-minutes`, adopt `./.github/actions/setup-toolchain`, and upload Vitest JUnit XML and coverage reports as artifacts.

## Context & Constraints

- Currently `template/.github/workflows/ci.yml` runs lint, Tailwind lint, docs lint, format check, typecheck, Drizzle check, Postgres setup, migrations, Vitest, and build serially in one job that boots `postgres:16` even for static checks.
- Keep job `name:` values clear and stable (`Static Checks`, `Integration & RLS Tests`, `Build`, plus conditional `Branch Policy`) because `template/scripts/setup-github.mjs` parses `name:` values from `ci.yml` for required status checks (aligned in Wave 3 Task `10`).
- Preserve the existing Postgres 16 `services` container, healthcheck options, `auth` schema stub (`auth.uid()`, `auth.role()`, `authenticated`, `anon`), and `app_rls_test` database setup inside the `Integration & RLS Tests` job.
- Configure Vitest in `template/vitest.config.ts` (or CLI flags in CI) to emit JUnit XML (`test-results/junit.xml`) and optional coverage output without breaking local `bun run test`.
- Upload test reports with SHA-pinned `actions/upload-artifact` (`if: always()`, `retention-days: 14`).
- Note for Wave integration: this task must merge together with Wave 3 Task `09` so `tests/cli-smoke.test.mjs` stays green for `--pm pnpm` and `--pm npm`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/ci.yml`
- `template/vitest.config.ts`

## Implementation Steps

1. Resolve exact 40-character commit SHAs for `actions/checkout` and `actions/upload-artifact`.
2. Inspect `template/vitest.config.ts` and ensure reporters/coverage configuration supports emitting `test-results/junit.xml` in CI (for example via `--reporter=default --reporter=junit --outputFile.junit=test-results/junit.xml` in CI so local runs stay clean).
3. Refactor `template/.github/workflows/ci.yml`:
   - Keep `permissions` (`contents: read`, `pull-requests: read`), `concurrency` (`cancel-in-progress: true`), and `branch-policy` job (`timeout-minutes: 5`).
   - Add job `static-checks` (`name: Static Checks`, `timeout-minutes: 10`, no Postgres service): checkout (SHA-pinned), `uses: ./.github/actions/setup-toolchain`, run `lint`, `lint:tw`, `lint:docs`, `format:check`, `typecheck`, and `bunx drizzle-kit check` (`working-directory: apps/api`).
   - Add job `test` (`name: Integration & RLS Tests`, `timeout-minutes: 15`, with `postgres:16` service): checkout (SHA-pinned), `uses: ./.github/actions/setup-toolchain`, prepare test databases, run `bun run db:migrate`, run `bun run test -- --reporter=default --reporter=junit --outputFile.junit=test-results/junit.xml`, and upload `test-results/junit.xml` with `actions/upload-artifact@<sha>` (`if: always()`, `retention-days: 14`).
   - Add job `build` (`name: Build`, `timeout-minutes: 15`, no Postgres service): checkout (SHA-pinned), `uses: ./.github/actions/setup-toolchain`, run `bun run build`.
4. Verify local `bun run test` and `bun run build` inside `template/`.

## Acceptance Criteria

- [ ] `template/.github/workflows/ci.yml` splits static checks, DB/RLS integration tests, and build into parallel jobs.
- [ ] Postgres service runs only in the `Integration & RLS Tests` job.
- [ ] All `uses:` references are pinned to 40-character commit SHAs with version comments and every job defines `timeout-minutes`.
- [ ] JUnit XML test results are uploaded via `actions/upload-artifact` with `if: always()` and `retention-days: 14`.

## Verification

```bash
cd template && bun run test -- --reporter=default --reporter=junit --outputFile.junit=test-results/junit.xml && ls -la test-results/junit.xml && rm -rf test-results
```
