# Task 10: Align `setup-github.mjs` with Parallel CI Checks and GitHub Environments

- **Wave**: 3
- **Depends On**: Task 06, Task 07
- **Status**: Todo

## Objective

Update `template/scripts/setup-github.mjs` and `tests/setup-github.test.mjs` so branch protection rulesets detect all parallel required status checks from the refactored `template/.github/workflows/ci.yml` (`Static Checks`, `Integration & RLS Tests`, `Build`) and idempotently provision the `staging` and `production` GitHub Environments with branch deployment policies.

## Context & Constraints

- `detectCiCheckContexts()` in `template/scripts/setup-github.mjs` parses `name:` fields from `.github/workflows/ci.yml` jobs. Verify it excludes conditional-only jobs (`Branch Policy`) while including `Static Checks`, `Integration & RLS Tests`, and `Build`.
- `deploy-staging.yml` and `deploy.yml` now reference `environment: staging` and `environment: production` (Task `07`).
- GitHub REST API supports idempotent environment creation/update via `PUT /repos/{owner}/{repo}/environments/{environment_name}` with `deployment_branch_policy: { protected_branches: false, custom_branch_policies: true }` and `POST /repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies` (`name: "staging"` or `name: "main"`).
- Required reviewers on private repos require GitHub Pro/Team/Enterprise, so `setup-github.mjs` should handle 403/422 gracefully with clear next-step guidance rather than crashing setup on free private repos.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/scripts/setup-github.mjs`
- `tests/setup-github.test.mjs`

## Implementation Steps

1. Inspect `detectCiCheckContexts()` and ruleset creation in `template/scripts/setup-github.mjs`.
2. Ensure `detectCiCheckContexts()` returns `['Static Checks', 'Integration & RLS Tests', 'Build']` for the updated `template/.github/workflows/ci.yml` (and continues to skip `Branch Policy` or any job with an `if:` condition).
3. Add a helper (for example `buildEnvironmentPayloads()` / `ensureGitHubEnvironments()`) to `template/scripts/setup-github.mjs` that idempotently creates `staging` and `production` environments during `setup:github` / `setup:github protect`, restricts `staging` to branch `staging` and `production` to branch `main`, and prints a clear reminder to enable Required Reviewers in GitHub Settings for `production`.
4. Update `tests/setup-github.test.mjs` to test:
   - Multi-job `detectCiCheckContexts()` extraction against the parallel `ci.yml` layout.
   - Environment payload construction for `staging` and `production`.
   - Graceful handling when environment protection API returns plan-restricted errors.

## Acceptance Criteria

- [ ] `detectCiCheckContexts()` extracts all unconditional parallel CI jobs from `template/.github/workflows/ci.yml` and omits conditional jobs.
- [ ] `setup-github.mjs` idempotently provisions `staging` and `production` GitHub Environments with branch restrictions and graceful fallback on plan limits.
- [ ] `node --test tests/setup-github.test.mjs` passes cleanly.

## Verification

```bash
node --test tests/setup-github.test.mjs
```
