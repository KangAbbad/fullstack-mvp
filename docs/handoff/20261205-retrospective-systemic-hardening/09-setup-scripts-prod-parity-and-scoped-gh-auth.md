# Task 09: Setup Scripts (`setup:prod` Parity, Pre-Deploy Secrets, Scoped `GH_TOKEN`, Responsive Prompts, & Ruleset Default)

- **Wave**: 2
- **Depends On**: Task 01
- **Status**: Todo

## Objective

Fix every setup script gap in `template/scripts/`: complete `runProdSetup` (Hyperdrive, top-level `wrangler.jsonc`, R2 bucket, `WEB_ORIGIN`), handle pre-first-deploy Worker secrets cleanly, eliminate global `gh auth switch` mutations in favor of per-process `GH_TOKEN`, add responsive prompts to `setup-github.mjs` and `setup-cloudflare.mjs`, and update `setup:github` defaults (`origin` `'1'`, `requiredApprovals = 0`, initial `main` + `staging` branches).

## Context & Constraints

- Decision #4 locks `requiredApprovals = 0` by default in `setup:github` (with an interactive option for `>0` when collaborating in a team), keeping PR-required and branch-deletion locks active.
- `babehwash-laundry-beta` sessions `fb60c079` and `63dd5161` proved `gh auth switch` causes cross-workspace account races by mutating `~/.config/gh/hosts.yml`. Scripts must resolve the account login and pass `GH_TOKEN` via child process `env` only.
- `runProdSetup` currently skips creating Production Hyperdrive, patching top-level `REPLACE_WITH_HYPERDRIVE_ID`, and creating Production R2 buckets, and `wrangler.jsonc` hardcodes `WEB_ORIGIN` to `localhost:3760` in staging and production.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/scripts/setup-infra.mjs`
- `template/scripts/setup-github.mjs`
- `template/scripts/setup-cloudflare.mjs`
- `template/apps/api/wrangler.jsonc`
- `template/apps/web/wrangler.jsonc`
- `tests/setup-infra.test.mjs`
- `tests/setup-github.test.mjs`
- `tests/setup-cloudflare.test.mjs`

## Implementation Steps

1. Update `template/scripts/setup-infra.mjs` and `tests/setup-infra.test.mjs`:
   - In `runProdSetup`, create/reuse Production Hyperdrive, call `patchWranglerHyperdriveId(..., { env: 'production' })`, create/reuse Production R2 bucket, and prompt/patch `WEB_ORIGIN` for staging & production in `apps/api/wrangler.jsonc`.
   - When `wrangler secret put` fails because a Worker has not had its initial `wrangler deploy` yet, catch that specific case cleanly, explain that GitHub Actions (`deploy-staging.yml` / `deploy.yml`) will push the secrets on first deploy (or offer an initial deploy), and avoid false fatal errors.
   - Align on-the-fly `gh auth login` scopes with `FULL_ACCESS_SCOPES` (`repo,workflow,read:org,gist,project,admin:public_key,delete_repo`).
   - Replace every `gh auth switch` call with per-process `GH_TOKEN` obtained via `gh auth token -h github.com -u <login>`.
2. Update `template/scripts/setup-github.mjs` and `tests/setup-github.test.mjs`:
   - Apply viewport-aware `wrapTerminalText` / `formatResponsivePrompt` formatting.
   - Change missing-`origin` prompt default from `'3'` (`Skip`) to `'1'` (`Create new GitHub repo`).
   - Change default `requiredApprovals` from `1` to `0` (prompting whether team collaboration requires `>= 1`).
   - Ensure both `staging` and `main` branches exist locally and are pushed on initial setup so the first `staging -> main` release PR works immediately.
   - Replace `gh auth switch` with per-process `GH_TOKEN`.
3. Update `template/scripts/setup-cloudflare.mjs` and `tests/setup-cloudflare.test.mjs` to use responsive terminal wrapping and clean non-destructive config updates.
4. Update `template/apps/api/wrangler.jsonc` and `template/apps/web/wrangler.jsonc` so `WEB_ORIGIN` placeholders/comments clearly distinguish local vs staging vs production origins.

## Acceptance Criteria

- [ ] `runProdSetup` creates/patches Production Hyperdrive, R2 bucket, and `WEB_ORIGIN`.
- [ ] Zero `gh auth switch` calls remain in `template/scripts/*.mjs`.
- [ ] `setup-github.mjs` defaults `origin` choice to `'1'`, `requiredApprovals` to `0`, and initializes `main` + `staging`.
- [ ] `node --test tests/setup-*.test.mjs` passes 100%.

## Verification

```bash
node --test tests/setup-infra.test.mjs tests/setup-github.test.mjs tests/setup-cloudflare.test.mjs
```
