# Task 05: Harden `plugin/hooks/safety-guard.mjs` & Tests

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Close all bypasses and missing guards in `plugin/hooks/safety-guard.mjs`: replace the regex quote-stripper with a state-machine parser, resolve `git -C <dir>`, block pushing to `main` from `HEAD` when on `main`, block `gh pr create` to `main` from feature branches, block `gh pr merge --delete-branch` on `staging -> main`, and block `gh auth switch` in favor of per-process `GH_TOKEN`.

## Context & Constraints

- Current `stripQuotedText` regex allows `echo '"' && git add -A && echo '"'` to swallow `git add -A` as quoted text.
- Global `gh auth switch` caused multi-account race conditions across concurrent workspaces in `babehwash-laundry-beta` sessions `fb60c079` and `63dd5161`.
- Keep `plugin/hooks/safety-guard.mjs` strictly Antigravity-formatted (`decision: 'allow' | 'deny' | 'force_ask'`). Cursor's hook copy will be built cleanly in Wave 3 Task 12.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/hooks/safety-guard.mjs`
- `plugin/tests/safety-guard.test.mjs`

## Implementation Steps

1. Replace `stripQuotedText` in `plugin/hooks/safety-guard.mjs` with a character-by-character state-machine scanner that tracks single quotes, double quotes, backslash escapes, and command separators (`;`, `&&`, `||`, `|`, newline) so an unbalanced quote in one segment cannot mask commands in another.
2. Parse `git -C <dir>` so branch checks (`hasStagingBranch`, current `HEAD` branch) inspect the target repository directory instead of only `cwd`.
3. Add guards for:
   - Bare `git push` or `git push origin HEAD` when the target repo's current `HEAD` is `main` and `staging` exists.
   - `gh pr create` with `--base main` / `-B main` when the head branch (explicit `--head` or current `HEAD`) is not `staging` and not `release-please--*`.
   - `gh pr merge` with `--delete-branch` / `-d` when merging `staging` into `main` (check `--repo` or current branch/PR base via safe pattern or ask/deny).
   - `gh auth switch` (deny with clear guidance to use `GH_TOKEN="$(gh auth token -h github.com -u <owner>)"`).
4. Expand `plugin/tests/safety-guard.test.mjs` with unit tests for every new guard and bypass vector.

## Acceptance Criteria

- [ ] `echo '"' && git add -A && echo '"'` is denied.
- [ ] `git push` while `HEAD` is `main`, `gh pr create --base main` from a feature branch, `gh pr merge --delete-branch` on `staging -> main`, and `gh auth switch` are all blocked or guarded accurately.
- [ ] `node --test plugin/tests/safety-guard.test.mjs` passes 100%.

## Verification

```bash
node --test plugin/tests/safety-guard.test.mjs
```
