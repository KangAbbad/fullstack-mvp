# Task 11: Sync CI/CD Best Practices into Docs and Plugin Rules

- **Wave**: 3
- **Depends On**: Task 05, Task 06, Task 07, Task 08, Task 09, Task 10
- **Status**: Todo

## Objective

Document the hardened CI/CD capabilities (commit SHA pinning, Dependabot, SCA/SAST security workflow, parallel CI + JUnit artifacts, GitHub Environments + manual approvals, post-deploy health checks + Wrangler rollback, and Playwright E2E workflow) in `README.md`, `template/README.md`, and `plugin/rules/AGENTS.md`.

## Context & Constraints

- Keep `plugin/rules/AGENTS.md` principle-first and concise: add explicit CI/CD workflow invariants (pin GitHub Actions to 40-character commit SHAs with version comments, define least-privilege `permissions`, `concurrency`, and `timeout-minutes`, protect production deploys with GitHub Environments and health-check rollbacks) without bloating the file.
- Update `README.md` and `template/README.md` with clear setup instructions for optional `STAGING_HEALTHCHECK_URL`, `PROD_HEALTHCHECK_URL`, `STAGING_WEB_URL` (for `e2e.yml`), and GitHub Environment Required Reviewers.
- Follow the Natural Writing Style rules strictly and pass `node scripts/lint-docs.mjs` and `npm run test:docs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/rules/AGENTS.md`
- `README.md`
- `template/README.md`

## Implementation Steps

1. Update `plugin/rules/AGENTS.md` under Engineering Workflow / CI/CD guidance to add the explicit GitHub Actions security and reliability invariants (full commit SHA pinning, least-privilege `permissions`, `concurrency`, `timeout-minutes`, Dependabot, and protected deployment environments).
2. Update `template/README.md` to document:
   - The new workflows (`security.yml`, `e2e.yml`), `.github/dependabot.yml`, and `.github/actions/setup-toolchain/action.yml`.
   - How to configure `staging` / `production` GitHub Environments (Required Reviewers), `STAGING_HEALTHCHECK_URL`, `PROD_HEALTHCHECK_URL`, and `STAGING_WEB_URL`.
   - Note that Dependency Review and CodeQL are free on public repositories and require GitHub Advanced Security on private repositories.
3. Update root `README.md` to reflect the hardened CI/CD starter features.
4. Run `node scripts/lint-docs.mjs`, `npm run test:docs`, and `node --test plugin/tests/*.test.mjs`.

## Acceptance Criteria

- [ ] `plugin/rules/AGENTS.md`, `README.md`, and `template/README.md` accurately document all CI/CD hardening features introduced in Waves 1–3.
- [ ] `node scripts/lint-docs.mjs` and `npm run test:docs` pass with zero errors.
- [ ] `node --test plugin/tests/*.test.mjs` passes with zero errors.

## Verification

```bash
node scripts/lint-docs.mjs && npm run test:docs && node --test plugin/tests/*.test.mjs
```
