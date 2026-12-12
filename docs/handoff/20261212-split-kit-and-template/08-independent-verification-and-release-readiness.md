# Task 08: Independent End-to-End Verification and Release Readiness

- **Wave**: 4
- **Depends On**: Task 02, Task 04, Task 05, Task 06, Task 07
- **Status**: Todo

## Objective

Verify that `fullstack-mvp-kit` and `fullstack-mvp-template` operate 100% independently end-to-end: run all quality gates in `fullstack-mvp-kit`, scaffold and build a fresh app from `fullstack-mvp-template` in an isolated directory without installing any plugins, and confirm CI + `release-please` readiness on both repos.

## Context & Constraints

- This is a verification-only task; if any defect is found, fix it in the owning task's file scope before merging the PR.
- Merge Task 03 and Tasks 04–07 to `staging` together in one PR, referencing `Closes #N` for every completed task issue and umbrella issue in the PR body.

## Owned Files

Verification-only (no dedicated source files; only patch regressions within the owning task's scope if uncovered during verification).

## Implementation Steps

1. In `fullstack-mvp-kit`, run the full quality suite: `lint:docs`, `test:docs`, `test:plugin`, `eval:guards`, `eval:skills`, `tests/cross-layer-contract.test.mjs`, and `tests/editor-isolation.test.mjs`.
2. Verify `plugin/hooks/check-update.mjs` resolves against `KangAbbad/fullstack-mvp-kit` and local Antigravity symlink `~/.gemini/config/plugins/fullstack-mvp-kit` loads cleanly.
3. In a clean temp directory outside both repos (for example `/tmp/verify-template-app`), run the `fullstack-mvp-template` CLI scaffold (`node ../fullstack-mvp-template/bin/cli.mjs /tmp/verify-template-app --pm bun`), confirm zero global plugins are installed or modified, and run `bun run format:check && bun run lint && bun run typecheck && bun run test && bun run build` inside the scaffolded app. Clean up `/tmp/verify-template-app` afterward.
4. Open the PR to `staging` in `fullstack-mvp-kit` listing `Closes #N` for every completed issue, confirm all CI checks pass, merge with `--delete-branch`, verify all linked issues close, and confirm `release-please` config is clean in both repositories.

## Acceptance Criteria

- [ ] Every test, lint, contract, and eval command in `fullstack-mvp-kit` passes after final edits.
- [ ] Scaffolding a fresh app from `fullstack-mvp-template` succeeds without touching `~/.gemini/config/plugins/` and passes format, lint, typecheck, unit tests, and build.
- [ ] CI passes on `staging` in both `KangAbbad/fullstack-mvp-kit` and `KangAbbad/fullstack-mvp-template`.

## Verification

```bash
npm run lint:docs && npm run test:docs && npm run test:plugin && npm run eval:guards && npm run eval:skills && node --test tests/cross-layer-contract.test.mjs tests/editor-isolation.test.mjs
```
