---
trigger: always_on
description: Always use Fullstack MVP Kit swarm capability-tier model routing and explicit model selection instead of built-in native_swarm defaults.
---

# Swarm Model Routing Policy

Whenever running a swarm (including when the user invokes `/swarm`), follow the Fullstack MVP Kit `skills/swarm/SKILL.md` rather than Antigravity's built-in `native_swarm` defaults:

- **Load the plugin skill first (MUST):** Read this plugin's `skills/swarm/SKILL.md` instead of the built-in `native_swarm/SKILL.md`.
- **Discover live models and quota before spawning (MUST):** Run `swarm{action:"models", all:true}` and `node <plugin-root>/scripts/check-swarm-quota.mjs --json` before spawning workers. Never hardcode model IDs or skip quota checks.
- **Always pass explicit `model` on every `swarm{action:"add"}` (MUST):** NEVER omit `model` (enforced deterministically by `hooks/swarm-guard.mjs`). Map each worker to an exact live model ID by workload weight:
  - **Tier 1 (Fast / Economy, `Low` / `Medium`):** `monitor`, lookups, codebase search, docs, formatting, boilerplate, routine scoped edits, and simple unit tests. Heavy models (`high`, `xhigh`, or Tier 3) are blocked on `monitor` by `hooks/swarm-guard.mjs`.
  - **Tier 2 (Standard Engineering, `High` / `XHigh` or mid-tier partner model):** bounded multi-file implementation, API/UI CRUD, refactoring, `verifier`, and directed debugging.
  - **Tier 3 (Frontier / High-Judgment, `Low` / `Medium` by default):** irreversible architecture, DB+RLS, security, atomic transactions, complex multi-state UX, or escalating after Tier 2 gets stuck. **Requires explicit user approval** (enforced by `force_ask` in `hooks/swarm-guard.mjs`).
- **Re-route on reuse (MUST):** Before assigning a new task of different complexity to a `waiting` worker, switch its model with `swarm{action:"model", ...}`.
- **Reactive coordinator (MUST):** NEVER call `swarm_wait` (blocked by `hooks/swarm-guard.mjs`). Brief workers, report each worker's model and effort tier to the user, and end your turn so the system wakes you automatically.
