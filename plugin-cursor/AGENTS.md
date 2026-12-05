# fullstack-mvp-kit-cursor

Cursor plugin package for [fullstack-mvp](https://github.com/KangAbbad/fullstack-mvp): always-on `.mdc` rules, deterministic `beforeShellExecution` safety hooks, `sessionStart` update check, project MCP config examples, and domain/workflow skills.

## Always-on map

| Concern                                 | Location                         |
| --------------------------------------- | -------------------------------- |
| Strategy-first / ADR / docs-first       | `rules/engineering-workflow.mdc` |
| Staging → main governance & commits     | `rules/git-branch-release.mdc`   |
| Lint / typecheck / test / build gates   | `rules/quality-gates.mdc`        |
| Natural writing & product UI copy       | `rules/writing-product-copy.mdc` |
| Cursor `Task` delegation & `AwaitShell` | `rules/delegation.mdc`           |
| Per-project overlay (placeholders)      | `rules/project-context.mdc`      |
| Shell safety (`beforeShellExecution`)   | `hooks/safety-guard.mjs`         |
| Update notice (`sessionStart`)          | `hooks/check-update.mjs`         |
| MCP example for projects                | `mcp.example.json`               |
| Workflow & domain skills                | `skills/`                        |

## Non-negotiables (short)

1. Plan non-trivial work and wait for explicit approval before editing; link work to GitHub Issues (`Refs #N` on commits, separate `Closes #N` per issue on staging PRs).
2. Prefer `staging` integration; never delete `main`/`staging`; never bulk `git add -A` or `--no-verify`; never run `gh auth switch`.
3. Run the full repository quality gate (`format:check`, `lint`, `lint:tw`, `lint:docs`, `typecheck`, `test`, `build`) before commit/PR.
4. Delegate parallel-safe work to Cursor `Task` subagents (`generalPurpose`, `explore`, `shell`) with disjoint file ownership and `AwaitShell`; do not poll in a loop.
5. Prefer project MCP servers; never run unprofiled mutating `wrangler` commands.

Replace placeholders in `rules/project-context.mdc` (`PROJECT_NAME`, `__PACKAGE_MANAGER__`, `__SHADCN_PRESET__`, MCP server names) per consuming repository.
