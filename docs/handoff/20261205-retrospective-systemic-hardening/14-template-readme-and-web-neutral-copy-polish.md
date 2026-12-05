# Task 14: Template README, `.agents/` Cleanup, & Web Neutral Bilingual UI Polish

- **Wave**: 3
- **Depends On**: Task 06, Task 07, Task 08
- **Status**: Todo

## Objective

Align `template/README.md`, `template/.agents/`, and the remaining authenticated web surfaces (`apps/web/src/components/**`, `routes/_app/**`, `lib/me.ts`, `lib/session.ts`) with the locked decisions: domain-neutral copy, bilingual `id`/`en` support, `14px` minimum typography, singular `*List` alignment, and semantic `<button>` elements.

## Context & Constraints

- Decision #5 requires removing hardcoded Indonesian-only strings in favor of `VITE_APP_LOCALE` (`id`/`en`) via `@starter/shared`.
- Decision #6 requires `14px` minimum text size (`ui-ux-standards`), singular `*List` collection naming (`code-standard`), and semantic `<button>` elements instead of clickable `<div>` elements (`antislop` R-39).
- `template/.agents/` should stay clean and editor-agnostic (or properly documented) without leaking Antigravity-only or Cursor-only internals into starter app source.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/README.md`
- `template/.agents/**`
- `template/apps/web/src/components/**`
- `template/apps/web/src/routes/_app/**`
- `template/apps/web/src/routes/_app.tsx`
- `template/apps/web/src/lib/me.ts`
- `template/apps/web/src/lib/me.test.ts`
- `template/apps/web/src/lib/session.ts`
- `template/apps/web/src/lib/session.test.ts`

## Implementation Steps

1. Audit `template/apps/web/src/components/**` and `template/apps/web/src/routes/_app/**`:
   - Replace any body/UI text sizes below `14px` (`text-xs` / `text-[12px]` / `text-[13px]` on body/interactive text) with `14px` (`text-sm`) or larger.
   - Replace any clickable `<div onClick>` with semantic `<button type="button">`.
   - Ensure collection variables follow singular `*List` naming where applicable (`userList`, `memberList`, `auditLogList`).
   - Route user-facing navigation/shell/settings/organization-onboarding copy through `@starter/shared` bilingual messages (`id`/`en`).
2. Update `template/apps/web/src/lib/me.ts`, `me.test.ts`, `session.ts`, and `session.test.ts` so `starter_app_org` and `starter_app.auth.session` storage keys stay cleanly aligned with Task 07 & Task 13.
3. Update `template/README.md` and `template/.agents/rules/project-context.md` + `mcp_config.example.json` to remove any `VITE_SUPABASE_*` references and document `.dev.vars` + multi-editor neutrality cleanly.

## Acceptance Criteria

- [ ] Zero clickable `<div onClick>` elements and zero sub-`14px` body copy in `template/apps/web/src/components/**` and `routes/_app/**`.
- [ ] `template/README.md` reflects BFF auth (`.dev.vars`) and bilingual setup accurately.
- [ ] `bun --cwd template run lint`, `lint:tw`, `typecheck`, `test`, and `build` pass cleanly.

## Verification

```bash
bun --cwd template run lint
bun --cwd template run lint:tw
bun --cwd template run typecheck
bun --cwd template run test
bun --cwd template run build
```
