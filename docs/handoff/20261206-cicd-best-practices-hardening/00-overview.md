# Handoff Overview: CI/CD Best Practices Hardening

- **Date**: 2026-12-06
- **Goal**: Harden all root and starter-template GitHub Actions workflows against official GitHub Actions CI/CD best practices, covering full commit SHA pinning, Dependabot, SCA/SAST scanning, composite toolchain caching, parallel CI with test artifacts, GitHub Environments with deployment protections, post-deploy health checks with automated Wrangler rollback, and Playwright E2E workflow support.

## Architecture & Shared Contracts

All tasks in this handoff share the following invariants:

1. **Immutable Action Pinning:** Every `uses:` reference in `.github/workflows/*.yml`, `template/.github/workflows/*.yml`, and `.github/actions/*/action.yml` must use a 40-character commit SHA followed by a version comment (for example, `uses: actions/checkout@<40-char-sha> # v6.x.x`). Resolve exact SHAs from upstream GitHub release tags at implementation time via `gh api`.
2. **Explicit Timeouts & Concurrency:** Every job must define `timeout-minutes`. Every workflow must define a `concurrency` group (`cancel-in-progress: true` for CI/PR/security checks; `cancel-in-progress: false` for deploy, release, and branch sync workflows).
3. **Least-Privilege `GITHUB_TOKEN`:** Keep workflow-level `permissions` minimal (`contents: read` baseline) and grant write scopes (`security-events: write`, `issues: write`, `pull-requests: write`, `contents: write`) only where required.
4. **Composite Toolchain Setup & Caching:** Centralize Bun, Node.js, `actions/cache` (`~/.bun/install/cache` keyed by `hashFiles('**/bun.lock*')` with `restore-keys`), and frozen-lockfile install inside `.github/actions/setup-toolchain/action.yml` (mirrored in `template/.github/actions/setup-toolchain/action.yml`).
5. **Template Package Manager Rewriting (`--pm`):** `bin/cli.mjs` rewrites workflow and composite action files when scaffolding with `--pm pnpm` or `--pm npm`. Any change to setup actions or workflow install steps in `template/` must stay compatible with `bin/cli.mjs` and `tests/cli-smoke.test.mjs`.
6. **GitHub Environments & Rollback:** Staging and production deploy workflows target GitHub Environments (`staging` and `production`) so teams can enforce required reviewers, branch policies, and environment-scoped secrets. Deployments verify optional health-check URLs (`STAGING_HEALTHCHECK_URL`, `PROD_HEALTHCHECK_URL`) and run `wrangler rollback --yes` on failure.

## ADR Impact Assessment

New template ADR required: `template/docs/adr/0010-cicd-supply-chain-environments-and-rollback.md` (scheduled in Wave 1, Task 01). Existing template ADRs end at `0009`, so `0010` is the next sequential number. Root `docs/adr/` (currently at `0002`) does not require a separate ADR because root workflow hardening aligns with the same CI/CD standard without changing plugin distribution architecture.

## Official Docs Verified

- GitHub Actions Security Hardening (SHA pinning & least privilege): https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions (Verified: 2026-12-06)
- Dependabot `dependabot.yml` configuration (`github-actions` & `npm`): https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuration-options-for-the-dependabot.yml-file (Verified: 2026-12-06)
- GitHub Environments & Deployment Protection Rules (Required Reviewers): https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment (Verified: 2026-12-06)
- Dependency Review Action (SCA): https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review (Verified: 2026-12-06)
- CodeQL Code Scanning (SAST): https://docs.github.com/en/code-security/code-scanning/creating-an-advanced-setup-for-code-scanning/configuring-advanced-setup-for-code-scanning (Verified: 2026-12-06)
- Cloudflare Wrangler Rollback & Versions Deploy: https://developers.cloudflare.com/workers/wrangler/commands/#rollback and https://developers.cloudflare.com/workers/wrangler/commands/#versions-deploy (Verified: 2026-12-06)

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-adr-and-sha-pinning-contract.md](./01-adr-and-sha-pinning-contract.md) - Record ADR 0010 for CI/CD supply-chain security, environments, and rollback
- [ ] [02-dependabot-config.md](./02-dependabot-config.md) - Add Dependabot config for `github-actions` and `npm` in root and template
- [ ] [03-composite-toolchain-action.md](./03-composite-toolchain-action.md) - Create SHA-pinned composite setup action with Bun caching in root and template
- [ ] [04-security-scanning-workflows.md](./04-security-scanning-workflows.md) - Add SCA (`dependency-review-action`) and SAST (`codeql-action`) workflows in root and template

### Wave 2 (After Wave 1)

- [ ] [05-root-workflows-hardening.md](./05-root-workflows-hardening.md) - Harden root `.github/workflows/*.yml` with SHA pinning, timeouts, concurrency, and composite setup (Depends on: `03`)
- [ ] [06-template-ci-parallel-and-reports.md](./06-template-ci-parallel-and-reports.md) - Split `template/.github/workflows/ci.yml` into parallel jobs with SHA pinning, timeouts, and JUnit/coverage artifacts (Depends on: `01`, `03`)
- [ ] [07-template-deploy-environments-and-rollback.md](./07-template-deploy-environments-and-rollback.md) - Add GitHub Environments, `paths-ignore`, post-deploy health check, automated rollback, and SHA pinning across template deploy/release workflows (Depends on: `01`, `03`)
- [ ] [08-template-e2e-workflow.md](./08-template-e2e-workflow.md) - Add Playwright E2E workflow with failure artifact uploads in template (Depends on: `03`)

### Wave 3 (After Wave 2)

- [ ] [09-cli-pm-rewriter-and-sync-infra.md](./09-cli-pm-rewriter-and-sync-infra.md) - Update `bin/cli.mjs` `--pm` rewriter and `sync-infra` for composite actions, Dependabot, and SHA-pinned workflows, plus CLI tests (Depends on: `02`, `03`, `04`, `06`, `07`, `08`)
- [ ] [10-setup-github-environments-and-checks.md](./10-setup-github-environments-and-checks.md) - Update `template/scripts/setup-github.mjs` and tests for parallel CI check contexts and GitHub Environments provisioning (Depends on: `06`, `07`)
- [ ] [11-docs-and-plugin-ci-standards.md](./11-docs-and-plugin-ci-standards.md) - Document CI/CD hardening standards in `README.md`, `template/README.md`, and `plugin/rules/AGENTS.md` (Depends on: `05`, `06`, `07`, `08`, `09`, `10`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** Every task owns a disjoint set of files within its wave. Wave 1 touches ADR files (`01`), `dependabot.yml` (`02`), `.github/actions/setup-toolchain/action.yml` (`03`), and `security.yml` (`04`). Wave 2 touches root workflows (`05`), template CI + Vitest config (`06`), template deploy/release workflows (`07`), and template E2E workflow (`08`). Wave 3 touches `bin/cli.mjs` + CLI tests (`09`), `setup-github.mjs` + its test (`10`), and docs/rules (`11`). Zero overlapping files per wave and zero circular dependencies.
- **Semantic & Shared-Contract Impact:** Moving setup steps into `template/.github/actions/setup-toolchain/action.yml` and pinning actions to full commit SHAs directly affects `bin/cli.mjs` (`rewriteWorkflowForPm` and `sync-infra`) and `tests/cli-smoke.test.mjs`. Splitting `template/.github/workflows/ci.yml` into parallel jobs affects `detectCiCheckContexts()` in `template/scripts/setup-github.mjs` and `tests/setup-github.test.mjs`. Both downstream couplings are explicitly owned in Wave 3 Tasks `09` and `10`.
- **Validator & Intermediate-CI Safety:** Wave 2 changes to `template/.github/workflows/ci.yml` and `template/.github/actions/setup-toolchain/action.yml` will break `tests/cli-smoke.test.mjs` (`--pm pnpm` and `--pm npm` assertions) if merged to `staging` before Task `09` lands. Therefore, Wave 2 and Wave 3 must be integrated on the same feature branch before opening the PR to `staging` (or Task `09` must land in the same PR as Tasks `06` and `07`).
- **Downstream Coverage:** Task `09` covers all new files introduced in Waves 1 and 2 (`dependabot.yml`, `setup-toolchain/action.yml`, `security.yml`, `e2e.yml`) inside `sync-infra` and `--pm` smoke tests. Task `10` covers the new parallel CI jobs and GitHub Environments. Task `11` updates root/template documentation and plugin rules and runs `node scripts/lint-docs.mjs`.
