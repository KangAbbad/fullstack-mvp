# Task 04: Decouple Greenfield Skills from Template Stack

- **Wave**: 3
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Refactor the remaining stack-coupled skills in `plugin/skills/` so `fullstack-mvp-kit` is completely stack-agnostic, principle-first, and focused on producing consistent greenfield results inside the Antigravity harness.

## Context & Constraints

- Follow Principle-First SOP Authoring from `plugin/rules/AGENTS.md`: separate explicit invariants, adaptive principles, and labeled illustrative examples (`for example, illustrative only, adapt to the active project`).
- Do NOT hardcode `fullstack-mvp` starter paths (`template/docs/adr/`), template CLI commands (`setup:start`, `setup:staging`, `sync-mcp`), or fixed stack names (`TanStack Start`, `Hono`, `Drizzle`, `Cloudflare Workers`, `Hyperdrive`, `R2`, `Supabase`) as mandatory requirements.
- `mvp-bootstrap` should discover the active project's stack, package manager, environment layout, and setup scripts from the workspace (rather than assuming one fixed boilerplate).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/backend-data-standards/SKILL.md`
- `plugin/skills/code-standard/SKILL.md`
- `plugin/skills/code-standard/REFERENCE.md`
- `plugin/skills/strategy-handoff-breakdown/SKILL.md`
- `plugin/skills/api-test-collection/SKILL.md`

## Implementation Steps

1. Refactor `plugin/skills/mvp-bootstrap/SKILL.md` into a stack-agnostic greenfield MVP orchestrator:
   - Replace hardcoded `setup:start`, `setup:staging`, `sync-mcp`, `apps/api/.dev.vars`, and Cloudflare/Supabase specifics with workspace inspection (read `package.json`, `.env.example`, or project docs to discover available setup/dev scripts) plus labeled illustrative examples.
2. Refactor `plugin/skills/backend-data-standards/SKILL.md` to express backend, auth, tenant isolation, storage, and pagination invariants in stack-agnostic terms (for example, server-side BFF/session boundaries, tenant isolation policies, presigned object uploads, cursor/offset pagination) with labeled illustrative examples.
3. Refactor `plugin/skills/code-standard/SKILL.md` and `plugin/skills/code-standard/REFERENCE.md` so TypeScript, API contract validation, ORM/query patterns, and UI component structure apply across frameworks rather than assuming Drizzle + Hono + React Router/TanStack specifics.
4. Update `plugin/skills/strategy-handoff-breakdown/SKILL.md` line 65 to remove the `template/docs/adr/` reference.
5. Update `plugin/skills/api-test-collection/SKILL.md` around line 87 to remove the `fullstack-mvp` starter API coupling and use an illustrative contract example instead.

## Acceptance Criteria

- [ ] Zero references to `template/`, `mvp-migrate`, `setup:start`, `setup:staging`, or `sync-mcp` remain in `plugin/skills/`.
- [ ] Any remaining framework or vendor examples in the modified skills are explicitly marked as illustrative.
- [ ] `npm run lint:docs` passes with zero AI-slop, domain-leak, or broken-link errors across `plugin/skills/`.

## Verification

```bash
! rg -n "template/|mvp-migrate|setup:start|setup:staging|sync-mcp" plugin/skills/ && npm run lint:docs
```
