# Session Handoff Prompt Template

> Text in braces and every line marked `(Illustrative: ...)` are examples only.
> Adapt them to the active project and replace them with real, user-confirmed
> content. Never include secrets, tokens, passwords, or raw stack traces.

```markdown
## Objective

{One or two sentences on what the new session must achieve.}
(Illustrative: "Finish the staging deploy workflow and get CI green.")

## Current Technical State

- Branch or worktree: {name}
- Uncommitted changes: {short summary from `git status`}
- Related issues or PRs: {numbers}
  (Illustrative: "Branch `feat/staging-ci`, two modified workflow files, issue #12.")

## Confirmed Key Points & Locked Decisions

- {Point the user selected in the confirmed handoff checklist.}
  (Illustrative: "Staging uses its own Hyperdrive ID, decided and not to be revisited.")

## Pitfalls / Avoid

- {Dead ends or traps already found, described without secrets or raw traces.}
  (Illustrative: "A user-scoped API token cannot create new Workers.")

## Immediate First Action

{One concrete step to start with.}
(Illustrative: "Run the dry-run deploy and fix the first failure.")
```
