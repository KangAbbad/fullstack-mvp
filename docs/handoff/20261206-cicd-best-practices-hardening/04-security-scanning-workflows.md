# Task 04: Add Security Scanning Workflows (SCA & SAST)

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create `.github/workflows/security.yml` and `template/.github/workflows/security.yml` to run Software Composition Analysis (`actions/dependency-review-action`) on pull requests and Static Application Security Testing (`github/codeql-action`) on pull requests, pushes to `staging`/`main`, and weekly schedules.

## Context & Constraints

- Every `uses:` must be pinned to a full 40-character commit SHA with an inline version comment (`# vX.Y.Z`).
- Set workflow-level `permissions: contents: read` and grant `security-events: write` and `actions: read` only on the CodeQL job.
- Set `concurrency` with `cancel-in-progress: true` and `timeout-minutes: 15` per job.
- CodeQL languages should include `javascript-typescript` and `actions` (so workflow YAML files themselves are scanned for injection and untrusted checkout patterns).
- Note in YAML comments that Dependency Review and CodeQL code scanning are free on public repositories and require GitHub Advanced Security on private repositories.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.github/workflows/security.yml`
- `template/.github/workflows/security.yml`

## Implementation Steps

1. Resolve full 40-character commit SHAs for `actions/checkout`, `actions/dependency-review-action`, and `github/codeql-action` (`init` and `analyze`).
2. Create `.github/workflows/security.yml` with:
   - Triggers: `push` (`staging`, `main`), `pull_request` (`staging`, `main`), `schedule` (`cron: '0 3 * * 1'`), and `workflow_dispatch`.
   - Job `dependency-review`: runs on `pull_request`, `timeout-minutes: 10`, `permissions: { contents: read, pull-requests: read }`, checks out repo and runs `actions/dependency-review-action@<sha>` with `fail-on-severity: high`.
   - Job `codeql`: `timeout-minutes: 20`, `permissions: { contents: read, security-events: write, actions: read }`, matrix over `language: [javascript-typescript, actions]`, runs `github/codeql-action/init@<sha>` and `github/codeql-action/analyze@<sha>`.
3. Mirror the workflow to `template/.github/workflows/security.yml`.
4. Verify zero mutable tag references (`@vN`) exist in either file.

## Acceptance Criteria

- [ ] Both `.github/workflows/security.yml` and `template/.github/workflows/security.yml` define `dependency-review` and `codeql` jobs.
- [ ] All `uses:` entries are pinned to full 40-character commit SHAs with version comments.
- [ ] Least-privilege `permissions`, `concurrency`, and `timeout-minutes` are explicitly configured.

## Verification

```bash
grep -rn "uses:" .github/workflows/security.yml template/.github/workflows/security.yml
```
