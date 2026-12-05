# Task 16: Interactive `ask_question` Pre-Flight Quota & Wave Budget Gate in `swarm/SKILL.md`

- **Wave**: 3
- **Depends On**: Task 11
- **Status**: Todo

## Objective

Upgrade the **Pre-Flight Quota & Wave Budget Gate** and **Inter-Wave Re-Check Gate** in `plugin/skills/swarm/SKILL.md` so the coordinator presents structured multiple-choice confirmation cards via Antigravity's built-in `ask_question` tool (similar to `/grill-me`), after printing the live 5h quota and Wave/Model table, instead of asking plain-text numbered questions.

## Context & Constraints

- `plugin/skills/swarm/SKILL.md` is strictly for Antigravity, so using Antigravity's `ask_question` tool is native and isolated (never leak `ask_question` into `plugin-cursor/`).
- Every `ask_question` option list must place the `(Recommended)` choice first, without numbering or an "Other" option (the UI adds both automatically).
- Keep all Principle-First SOP rules intact (no em dashes, no hardcoded stale model versions outside illustrative labels).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/swarm/SKILL.md`

## Implementation Steps

1. Update Section `Pre-Flight Quota & Wave Budget Gate (Before Spawning Workers)` in `plugin/skills/swarm/SKILL.md`:
   - Step 1: Call `swarm{action:"models", all:true}`, read `docs/handoff/.../00-overview.md`, and print the compact Wave/Weight/Tier table plus live 5h quota summary.
   - Step 2: **ALWAYS call `ask_question`** in the same turn (instead of plain-text numbered questions) with 3 structured multiple-choice questions:
     1. **Tier 3 Policy** (`Strict Approval (Recommended)`, `Tier 1 & Tier 2 Only`, `Quality-First`)
     2. **Starting Wave Scope & Dual-Pool Routing** (`Run Wave 1 only with Dual-Pool split (Recommended)`, `Run Waves 1-2 batch`, `Run small 1-2 task sub-batch`)
     3. **Weekly Limit Status** (`Both pools >= 50% remaining (Recommended)`, `Gemini Weekly < 50%`, `Claude/GPT Weekly < 50%`, `Both pools < 50%`)
   - Step 3: Wait for the `ask_question` response before spawning any worker.
2. Update `Inter-Wave & Mid-Swarm Quota Gate (Between Waves)` so when user confirmation is needed before the next wave or on low quota, the coordinator also uses `ask_question` with concrete `(Recommended)` options.

## Acceptance Criteria

- [ ] `plugin/skills/swarm/SKILL.md` mandates `ask_question` for Pre-Flight Quota & Wave Budget confirmation.
- [ ] All `ask_question` examples follow `(Recommended)` first and omit manual numbering / "Other" options.
- [ ] `node scripts/lint-docs.mjs` and `node --test plugin/tests/plugin-integrity.test.mjs` pass.

## Verification

```bash
node scripts/lint-docs.mjs
node --test plugin/tests/plugin-integrity.test.mjs
```
