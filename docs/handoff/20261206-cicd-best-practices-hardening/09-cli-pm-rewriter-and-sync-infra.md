# Task 09: Update CLI `--pm` Rewriter, `sync-infra`, and Smoke Tests

- **Wave**: 3
- **Depends On**: Task 02, Task 03, Task 04, Task 06, Task 07, Task 08
- **Status**: Todo

## Objective

Update `bin/cli.mjs` so scaffolding with `--pm pnpm` or `--pm npm` cleanly rewrites both `.github/workflows/*.yml` and `.github/actions/setup-toolchain/action.yml` (with SHA-pinned `pnpm/action-setup` and `cache: pnpm`/`npm`, zero residual `bun`/`bunx`), include `.github/actions/**` and `.github/dependabot.yml` in `sync-infra`, and update `tests/cli-smoke.test.mjs` and `tests/sync-infra.test.mjs`.

## Context & Constraints

- Currently `bin/cli.mjs` only rewrites `.github/workflows/*.yml` and matches `oven-sh/setup-bun@v2` by tag. After Waves 1 and 2, Bun setup and caching live inside `template/.github/actions/setup-toolchain/action.yml` using 40-character commit SHAs.
- When `--pm pnpm` is selected:
  - Rewrite `.github/actions/setup-toolchain/action.yml` to replace `oven-sh/setup-bun@<sha>` with SHA-pinned `pnpm/action-setup@<sha> # v4.x.x`, configure `actions/setup-node@<sha>` with `cache: pnpm`, remove the Bun-only `actions/cache` step, and run `pnpm install --frozen-lockfile`.
  - Rewrite `.github/workflows/*.yml` commands (`bun run`, `bunx`) to `pnpm run` and `pnpm exec`.
- When `--pm npm` is selected:
  - Rewrite `.github/actions/setup-toolchain/action.yml` to remove `oven-sh/setup-bun@<sha>` and the Bun cache step, configure `actions/setup-node@<sha>` with `cache: npm`, and run `npm ci`.
  - Rewrite `.github/workflows/*.yml` commands (`bun run`, `bunx`) to `npm run` and `npx`.
- Update `sync-infra` file discovery in `bin/cli.mjs` to include `.github/dependabot.yml` and `.github/actions/setup-toolchain/action.yml` alongside `.github/workflows/*.yml`.
- Update `tests/cli-smoke.test.mjs` (`assertZeroBunInWorkflowsAndPackages` and `--pm pnpm`/`--pm npm` assertions) to scan `.github/actions/setup-toolchain/action.yml` as well as `.github/workflows/*.yml`, and verify zero unpinned action tags (`@vN`) remain.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `bin/cli.mjs`
- `tests/cli-smoke.test.mjs`
- `tests/sync-infra.test.mjs`

## Implementation Steps

1. Inspect `rewriteWorkflowForPm()` and `sync-infra` file discovery in `bin/cli.mjs`.
2. Resolve the exact 40-character commit SHA for `pnpm/action-setup` (v4.x) so rewritten pnpm projects stay 100% SHA-pinned.
3. Update `bin/cli.mjs`:
   - Extend `--pm` rewriting to process `.github/actions/setup-toolchain/action.yml` in addition to `.github/workflows/*.yml`.
   - Handle SHA-pinned `oven-sh/setup-bun@<40-char-sha>` patterns and strip the Bun cache block cleanly for `pnpm`/`npm` while enabling `cache: pnpm` or `cache: npm` on `actions/setup-node`.
   - Include `.github/dependabot.yml` and `.github/actions/setup-toolchain/action.yml` in `sync-infra` (and apply `--pm` rewriting during `sync-infra` when the target project uses `pnpm` or `npm`).
4. Update `tests/cli-smoke.test.mjs` and `tests/sync-infra.test.mjs` to verify:
   - Zero residual `bun`/`bunx`/`setup-bun` in `.github/workflows/*.yml` and `.github/actions/setup-toolchain/action.yml` for `--pm pnpm` and `--pm npm`.
   - SHA-pinned `pnpm/action-setup@<sha>` and `cache: pnpm` / `cache: npm` in `.github/actions/setup-toolchain/action.yml`.
   - `sync-infra` syncs `.github/dependabot.yml`, `.github/actions/setup-toolchain/action.yml`, `.github/workflows/security.yml`, and `.github/workflows/e2e.yml`.

## Acceptance Criteria

- [ ] `node --test tests/cli-smoke.test.mjs` passes cleanly for `bun`, `pnpm`, and `npm`.
- [ ] `node --test tests/sync-infra.test.mjs` passes cleanly and covers the new `.github/` files.
- [ ] Rewritten `pnpm` and `npm` composite actions keep every `uses:` reference pinned to a 40-character commit SHA.

## Verification

```bash
node --test tests/cli-smoke.test.mjs tests/sync-infra.test.mjs
```
