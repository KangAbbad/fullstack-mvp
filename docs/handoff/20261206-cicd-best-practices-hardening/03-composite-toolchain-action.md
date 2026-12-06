# Task 03: Create Composite Toolchain Setup Action with Caching

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create a reusable composite GitHub Action at `.github/actions/setup-toolchain/action.yml` and `template/.github/actions/setup-toolchain/action.yml` that sets up Bun and Node.js, caches the Bun package cache, and installs dependencies with `--frozen-lockfile`.

## Context & Constraints

- Currently, `oven-sh/setup-bun`, `actions/setup-node`, and `bun install` are duplicated across CI, preview, and deploy workflows without dependency caching.
- Every `uses:` inside both `action.yml` files must be pinned to a 40-character commit SHA with an inline version comment (`# vX.Y.Z`).
- Resolve exact commit SHAs from upstream GitHub tags using `gh api repos/<owner>/<repo>/git/ref/tags/<tag>` (dereferencing annotated tags if `object.type == "tag"`).
- Support inputs:
  - `working-directory` (default `.`) so root `ci.yml` can pass `template` while template workflows use `.`.
  - `bun-version` (default `1.4.2`).
  - `node-version-file` (default `.node-version`, optional) and `node-version` (default `24`, used when `node-version-file` is empty).
  - `install` (default `'true'`) so jobs can optionally skip dependency install if needed.
- Cache path `~/.bun/install/cache` with key `${{ runner.os }}-bun-${{ hashFiles('**/bun.lock*') }}` and `restore-keys: ${{ runner.os }}-bun-`.
- Keep the Bun setup/cache/install steps clearly structured so Wave 3 Task `09` (`bin/cli.mjs`) can cleanly rewrite `template/.github/actions/setup-toolchain/action.yml` for `--pm pnpm` and `--pm npm`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.github/actions/setup-toolchain/action.yml`
- `template/.github/actions/setup-toolchain/action.yml`

## Implementation Steps

1. Resolve full 40-character commit SHAs for `oven-sh/setup-bun` (v2.x), `actions/setup-node` (v6.x or latest stable), and `actions/cache` (v4.x/v5.x latest stable).
2. Write `.github/actions/setup-toolchain/action.yml` using `runs.using: composite`:
   - Step 1: Setup Bun (`oven-sh/setup-bun@<sha> # v2.x.x`).
   - Step 2: Setup Node.js (`actions/setup-node@<sha> # vX.Y.Z`) supporting `node-version-file` or `node-version`.
   - Step 3: Cache Bun dependencies (`actions/cache@<sha> # vX.Y.Z`) for `~/.bun/install/cache`.
   - Step 4: Install dependencies (`bun install --frozen-lockfile`) in `${{ inputs.working-directory }}` when `inputs.install == 'true'`.
3. Write `template/.github/actions/setup-toolchain/action.yml` with the same SHA-pinned steps, defaulting `node-version-file: .node-version` and `working-directory: .`.
4. Verify no unpinned `@vN` or `@main` references remain in either file.

## Acceptance Criteria

- [ ] Both `.github/actions/setup-toolchain/action.yml` and `template/.github/actions/setup-toolchain/action.yml` exist and are valid composite action YAML.
- [ ] Every `uses:` reference is pinned to a 40-character commit SHA with a `# vX.Y.Z` comment.
- [ ] Bun cache uses `hashFiles('**/bun.lock*')` with a `restore-keys` fallback.
- [ ] Dependency installation enforces `--frozen-lockfile`.

## Verification

```bash
grep -rn "uses:" .github/actions/ template/.github/actions/
```
