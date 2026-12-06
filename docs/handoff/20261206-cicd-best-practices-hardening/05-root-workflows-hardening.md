# Task 05: Harden Root GitHub Workflows (SHA Pinning, Timeouts, Concurrency, Composite Setup)

- **Wave**: 2
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Harden all four existing root workflows (`.github/workflows/ci.yml`, `release-please.yml`, `sync-main-to-staging.yml`, `close-staging-issues.yml`) by pinning every `uses:` action to a 40-character commit SHA, adding explicit `timeout-minutes` to every job, adding `concurrency` where missing, and switching `template-quality-gate` to `./.github/actions/setup-toolchain` with `--frozen-lockfile`.

## Context & Constraints

- Root workflows currently use mutable major tags (`@v6`, `@v4`, `@v2`, `@v7`), omit `timeout-minutes`, omit `concurrency` on `release-please.yml` and `close-staging-issues.yml`, and run `bun install` without `--frozen-lockfile` in `template-quality-gate`.
- Preserve all existing triggers, path filters, branch policy checks, and `fetch-depth: 0` in `sync-main-to-staging.yml`.
- Also add `.github/actions/**` and `.github/workflows/**` to the `starter` path filter in `.github/workflows/ci.yml` if appropriate so workflow/action edits trigger `cli-smoke` and `template-quality-gate`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.github/workflows/ci.yml`
- `.github/workflows/release-please.yml`
- `.github/workflows/sync-main-to-staging.yml`
- `.github/workflows/close-staging-issues.yml`

## Implementation Steps

1. Resolve exact 40-character commit SHAs for `actions/checkout`, `actions/setup-node`, `dorny/paths-filter`, `googleapis/release-please-action`, and `actions/github-script`.
2. Update `.github/workflows/ci.yml`:
   - Pin all `uses:` references to 40-character SHAs with `# vX.Y.Z` comments.
   - Add `timeout-minutes` to every job (`branch-policy: 5`, `changes: 5`, `docs-gate: 10`, `plugin-tests: 10`, `cli-smoke: 15`, `template-quality-gate: 20`).
   - Replace manual Bun/Node setup + `bun install` in `template-quality-gate` with `uses: ./.github/actions/setup-toolchain` (`working-directory: template`, `node-version-file: ''`, `node-version: '24'`), ensuring cached `--frozen-lockfile` install.
3. Update `.github/workflows/release-please.yml`:
   - Pin `googleapis/release-please-action` to full SHA.
   - Add `concurrency: { group: release-please, cancel-in-progress: false }` and `timeout-minutes: 10`.
4. Update `.github/workflows/sync-main-to-staging.yml`:
   - Pin `actions/checkout` to full SHA (preserving `fetch-depth: 0` and token).
   - Add `timeout-minutes: 10`.
5. Update `.github/workflows/close-staging-issues.yml`:
   - Pin `actions/github-script` to full SHA.
   - Add `concurrency: { group: close-staging-issues-${{ github.event.pull_request.number }}, cancel-in-progress: false }` and `timeout-minutes: 5`.

## Acceptance Criteria

- [ ] Zero mutable action tags (`@vN`, `@main`) remain in `.github/workflows/*.yml`.
- [ ] Every job in all four root workflows defines `timeout-minutes`.
- [ ] All four workflows define `concurrency`.
- [ ] `template-quality-gate` uses `./.github/actions/setup-toolchain` with `--frozen-lockfile`.

## Verification

```bash
grep -rn "uses:" .github/workflows/
grep -rn "timeout-minutes:" .github/workflows/
```
