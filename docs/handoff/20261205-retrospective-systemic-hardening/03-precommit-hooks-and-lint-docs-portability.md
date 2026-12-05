# Task 03: Pre-Commit Hooks, `.prettierignore`/`.gitignore`, & Portable `lint-docs.mjs`

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Eliminate recurring Prettier CI failures and documentation oversights by adding a partial-staging-safe `.githooks/pre-commit` hook to both root and `template/`, copying `lint-docs.mjs` into `template/scripts/`, ignoring `.cursor/`, `.gemini/`, and Playwright artifacts, and strengthening `scripts/lint-docs.mjs`.

## Context & Constraints

- `babehwash-laundry-beta` hit repeated Prettier CI failures until `.githooks/pre-commit` was added, but its `git add -- "${files[@]}"` can accidentally stage unstaged hunks during partial staging. The hook must handle partially-staged files safely (for instance, refuse or stash/warn on mixed-stage files rather than silently staging unstaged edits) and run `node scripts/lint-docs.mjs`.
- `template/scripts/lint-docs.mjs` must work standalone inside generated projects (no `plugin/` directory required when absent).
- Root `scripts/lint-docs.mjs` must enforce `Cross-Task Conflict & Semantic Audit` on handoffs dated `>= 20261205` (keeping `>= 20261203` for earlier handoffs so `20261203-staging-cicd-setup-hardening` stays valid), flag broken root-relative links like `/docs/...` when invalid, and catch reference-brand leaks.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `.githooks/pre-commit`
- `.prettierignore`
- `package.json`
- `scripts/lint-docs.mjs`
- `tests/lint-docs.test.mjs`
- `template/.githooks/pre-commit`
- `template/.gitignore`
- `template/.prettierignore`
- `template/package.json`
- `template/scripts/lint-docs.mjs`

## Implementation Steps

1. Create `.githooks/pre-commit` and `template/.githooks/pre-commit` (executable `chmod +x`) that:
   - Inspect staged files (`ACMR`), check `git diff --name-only` for any staged file that also has unstaged working-tree edits (aborting with a clear message instead of silently staging unstaged changes), run Prettier on staged files, re-stage only clean formatted files, and run `node scripts/lint-docs.mjs` when docs/skills changed.
2. Add `"prepare": "git config core.hooksPath .githooks || true"` to both `package.json` and `template/package.json`, and add `"lint:docs": "node scripts/lint-docs.mjs"` to `template/package.json`.
3. Update `.prettierignore`, `template/.prettierignore`, and `template/.gitignore` to ignore `playwright-report/`, `test-results/`, `.cursor/`, and `.gemini/`.
4. Upgrade `scripts/lint-docs.mjs`, copy/adapt standalone-safe `template/scripts/lint-docs.mjs`, and expand `tests/lint-docs.test.mjs` to test `Cross-Task Conflict & Semantic Audit` (`>= 20261205`), root-slash doc links, and reference-brand leaks.

## Acceptance Criteria

- [ ] Both `.githooks/pre-commit` and `template/.githooks/pre-commit` are executable and do not stage unstaged edits on partially-staged files.
- [ ] `node scripts/lint-docs.mjs` and `node template/scripts/lint-docs.mjs` both pass cleanly.
- [ ] `node --test tests/lint-docs.test.mjs` passes all new and existing assertions.

## Verification

```bash
node --test tests/lint-docs.test.mjs
node scripts/lint-docs.mjs
node template/scripts/lint-docs.mjs
```
