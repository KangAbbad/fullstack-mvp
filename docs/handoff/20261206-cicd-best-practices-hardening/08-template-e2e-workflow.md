# Task 08: Add Playwright E2E Workflow with Failure Artifacts in Template

- **Wave**: 2
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Create `template/.github/workflows/e2e.yml` so starter projects can run Playwright end-to-end tests against a staging or preview URL via `workflow_dispatch` or `workflow_call`, with Playwright browser caching and automatic upload of HTML reports, screenshots, and failure traces/videos.

## Context & Constraints

- `template/package.json` already ships `@playwright/test` and `"test:e2e": "playwright test"`, yet no GitHub Actions workflow invokes it.
- Running E2E against a deployed staging or preview URL matches official GitHub Actions best practices (higher fidelity and avoids overloading PR CI runners).
- Use `workflow_dispatch` (with `base_url` input, defaulting to `${{ vars.STAGING_WEB_URL }}`) and `workflow_call` (with `base_url` input) so teams can invoke it manually or chain it after `deploy-staging.yml`.
- Pin all `uses:` references to 40-character commit SHAs, set `permissions: contents: read`, `concurrency` (`cancel-in-progress: true`), and `timeout-minutes: 20`.
- Upload `playwright-report/` and `test-results/` via SHA-pinned `actions/upload-artifact` with `if: always()` and `retention-days: 7`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/e2e.yml`

## Implementation Steps

1. Resolve full 40-character commit SHAs for `actions/checkout`, `actions/cache`, and `actions/upload-artifact`.
2. Create `template/.github/workflows/e2e.yml`:
   - Triggers: `workflow_dispatch` (optional `base_url` string input) and `workflow_call` (optional `base_url` string input).
   - `permissions: { contents: read }`, `concurrency: { group: e2e-${{ github.ref }}, cancel-in-progress: true }`.
   - Job `e2e` (`name: Playwright E2E Tests`, `runs-on: ubuntu-latest`, `timeout-minutes: 20`):
     - Checkout repository (SHA-pinned).
     - `uses: ./.github/actions/setup-toolchain`.
     - Validate `BASE_URL` (use input `base_url` or `${{ vars.STAGING_WEB_URL }}`; fail fast with clear setup instructions if empty).
     - Install Playwright Chromium (`bunx playwright install --with-deps chromium`).
     - Run `PLAYWRIGHT_BASE_URL="$BASE_URL" bun run test:e2e`.
     - Upload `playwright-report/` and `test-results/` via `actions/upload-artifact@<sha>` with `if: always()`, `retention-days: 7`, and `if-no-files-found: ignore`.
3. Verify no mutable action tags exist and that all commands follow `bun` / `bunx` conventions so `bin/cli.mjs` rewrites them cleanly for `--pm pnpm` and `--pm npm`.

## Acceptance Criteria

- [ ] `template/.github/workflows/e2e.yml` supports both `workflow_dispatch` and `workflow_call`.
- [ ] All `uses:` references are pinned to 40-character commit SHAs with version comments.
- [ ] Playwright failure reports, screenshots, and traces are uploaded with `if: always()` and `retention-days: 7`.
- [ ] All shell commands use standard `bun` / `bunx` syntax compatible with `bin/cli.mjs` `--pm` rewriting.

## Verification

```bash
grep -rn "uses:" template/.github/workflows/e2e.yml
```
