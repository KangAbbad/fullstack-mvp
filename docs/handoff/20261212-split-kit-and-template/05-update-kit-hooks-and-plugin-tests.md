# Task 05: Update Kit Hooks and Verify Plugin Tests

- **Wave**: 3
- **Depends On**: Task 03
- **Status**: Todo

## Objective

Update `plugin/hooks/check-update.mjs` and its tests to point to `KangAbbad/fullstack-mvp-kit`, audit all hooks under `plugin/hooks/` so they work cleanly in arbitrary greenfield projects without template assumptions, and verify `test:plugin` and `eval:guards`.

## Context & Constraints

- `plugin/hooks/check-update.mjs` currently hardcodes `https://raw.githubusercontent.com/KangAbbad/fullstack-mvp/main/plugin/plugin.json`.
- Hooks (`safety-guard.mjs`, `edit-guard.mjs`, `stop-guard.mjs`, `swarm-guard.mjs`) run across any project where Antigravity has `fullstack-mvp-kit` enabled. Rules tied to specific tools (such as `wrangler` or `drizzle-kit`) should guard cleanly when invoked, without crashing or emitting false positives in projects that do not use those tools.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/hooks/check-update.mjs`
- `plugin/hooks/safety-guard.mjs`
- `plugin/hooks/edit-guard.mjs`
- `plugin/hooks/stop-guard.mjs`
- `plugin/hooks/swarm-guard.mjs`
- `plugin/tests/**`

## Implementation Steps

1. Update `DEFAULT_MANIFEST_URL` in `plugin/hooks/check-update.mjs` to `https://raw.githubusercontent.com/KangAbbad/fullstack-mvp-kit/main/plugin/plugin.json`.
2. Audit `safety-guard.mjs`, `edit-guard.mjs`, `stop-guard.mjs`, and `swarm-guard.mjs` for any `fullstack-mvp` repo URLs, `template/` path assumptions, or project-specific file expectations that could misbehave in non-template workspaces; update any found references cleanly.
3. Update `plugin/tests/check-update.test.mjs` and any other `plugin/tests/*.test.mjs` fixtures referencing the old repo URL or removed `mvp-migrate` skill.
4. Run `npm run test:plugin` and `npm run eval:guards`.

## Acceptance Criteria

- [ ] `plugin/hooks/check-update.mjs` points to `KangAbbad/fullstack-mvp-kit`.
- [ ] No hook under `plugin/hooks/` assumes `template/` or `mvp-migrate` exists.
- [ ] `npm run test:plugin` and `npm run eval:guards` pass completely.

## Verification

```bash
npm run test:plugin && npm run eval:guards
```
