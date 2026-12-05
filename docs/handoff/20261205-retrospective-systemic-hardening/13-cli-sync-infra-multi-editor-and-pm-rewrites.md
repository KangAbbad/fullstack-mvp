# Task 13: CLI (`sync-infra`, Multi-Editor `--target`, `--pm` Workflow Parity, Cookie & `--locale` Wiring) & `README.md`

- **Wave**: 3
- **Depends On**: Task 07, Task 09, Task 10, Task 11
- **Status**: Todo

## Objective

Upgrade `bin/cli.mjs` and root `README.md`: add `fullstack-mvp sync-infra [target-dir] [--dry-run]` for downstream repos, add `--target <antigravity|cursor|all>` to `install-plugin` and `update-plugin`, fix `--pm pnpm|npm` workflow rewrites (zero residual `bun` commands), rewrite `starter_app` across all new BFF cookies, wire `--locale id|en` into env templates, and initialize both `main` and `staging` branches on scaffold.

## Context & Constraints

- Decision #7 requires `sync-infra` to safely update infrastructure files (`scripts/setup-*.mjs`, `scripts/lint-*.mjs`, `.githooks/pre-commit`, `.github/workflows/*.yml`) in downstream projects like `babehwash-laundry-beta` while preserving project slug, package manager (`bun`/`pnpm`/`npm`), and domain code (`apps/`, `packages/`).
- Decision #8 requires `install-plugin` and `update-plugin` to support `--target antigravity|cursor|all` (installing `plugin/` to `~/.gemini/config/plugins/fullstack-mvp-kit` and copying `plugin-cursor/` to `~/.cursor/plugins/local/fullstack-mvp-kit-cursor` without cross-contamination).
- Previous `cli.mjs` left `bun --cwd` inside workflows under `--pm pnpm`/`npm`, failed to rename `starter_access|refresh|pkce` cookies, and created only `staging` without an initial `main` branch.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `bin/cli.mjs`
- `README.md`

## Implementation Steps

1. Update placeholder replacement in `bin/cli.mjs` so `'starter_app'` -> `<slug>` covers all BFF cookies (`starter_app_access`, `starter_app_refresh`, `starter_app_pkce`, `starter_app_org`, `starter_app_session`) as well as R2 bucket names and package scopes.
2. Complete `--pm pnpm` and `--pm npm` rewrites across all `template/.github/workflows/*.yml` and `template/package.json` so zero `bun` / `bunx` / `setup-bun` commands remain when `pnpm` or `npm` is chosen.
3. Wire `--locale <id|en>` into generated `.env.example`, `apps/api/.env.example`, `apps/web/.env.example`, and `apps/web/.dev.vars.example` (`APP_LOCALE` and `VITE_APP_LOCALE`).
4. Update git initialization on scaffold so both `main` and `staging` branches point to the initial commit (with `HEAD` checked out on `staging`).
5. Add `--target <antigravity|cursor|all>` (defaulting cleanly or prompting interactively) to `install-plugin` and `update-plugin`:
   - `antigravity`: installs/updates `plugin/` + companion `antislop` in `~/.gemini/config/plugins/`.
   - `cursor`: installs/updates `plugin-cursor/` in `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`.
6. Implement `fullstack-mvp sync-infra [target-dir] [--dry-run]`:
   - Detect target project's slug and package manager from `package.json`, preserve target-specific customization markers where applicable, and sync `scripts/setup-*.mjs`, `scripts/lint-*.mjs`, `.githooks/pre-commit`, and `.github/workflows/*.yml` with `--dry-run` diff preview support.
7. Update root `README.md` with accurate documentation for `sync-infra`, `--target`, BFF auth env files (`.dev.vars`), and multi-editor plugin isolation.

## Acceptance Criteria

- [ ] `pnpm` and `npm` scaffolds contain zero `bun` commands in `.github/workflows/*.yml` or `package.json`.
- [ ] Scaffolded projects rename every auth cookie (`<slug>_access|refresh|pkce|org|session`) and initialize both `main` and `staging`.
- [ ] `install-plugin` / `update-plugin --target cursor` installs only `plugin-cursor/`, and `--target antigravity` installs only `plugin/`.
- [ ] `sync-infra --dry-run` and live `sync-infra` preserve `apps/` and `packages/` while updating infra files cleanly.

## Verification

```bash
node bin/cli.mjs --help
node --test tests/cli-smoke.test.mjs
```
