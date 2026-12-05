# Task 12: Isolated Cursor Plugin Bundle (`plugin-cursor/`) & Legacy Folder Cleanup

- **Wave**: 3
- **Depends On**: Task 05, Task 11
- **Status**: Todo

## Objective

Create the 100% isolated Cursor plugin distribution under `plugin-cursor/` inside the `fullstack-mvp` monorepo (`.cursor-plugin/plugin.json`, `AGENTS.md`, `rules/*.mdc`, hardened `hooks/`, `skills/` native to Cursor `Task` & `AwaitShell`), lock its manifest version in `release-please-config.json`, install the clean copy to `~/.cursor/plugins/local/fullstack-mvp-kit-cursor`, and permanently delete the retired sibling folders `fullstack-mvp-kit` and `fullstack-mvp-kit-cursor`.

## Context & Constraints

- Decision #8 requires strict zero-leakage isolation:
  - `plugin-cursor/` must contain zero Antigravity references (`antigravity`, `.gemini`, `agy `, `invoke_subagent`, `swarm_pane`, `swarm_wait`, `read_board`, `ask_question`, or Antigravity payload fallback comments).
  - Hardened `hooks/safety-guard.mjs` must share the exact same blocking guarantees as `plugin/hooks/safety-guard.mjs` while emitting pure Cursor JSON (`{ permission: 'allow' | 'deny' | 'ask', user_message, agent_message }`) and reading pure Cursor `beforeShellExecution` payloads.
  - `hooks/check-update.mjs` checks `KangAbbad/fullstack-mvp` `main` `.cursor-plugin/plugin.json` (same locked SemVer version) and outputs Cursor `{ additional_context }` without mentioning `agy plugin` or Antigravity paths.
- Only delete `/Users/kangabbad/Documents/MyProject/fullstack-workspace/fullstack-mvp-kit` and `/Users/kangabbad/Documents/MyProject/fullstack-workspace/fullstack-mvp-kit-cursor` **after** verifying every rule/skill improvement from both folders is already captured inside `plugin/` and `plugin-cursor/`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin-cursor/**`
- `release-please-config.json`

## Implementation Steps

1. Create `plugin-cursor/.cursor-plugin/plugin.json` matching the current `release-please` version (`0.1.18-beta.2`) and update `release-please-config.json` `extra-files` so `release-please` bumps `plugin-cursor/.cursor-plugin/plugin.json` automatically alongside `package.json` and `plugin/plugin.json`.
2. Build `plugin-cursor/AGENTS.md`, `plugin-cursor/rules/*.mdc` (`project-context.mdc`, `git-branch-release.mdc`, `engineering-workflow.mdc`, `writing-product-copy.mdc`, `delegation.mdc`, `quality-gates.mdc`), `plugin-cursor/mcp.example.json`, `plugin-cursor/assets/logo.svg`, and `plugin-cursor/README.md` with 100% Cursor-native wording (no Antigravity mentions or comparison notes).
3. Build `plugin-cursor/hooks/hooks.json`, `plugin-cursor/hooks/safety-guard.mjs` (all Task 05 guards, pure Cursor `beforeShellExecution` schema), and `plugin-cursor/hooks/check-update.mjs` (pure Cursor `sessionStart` schema).
4. Generate all 14 `plugin-cursor/skills/*/SKILL.md` files aligned with Task 11 decisions (`14px`, singular `*List`, semantic `<button>`, BFF Auth, `ALTER TYPE` rule) and Cursor-native `Task` (`generalPurpose`, `explore`, `shell`) + `AwaitShell` delegation (zero Antigravity terms; mirror structured Pre-Flight confirmation in `plugin-cursor/skills/swarm/SKILL.md` using Cursor's native question flow without Antigravity `ask_question` references).
5. Sync `plugin-cursor/` cleanly to `~/.cursor/plugins/local/fullstack-mvp-kit-cursor` (replacing any stale files), verify zero Antigravity tokens in `plugin-cursor/`, and permanently remove `/Users/kangabbad/Documents/MyProject/fullstack-workspace/fullstack-mvp-kit` and `/Users/kangabbad/Documents/MyProject/fullstack-workspace/fullstack-mvp-kit-cursor`.

## Acceptance Criteria

- [ ] `plugin-cursor/.cursor-plugin/plugin.json` version matches `package.json` and is listed in `release-please-config.json`.
- [ ] `plugin-cursor/` contains zero Antigravity identifiers, paths, or payload fallback code.
- [ ] `~/.cursor/plugins/local/fullstack-mvp-kit-cursor` matches `plugin-cursor/` cleanly.
- [ ] Legacy sibling directories `fullstack-mvp-kit` and `fullstack-mvp-kit-cursor` no longer exist on disk.

## Verification

```bash
node -e "const fs=require('fs'); const p1=JSON.parse(fs.readFileSync('package.json','utf8')).version; const p2=JSON.parse(fs.readFileSync('plugin-cursor/.cursor-plugin/plugin.json','utf8')).version; if(p1!==p2) throw new Error('Version mismatch'); console.log('Matched:', p2);"
```
