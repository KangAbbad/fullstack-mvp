# Task 06: Jargon-Free `QUICKSTART.md` & Plugin Coaching Refinements

- **Wave**: 2
- **Depends On**: Task 02, Task 03
- **Status**: Todo

## Objective

Create a 1-page, jargon-free `template/docs/QUICKSTART.md` tailored to 90% non-programmer vibe coders, update `template/docs/ENVIRONMENT_SETUP.md` and `template/README.md` to recommend `setup:start` and `sync-mcp`, and refine `plugin/skills/mvp-bootstrap/SKILL.md` and `plugin/skills/swarm/SKILL.md` so AI speaks in plain business terms.

## Context & Constraints

- `node scripts/lint-docs.mjs` enforces Natural Writing Style rules on `template/docs/`, `template/README.md`, and `plugin/skills/`:
  - Avoid `not X, but Y`, `furthermore`, `moreover`, `in addition`, `additionally`, `seamlessly`, `cutting-edge`, etc.
  - Ensure all relative markdown links resolve to existing files.
- Keep all technical invariants intact in `mvp-bootstrap/SKILL.md` and `swarm/SKILL.md` (Auth BFF, no `VITE_SUPABASE_*`, `Account API Token`, `check-swarm-quota.mjs`, Tier 3 `ask_question` gate).
- `plugin/tests/eval-skills.test.mjs` tests skill content/graders; run `bun run test:plugin` after editing skills.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/QUICKSTART.md`
- `template/docs/ENVIRONMENT_SETUP.md`
- `template/README.md`
- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/swarm/SKILL.md`

## Implementation Steps

1. Create `template/docs/QUICKSTART.md` (1 concise page in Indonesian/English-friendly plain language):
   - **Yang Perlu Disiapkan (3 Akun Gratis):** GitHub, Supabase, Cloudflare (plus link langsung ke dashboard masing-masing).
   - **3 Langkah Mulai:** (1) Jalankan `__PACKAGE_MANAGER__ run setup:start` di terminal, (2) Buka folder di Antigravity dan klik _Authenticate_ pada MCP Servers (atau jalankan `sync-mcp` jika menambah `project_ref` belakangan), (3) Jalankan `__PACKAGE_MANAGER__ run dev` dan buka `http://localhost:3760`.
   - **Kalau Ada Kendala:** Ringkasan 3 masalah tersering (port `:5432` vs `:6543`, _Redirect URL_ Supabase, _Confirm email_ di staging) dengan link ke `ENVIRONMENT_SETUP.md` dan `TROUBLESHOOTING.md`.
2. Update `template/docs/ENVIRONMENT_SETUP.md` Section 0 and `template/README.md` to highlight `__PACKAGE_MANAGER__ run setup:start` as the single recommended entry point (keeping `setup:staging`, `setup:prod`, `setup:check`, `setup:github`, `setup:cloudflare` documented as individual commands) and link to `QUICKSTART.md`.
3. Update `plugin/skills/mvp-bootstrap/SKILL.md`:
   - In Phase 2, prefer instructing non-programmer users to run `<pm> run setup:start` (or `<pm> run setup:staging` if Cloudflare/GitHub are already configured) and mention `fullstack-mvp sync-mcp` instead of manual `~/.gemini/config/mcp_config.json` editing.
4. Update `plugin/skills/swarm/SKILL.md`:
   - When presenting the Pre-Flight Quota & Wave Budget Gate (`ask_question`), require AI to label options in plain business terms (e.g., _Cepat (Standar)_, _Hemat Kuota_, _Maksimal (Perlu Izin)_) without exposing raw internal terms like _worktree_ or _dual-pool_ in user-facing choices unless asked.
5. Run `bun run lint:docs && bun run test:plugin` to verify zero phrasing/link violations and passing plugin integrity tests.

## Acceptance Criteria

- [ ] `template/docs/QUICKSTART.md` exists and explains the 3-account, 3-step launch flow without developer jargon.
- [ ] `template/docs/ENVIRONMENT_SETUP.md` and `template/README.md` highlight `setup:start` and `sync-mcp`.
- [ ] `mvp-bootstrap/SKILL.md` and `swarm/SKILL.md` guide AI to use `setup:start`, `sync-mcp`, and plain-language budget choices.
- [ ] `bun run lint:docs && bun run test:plugin` passes cleanly.

## Verification

```bash
bun run lint:docs && bun run test:plugin
```
