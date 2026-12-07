# Task 05: Unified Guided Setup Wizard (`setup:start`)

- **Wave**: 2
- **Depends On**: Task 02, Task 03
- **Status**: Todo

## Objective

Create `template/scripts/setup-start.mjs` (`<pm> run setup:start`) as a single, idempotent guided setup wizard for non-programmers that runs `setup:cloudflare` -> `setup:staging` -> `setup:github` -> `setup:check` in clear `Step 1/4` through `Step 4/4` order, automatically skipping steps that are already configured.

## Context & Constraints

- Non-programmers currently have to remember and run 3–4 separate scripts (`setup:cloudflare`, `setup:staging`, `setup:github`, `setup:check`) in the right order.
- Each underlying script (`setup-cloudflare.mjs`, `setup-infra.mjs`, `setup-github.mjs`) already supports a read-only `check` mode or readiness indicators, and handles secret masking in the user's own terminal.
- Placing the script at `template/scripts/setup-start.mjs` ensures `bin/cli.mjs` `sync-infra` (`scripts/setup-*.mjs`) automatically distributes it to existing downstream projects.
- Never print secrets, tokens, or raw database URLs.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/scripts/setup-start.mjs`
- `template/package.json`
- `tests/setup-start.test.mjs`
- `tests/sync-infra.test.mjs`

## Implementation Steps

1. Create `template/scripts/setup-start.mjs` exporting testable planning/step helpers (e.g., `buildSetupStartPlan`, `runSetupStart`):
   - Step 1/4: **Cloudflare Auth (`setup:cloudflare`)** — check readiness via `setup-cloudflare.mjs check`; if already ready, print `✓ Already configured (skipped)` (or allow re-running with `--force`), otherwise run `setup-cloudflare.mjs`.
   - Step 2/4: **Local Env, Database & Hyperdrive (`setup:staging`)** — check readiness via `setup-infra.mjs check`; if already ready, skip unless `--force`, otherwise run `setup-infra.mjs staging`.
   - Step 3/4: **GitHub Repo & Branch Protection (`setup:github`)** — check readiness via `setup-github.mjs check`; if `origin` + `gh auth` + protection are ready, skip unless `--force`, otherwise run `setup-github.mjs`.
   - Step 4/4: **Final Readiness Check (`setup:check`)** — always run `setup-infra.mjs check` and print a plain-language summary with the next command (`<pm> run dev`).
   - Support `--dry-run` (prints which steps would run vs skip without executing mutating commands) and `--force` (runs all steps).
2. Add `"setup:start": "node scripts/setup-start.mjs"` to `template/package.json`.
3. Create `tests/setup-start.test.mjs` testing:
   - Step ordering (`1/4` Cloudflare -> `2/4` Staging -> `3/4` GitHub -> `4/4` Check).
   - Idempotent skip logic when check statuses return ready vs incomplete.
   - `--force` and `--dry-run` flag behavior.
4. Update `tests/sync-infra.test.mjs` to assert that `scripts/setup-start.mjs` is included when `sync-infra` refreshes an existing downstream project.

## Acceptance Criteria

- [ ] `template/scripts/setup-start.mjs` orchestrates all 4 setup steps with clear `Step X/4` progress and idempotent skipping.
- [ ] `"setup:start"` is registered in `template/package.json`.
- [ ] `sync-infra` includes `scripts/setup-start.mjs` as verified in `tests/sync-infra.test.mjs`.
- [ ] `node --test tests/setup-start.test.mjs tests/sync-infra.test.mjs` passes.

## Verification

```bash
node --test tests/setup-start.test.mjs tests/sync-infra.test.mjs
```
