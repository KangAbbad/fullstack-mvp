# Handoff Overview: {Title}

> Placeholders in braces and every "for example" are illustrative only. Replace
> them with real content for the active project. The three audit sections below
> are required in every handoff.

- **Date**: {YYYY-MM-DD}
- **Goal**: {1-2 sentence summary of the implementation strategy}

## Architecture & Shared Contracts

{Key decisions, conventions, or shared interfaces that all tasks must follow.}

## ADR Impact Assessment

{Check the project's ADR directory first. Either name the new ADR scheduled in Wave 1 (for example, illustrative: `docs/adr/NNNN-{slug}.md` in Task NN), or write `No ADR required: {reason}`.}

## Official Docs Verified

{List each official documentation URL checked with its verification date (YYYY-MM-DD), or write `N/A` for a purely internal refactor.}

## Parallel Execution Plan

### Wave 1 (Start Immediately in Parallel)

- [ ] [01-{task-slug}.md](./01-{task-slug}.md) - {Brief scope}
- [ ] [02-{task-slug}.md](./02-{task-slug}.md) - {Brief scope}

### Wave 2 (After Wave 1)

- [ ] [03-{task-slug}.md](./03-{task-slug}.md) - {Brief scope} (Depends on: `01`, `02`)

## Cross-Task Conflict & Semantic Audit

- **File Ownership:** {Confirm zero overlapping `Owned Files` within the same wave and zero circular dependencies.}
- **Semantic & Shared-Contract Impact:** {Confirm config, schema, placeholder, or environment changes are aligned with dependent scripts, helpers, and tests.}
- **Validator & Intermediate-CI Safety:** {Confirm new checks are not bypassed by existing guards and wave transitions keep CI green.}
- **Downstream Coverage:** {Confirm late-wave audit or integration tasks include all new modules, skills, or files from earlier waves.}
