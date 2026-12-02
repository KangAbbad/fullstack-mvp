# Session Handoff Prompt Template

> All examples below are illustrative. Adapt every example to the active
> project and replace it with real, user-confirmed content.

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

- {Point the user selected in `ask_question`.}
(Illustrative: "Staging uses its own Hyperdrive ID, decided and not to be revisited.")

## Pitfalls / Avoid

- {Dead ends or traps already found, described without secrets or raw traces.}
(Illustrative: "A user-scoped API token cannot create new Workers.")

## Immediate First Action

{One concrete step to start with.}
(Illustrative: "Run the dry-run deploy and fix the first failure.")
```
