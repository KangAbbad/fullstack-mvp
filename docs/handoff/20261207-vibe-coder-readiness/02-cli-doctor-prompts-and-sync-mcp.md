# Task 02: CLI `doctor`, Beginner-Friendly Prompts & `sync-mcp`

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Reduce first-minute CLI friction in `bin/cli.mjs` by adding a `doctor` pre-flight environment check, simplifying interactive scaffold prompts with plain-language defaults for non-programmers, and adding a `sync-mcp` subcommand so users never have to hand-edit `~/.gemini/config/mcp_config.json`.

## Context & Constraints

- Target audience is 90% non-programmer vibe coders. Terms like `shadcn/ui preset code` or `project_ref` should be optional/advanced behind clear defaults, not intimidating upfront blockers.
- Existing non-interactive behavior (`--yes`, `-y`, `--no-global-mcp`, `STARTER_NON_INTERACTIVE=1`, `SHADCN_PRESET`, `SUPABASE_STG_REF`, `SUPABASE_PROD_REF`) MUST remain 100% backward-compatible so CI and `golden-scaffold-e2e.test.mjs` continue passing.
- `sync-infra` file patterns in `bin/cli.mjs` already include `scripts/setup-*.mjs`, which Task 05 relies on; keep `sync-infra` behavior intact.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `bin/cli.mjs`
- `tests/cli-smoke.test.mjs`
- `README.md`

## Implementation Steps

1. Add `doctor` subcommand (`fullstack-mvp doctor` and a lightweight non-blocking pre-flight summary during interactive scaffold):
   - Check `node` (`>= 22`), active package manager (`bun`/`pnpm`/`npm`), `git`, `gh`, `wrangler`, and `agy`.
   - Print a clean `✓` / `!` status table with one-line copy-paste install hints for missing tools.
   - Never block `scaffold` if optional tools (`gh`, `wrangler`, `agy`) are missing; only warn clearly.
2. Simplify interactive prompts in `bin/cli.mjs` (when NOT `--yes` / `STARTER_NON_INTERACTIVE=1` and env overrides are unset):
   - Ask a simple opt-in question first for visual theme customization (default: keep built-in theme `b3Z4MR346a`; only prompt for `shadcn/ui` preset code if user answers `y`).
   - Ask a simple opt-in question for Supabase project IDs (`"Connect Supabase project IDs now? [y/N]"`; skip `stgRef`/`prodRef` prompts when `N`, or show where to find the 20-char ID in Supabase URL when `y`).
   - Keep `shouldRegisterGlobalMcp` defaulting to `y` with plain-language explanation.
3. Add `sync-mcp [target-dir]` subcommand to `bin/cli.mjs`:
   - Reads project slug from `target-dir/package.json` (or current directory if omitted) and `.agents/mcp_config.example.json` / optional `--stg-ref` & `--prod-ref` flags (or interactive prompt if TTY).
   - Updates `~/.gemini/config/mcp_config.json` idempotently using existing `registerGlobalAntigravityMcp` helpers, eliminating any manual JSON editing.
   - Update `printHelp()` and post-scaffold Next Steps to mention `doctor` and `sync-mcp`.
4. Update `tests/cli-smoke.test.mjs` to test:
   - `node bin/cli.mjs --help` includes `doctor` and `sync-mcp`.
   - `node bin/cli.mjs doctor` exits cleanly and prints tool status checks.
   - `node bin/cli.mjs sync-mcp <dir> --stg-ref ...` updates a temp `HOME` `mcp_config.json` cleanly.
   - `--yes` non-interactive scaffold remains unchanged.
5. Update `README.md` CLI usage and subcommand table to document `doctor` and `sync-mcp` concisely.

## Acceptance Criteria

- [ ] `fullstack-mvp doctor` checks `node >= 22`, package manager, `git`, `gh`, `wrangler`, and `agy` with clear install hints.
- [ ] Interactive scaffold prompts default cleanly for beginners without breaking `--yes` or env-var automation.
- [ ] `fullstack-mvp sync-mcp` updates `~/.gemini/config/mcp_config.json` without manual JSON editing.
- [ ] `bun run test:cli` and `bun run lint:docs` pass.

## Verification

```bash
bun run test:cli && bun run lint:docs
```
