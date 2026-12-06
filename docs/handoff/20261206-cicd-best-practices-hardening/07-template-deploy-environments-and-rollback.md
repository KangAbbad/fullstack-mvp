# Task 07: Add GitHub Environments, Health Checks, Rollback, and SHA Pinning to Template Deploy & Release Workflows

- **Wave**: 2
- **Depends On**: Task 01, Task 03
- **Status**: Todo

## Objective

Harden all remaining template workflows (`preview.yml`, `deploy-staging.yml`, `deploy.yml`, `release-please.yml`, `sync-main-to-staging.yml`, `close-staging-issues.yml`) with full commit SHA pinning, `timeout-minutes`, `concurrency`, composite toolchain setup, GitHub Environments (`staging` and `production`), `paths-ignore` on `deploy.yml`, post-deployment health checks, and automated `wrangler rollback --yes` on failure.

## Context & Constraints

- Preserve ADR 0005 invariants: `CLOUDFLARE_ENV: staging` on build & deploy in `preview.yml` and `deploy-staging.yml`, safe `dry-run` fallback in `preview.yml` and `deploy-staging.yml`, and API-only runtime BFF secret syncing via `wrangler secret bulk`.
- Adding `environment: staging` to `deploy-staging.yml` and `environment: production` to `deploy.yml` allows projects to enforce Required Reviewers, prevent self-review, restrict deploy branches, and isolate environment secrets in GitHub Settings.
- Post-deployment health check:
  - Read optional repository/environment variable `STAGING_HEALTHCHECK_URL` (in `deploy-staging.yml`) or `PROD_HEALTHCHECK_URL` (in `deploy.yml`).
  - When set, poll the URL with `curl -fsS --retry 5 --retry-delay 5 --retry-connrefused` to confirm a 2xx response after `wrangler deploy` and `wrangler secret bulk`.
  - When unset, emit a `::notice::` explaining how to enable automated post-deploy smoke checks without failing initial setups.
- Automated rollback:
  - Add a step guarded by `if: failure() && steps.deploy_workers.outcome == 'success'` (or when health check / post-deploy step fails after deploy succeeded) that executes `bunx wrangler rollback --yes` (with `--env staging` in staging) for `apps/api` and `apps/web`, and appends rollback status to `$GITHUB_STEP_SUMMARY`.
- Add `paths-ignore: ['docs/**', '**/*.md']` to `template/.github/workflows/deploy.yml` so docs/CHANGELOG-only commits on `main` do not trigger unnecessary production redeploys.
- Keep `template/.github/workflows/{release-please,sync-main-to-staging,close-staging-issues}.yml` in parity with root workflows (Task `05`).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/.github/workflows/preview.yml`
- `template/.github/workflows/deploy-staging.yml`
- `template/.github/workflows/deploy.yml`
- `template/.github/workflows/release-please.yml`
- `template/.github/workflows/sync-main-to-staging.yml`
- `template/.github/workflows/close-staging-issues.yml`

## Implementation Steps

1. Pin every `uses:` reference across all 6 workflow files to 40-character commit SHAs with `# vX.Y.Z` comments.
2. Replace inline Bun/Node/install steps in `preview.yml`, `deploy-staging.yml`, and `deploy.yml` with `uses: ./.github/actions/setup-toolchain`.
3. Add `timeout-minutes` to every job (`preview: 15`, `deploy-staging: 20`, `deploy: 20`, `release-please: 10`, `sync-staging: 10`, `close-issues: 5`) and add `concurrency` to `release-please.yml` and `close-staging-issues.yml`.
4. Update `template/.github/workflows/deploy-staging.yml`:
   - Add `environment: staging` on the `deploy` job.
   - Add `id: deploy_workers` to the deploy step.
   - Add `Post-deployment health check` step using `${{ vars.STAGING_HEALTHCHECK_URL }}` (live mode only).
   - Add `Rollback staging Workers on failure` step (`if: failure() && steps.mode.outputs.mode == 'live' && steps.deploy_workers.outcome == 'success'`) running `(cd apps/api && bunx wrangler rollback --env staging --yes)` and `(cd apps/web && bunx wrangler rollback --env staging --yes)`.
5. Update `template/.github/workflows/deploy.yml`:
   - Add `paths-ignore: ['docs/**', '**/*.md']` under `on.push`.
   - Add `environment: production` on the `deploy` job.
   - Add `id: deploy_workers` to the deploy step.
   - Add `Post-deployment health check` step using `${{ vars.PROD_HEALTHCHECK_URL }}`.
   - Add `Rollback production Workers on failure` step (`if: failure() && steps.deploy_workers.outcome == 'success'`) running `(cd apps/api && bunx wrangler rollback --yes)` and `(cd apps/web && bunx wrangler rollback --yes)`.

## Acceptance Criteria

- [ ] Zero mutable action tags (`@vN`) remain in any of the 6 workflow files.
- [ ] `deploy-staging.yml` declares `environment: staging` and `deploy.yml` declares `environment: production`.
- [ ] `deploy.yml` ignores `docs/**` and `**/*.md` pushes on `main`.
- [ ] Both deploy workflows include post-deployment health checks and automated `wrangler rollback --yes` on failure.
- [ ] Every job defines `timeout-minutes` and every workflow defines `concurrency`.

## Verification

```bash
grep -rn "uses:" template/.github/workflows/
grep -rn "environment:" template/.github/workflows/deploy*.yml
grep -rn "wrangler rollback" template/.github/workflows/deploy*.yml
```
