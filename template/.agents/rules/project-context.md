---
trigger: always_on
---

# **PROJECT_NAME** Project Context

- **Runtime and tooling:** Use `__PACKAGE_MANAGER__` for package management, scripts, and tests, and bind local development servers to `localhost`. Use the repository's existing quality stack (`prettier`, `oxlint`, `lint:tw`, `typecheck`, `test`, `build`).
- **Shadcn preset & UI craft:** Active baseline preset is `__SHADCN_PRESET__` (apply custom presets with `shadcn@latest apply <CODE> --only theme`). Whenever building, styling, or reviewing UI (components, layouts, forms, tables, modals/sheets, buttons, or motion), silently follow the `tactile-design` skill (from the `fullstack-mvp-kit` plugin) alongside `antislop` in `during` mode: remap color and font roles to the active `shadcn/ui` CSS variables/preset (keeping body text >= `14px`) while applying tactile layering, hierarchy, press feedback, calm spacing, and mobile touch targets.
- **Infrastructure bindings (template in `.agents/mcp_config.example.json`; register it in your editor's MCP config — e.g. `~/.gemini/config/mcp_config.json` for Antigravity):**
  - **Cloudflare:** Use `cloudflare-starter-app` MCP server first; CLI fallback requires an explicit `--profile` (never run unprofiled mutating `wrangler` commands).
  - **Supabase:** Use `supabase-starter-app-stg` by default for development and staging; use `supabase-starter-app-prod` strictly for production operations.
- **Env & secrets:** Worker secrets go in `.dev.vars` (local) or `wrangler secret put`; the web client only gets non-secret `VITE_APP_LOCALE`. Never add `VITE_SUPABASE_*`. User-facing copy must be bilingual (`id`/`en`) through `@starter/shared`.
- **Editor neutrality:** Keep this folder editor-agnostic; do not leak Antigravity-only or Cursor-only internals into app source.
- **Database migrations:** Register every new migration in the Drizzle journal (`apps/api/drizzle/meta/_journal.json`) and keep schema/migration tests in sync.
- **MVP Bootstrap & Phase Transitions:**
  - When the user starts brainstorming a new app idea (e.g. `"Ide aplikasi: ..."`), read and follow the `mvp-bootstrap` skill (from the `fullstack-mvp-kit` plugin).
  - After brainstorming and spec alignment are finalized, always conclude by recommending `/strategy-handoff-breakdown` to break the plan into conflict-free parallel task files before coding.
  - After task breakdown under `docs/handoff/` is complete and verified, always conclude by recommending `/swarm` to execute the waves in parallel.
