# Task 01: Record ADR 0003 for Split Kit and Template

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Create ADR `0003-split-kit-and-template.md` and register it in `docs/adr/README.md` to lock the architectural boundary between `fullstack-mvp-kit` and `fullstack-mvp-template` before moving or deleting any files.

## Context & Constraints

- Highest existing ADR in [docs/adr/](../../adr/) is `0002-antigravity-only-plugin-distribution.md`, so the new ADR number must be `0003`.
- Both repositories are 100% standalone with zero cross-repo dependency and greenfield-only focus (`mvp-migrate` is retired).
- `fullstack-mvp-kit` keeps the `plugin/` subfolder structure (Opsi A).
- `fullstack-mvp-template` never auto-installs global plugins and ships only minimal template-specific context under `template/.agents/`.
- `node scripts/lint-docs.mjs` requires every `NNNN-*.md` ADR file to be listed in `docs/adr/README.md` and checks prose against Natural Writing Style rules.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `docs/adr/0003-split-kit-and-template.md`
- `docs/adr/README.md`

## Implementation Steps

1. Read `docs/adr/0000-template.md` and `docs/adr/0002-antigravity-only-plugin-distribution.md` to match the existing ADR format and status conventions.
2. Create `docs/adr/0003-split-kit-and-template.md` documenting:
   - Context: coupling between harness consistency tooling (`plugin/`, `evals/`) and the opinionated app boilerplate (`template/`, `bin/cli.mjs`).
   - Decision: split into two independent repositories (`KangAbbad/fullstack-mvp-kit` renamed from `KangAbbad/fullstack-mvp` keeping `plugin/`, and `KangAbbad/fullstack-mvp-template` extracted as a new repository), drop `mvp-migrate` for greenfield focus, remove plugin installation from the template CLI, and refactor kit skills to be stack-agnostic.
   - Consequences and invariants: zero cross-repo runtime dependency, separate `release-please` lifecycles, and minimal template `.agents/` footprint.
3. Add `0003-split-kit-and-template.md` to the index table/list in `docs/adr/README.md`.

## Acceptance Criteria

- [ ] `docs/adr/0003-split-kit-and-template.md` follows `0000-template.md` and clearly states all four architectural decisions (standalone split, Opsi A, greenfield-only, zero plugin auto-install).
- [ ] `docs/adr/README.md` lists `0003-split-kit-and-template.md`.
- [ ] `npm run lint:docs` and `npm run test:docs` pass with zero issues.

## Verification

```bash
npm run lint:docs && npm run test:docs
```
