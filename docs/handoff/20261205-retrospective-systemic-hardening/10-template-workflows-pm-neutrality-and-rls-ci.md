# Task 10: Template GitHub Workflows (`ci.yml` Gates, PM-Neutrality, & Secret Batching)

- **Wave**: 2
- **Depends On**: Task 03, Task 04
- **Status**: Todo

## Objective

Upgrade all template GitHub Actions workflows so generated projects enforce `lint:tw`, `lint:docs`, fresh-DB `db:migrate`, active `RLS_TEST_DATABASE_URL` integration tests, and PR-to-`main` branch protection, while making `ci.yml`, `deploy-staging.yml`, `deploy.yml`, and `preview.yml` 100% package-manager-neutral (`bun` / `pnpm` / `npm`) and batching Worker secrets cleanly.

## Context & Constraints

- Currently `bin/cli.mjs` removes `oven-sh/setup-bun` for `pnpm`/`npm` projects, leaving broken `bun --cwd ...` commands in `ci.yml`, `deploy-staging.yml`, `deploy.yml`, and `preview.yml`.
- `template/.github/workflows/ci.yml` omits `lint:tw`, `lint:docs`, and any test using `RLS_TEST_DATABASE_URL`.
- Running `wrangler secret put` 3 times before `wrangler deploy` triggers unnecessary intermediate Worker versions. Prefer `wrangler secret bulk` or a clean single sync step before deploy, using `<pm> run` / package scripts or portable node/exec commands instead of `bun --cwd`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/ci.yml`
- `template/.github/workflows/deploy-staging.yml`
- `template/.github/workflows/deploy.yml`
- `template/.github/workflows/preview.yml`
- `template/.github/workflows/release-please.yml`

## Implementation Steps

1. Update `template/.github/workflows/ci.yml`:
   - Add `branch-policy` job rejecting `pull_request` targeting `main` unless head branch is `staging` or `release-please--*`.
   - Run `bun run lint:tw` and `bun run lint:docs` alongside `format:check`, `lint`, `typecheck`, `test`, and `build`.
   - Replace `bun --cwd apps/api drizzle-kit check` and `bun --cwd apps/api -e ...` with portable workspace commands (`bun run --filter @starter-app/api ...` or root scripts / `node -e`) that `bin/cli.mjs` can cleanly rewrite to `pnpm` / `npm`.
   - Run `rls.integration.test.ts` against the CI Postgres `RLS_TEST_DATABASE_URL` after applying migrations from scratch (`0000_baseline.sql` + `db:migrate`).
2. Update `template/.github/workflows/deploy-staging.yml`, `deploy.yml`, and `preview.yml`:
   - Replace every `bun --cwd <dir> wrangler ...` with portable commands (`npx --prefix <dir> wrangler ...` or `bunx --cwd <dir>` rewritten cleanly by `bin/cli.mjs`) so `pnpm` and `npm` rewrites leave zero `bun` references.
   - Batch Worker secrets (`wrangler secret bulk --env ...` or JSON stdin pipe) before `wrangler deploy` to avoid redundant sequential secret uploads.
   - Ensure zero `VITE_SUPABASE_*` variables are baked into Vite builds.
3. Verify `template/.github/workflows/release-please.yml` compatibility with `sync-main-to-staging.yml`.

## Acceptance Criteria

- [ ] `template/.github/workflows/ci.yml` runs `lint:tw`, `lint:docs`, `branch-policy`, fresh-DB migrations, and `RLS_TEST_DATABASE_URL` integration tests.
- [ ] All `bun` invocations in template workflows follow a uniform pattern that `bin/cli.mjs` can rewrite to `pnpm`/`npm` with zero `bun` remnants.
- [ ] Zero `VITE_SUPABASE_*` env references appear in any template workflow.

## Verification

```bash
grep -rn "VITE_SUPABASE_" template/.github/workflows/ || echo "Clean: zero VITE_SUPABASE_"
```
