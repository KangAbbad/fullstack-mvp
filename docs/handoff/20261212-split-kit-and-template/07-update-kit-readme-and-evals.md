# Task 07: Update Kit `README.md`, `plugin/README.md`, and `evals/`

- **Wave**: 3
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Rewrite root `README.md` and `plugin/README.md` to position `fullstack-mvp-kit` as a standalone Antigravity consistency kit for greenfield projects, and update `evals/skill-cases.mjs` and `evals/README.md` to drop `mvp-migrate` and template-specific assumptions.

## Context & Constraints

- Root `README.md` currently documents CLI scaffolding (`bunx github:KangAbbad/fullstack-mvp`), `template/` files, and boilerplate setup.
- `plugin/README.md` lists `mvp-migrate` on line 88 and references the old repository URL.
- `evals/skill-cases.mjs` contains prompts framing `"You are working in a fullstack-mvp project..."` that should reflect stack-agnostic greenfield projects (or clearly labeled illustrative stack scenarios) and align with the updated skill files from Task 04.
- Follow Natural Writing Style rules enforced by `scripts/lint-docs.mjs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `README.md`
- `plugin/README.md`
- `evals/skill-cases.mjs`
- `evals/README.md`

## Implementation Steps

1. Rewrite `README.md` to document `fullstack-mvp-kit`: purpose (consistent greenfield engineering output in Antigravity), plugin installation via Antigravity / symlink, included rules/hooks/skills, quality gates (`lint:docs`, `test:plugin`, `eval:guards`, `eval:skills`), and an optional mention of `KangAbbad/fullstack-mvp-template` as a separate companion boilerplate.
2. Update `plugin/README.md` to remove `mvp-migrate`, update repository links to `KangAbbad/fullstack-mvp-kit`, and keep skill/hook tables accurate.
3. Update `evals/skill-cases.mjs` and `evals/README.md` so test cases cover greenfield stack-agnostic prompts and verify consistency rules without requiring `template/` or `mvp-migrate`.
4. Run `npm run lint:docs` and `npm run eval:skills`.

## Acceptance Criteria

- [ ] `README.md` and `plugin/README.md` contain zero broken links, zero references to `mvp-migrate`, and zero instructions for running `bin/cli.mjs` from this repo.
- [ ] `evals/skill-cases.mjs` passes `npm run eval:skills`.
- [ ] `npm run lint:docs` passes with zero issues.

## Verification

```bash
npm run lint:docs && npm run eval:skills
```
