# Task 04: Monorepo & Template CI Branch Guards, Release Auto-Sync, & Issue-Close Hardening

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Enforce deterministic GitHub governance across both the monorepo and `template/`: reject PRs targeting `main` from non-`staging` branches, automatically merge `main` back into `staging` after `release-please` releases, and harden `close-staging-issues.yml` against fenced code blocks and HTML comments.

## Context & Constraints

- PR `#85` happened because `gh pr create` targeted `main` from a feature branch; CI should block invalid PRs to `main` (allowing only `staging` or `release-please--*`).
- `staging` repeatedly fell behind `main` after `release-please` PRs merged (`0.1.18-beta.2` vs `0.1.17-beta.2`); an automated `sync-main-to-staging.yml` workflow keeps `staging` aligned without manual steps.
- `close-staging-issues.yml` currently parses raw PR bodies without stripping markdown code fences or HTML comments.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.github/workflows/ci.yml`
- `.github/workflows/close-staging-issues.yml`
- `.github/workflows/sync-main-to-staging.yml`
- `template/.github/workflows/close-staging-issues.yml`
- `template/.github/workflows/sync-main-to-staging.yml`

## Implementation Steps

1. Add a lightweight `branch-policy` job in `.github/workflows/ci.yml` on `pull_request` targeting `main` that fails if `github.head_ref` is not `staging` and does not start with `release-please--`.
2. Create `.github/workflows/sync-main-to-staging.yml` and `template/.github/workflows/sync-main-to-staging.yml` triggered on `push` to `main` (with `permissions: contents: write`) that fetches `main` and `staging` and fast-forwards or merges `origin/main` into `staging` when `staging` exists.
3. Update `.github/workflows/close-staging-issues.yml` and copy it to `template/.github/workflows/close-staging-issues.yml`, stripping `<!-- ... -->` HTML comments and fenced code blocks before extracting `Closes|Fixes|Resolves #N` references.

## Acceptance Criteria

- [ ] `.github/workflows/ci.yml` blocks PRs to `main` unless head branch is `staging` or `release-please--*`.
- [ ] `sync-main-to-staging.yml` exists in both `.github/workflows/` and `template/.github/workflows/` with safe permissions and no-op behavior if `staging` is already up to date.
- [ ] `close-staging-issues.yml` in both root and `template/` ignores issue numbers inside code fences or HTML comments.

## Verification

```bash
node -e "const fs=require('fs'); for (const p of ['.github/workflows/ci.yml','.github/workflows/close-staging-issues.yml','.github/workflows/sync-main-to-staging.yml','template/.github/workflows/close-staging-issues.yml','template/.github/workflows/sync-main-to-staging.yml']) { if (!fs.existsSync(p)) throw new Error('Missing '+p); } console.log('All workflow files present');"
```
