---
name: mvp-bootstrap
description: End-to-end orchestrator for bootstrapping a greenfield fullstack web MVP (SaaS, marketplace, portal, internal tool, or dashboard) inside the Antigravity harness. Inspects the active workspace to discover its stack and scripts, then guides discovery, app shell and layout choices, ERD/API/RBAC spec, visual direction and DESIGN.md, infrastructure setup, human-only checklists, /strategy-handoff-breakdown, /swarm parallel execution, and production release.
---

# MVP Bootstrap Workflow

Use this skill when the user starts a new application and wants it built from idea to release (for example, illustrative only, adapt to the active project: a message like `"Ide aplikasi: ..."`). Follow the phases in order. This skill assumes no fixed stack. Discover the stack first, then apply the invariants to whatever the workspace uses.

## Explicit Invariants

- NEVER edit code in Phase 1, and NEVER move past a phase gate without explicit user approval (`discuss-before-edit`).
- NEVER ask for, print, or store secrets (database passwords, tokens, API keys) in chat. Secrets go through the user's own terminal or `stdin`.
- NEVER place server-side credentials in client-exposed environment files or client bundles. Browser code only receives public, non-secret configuration.
- NEVER use long-lived or over-scoped credentials for CI/CD when the provider offers scoped account or project tokens.
- NEVER mutate global tool state to switch identities (for example, a global CLI account switch). Pass a per-process credential instead.
- ALWAYS scan the project's ADR directory for the current highest `NNNN` number before assigning new ADR numbers.
- ALWAYS declare new environment keys in the project's env example file, its typed env loader (if any), and its environment setup doc before presenting a Human-Only Checklist.
- ALWAYS format each Human-Only Checklist item with: status label, exact target file or CLI command, exact official dashboard path and docs link, truthful verification, and one closing completion signal for the whole checklist.
- ALWAYS end Phase 1 by recommending `/strategy-handoff-breakdown` once the specification is approved.
- NEVER replace real UI interaction in browser verification with direct network calls from a script.

## Adaptive Principles

- **Discover before assuming.** Read `package.json` (scripts, workspaces, package manager field), lockfiles, `.env.example` files, project docs (`README`, `docs/`, ADRs, `.agents/rules/`), and framework config files. Build a short stack summary (runtime, web framework, API framework, database and ORM, auth approach, hosting, test and lint scripts) and confirm it with the user before relying on it.
- Choose the app shell, navigation, and device ergonomics from each role's real primary device and the domain, never from a template's default layout.
- Prefer scripts the repo already provides (setup, check, migrate, seed) over dashboard instructions. When no script exists, write explicit manual steps in the project's environment doc.
- Verify third-party and vendor behavior against official documentation before writing code or setup steps.
- Keep the active project's conventions: its lint, format, type, test, and build commands come from `package.json`, not from this skill.
- App types, role names, preset codes, ports, viewports, vendors, and quoted user replies in this skill are illustrative only. Adapt them to the active project.

## Phase 1: Discovery and Specification (Discuss Only: No Code Edits)

1. Inspect the workspace as described above, including existing ADRs, so discovery respects existing decisions.
2. Clarify the idea and boundaries:
   - Core problem, target users, and primary workflows (MVP scope only).
   - **Primary device and ergonomics per role**, evaluated independently from visual theme. Infer and verify whether each role is mobile-first, tablet-first, or desktop-first. Do not default to a desktop sidebar shell for frontline, on-the-go, or public self-service roles. For mobile-first roles, propose thumb-zone navigation, bottom sheets, large touch targets, and one-handed flows. Reserve sidebar layouts for desktop or back-office roles.
   - **Application type and layout.** Read any archetype recorded in project docs as a baseline, then confirm the routing and shell that fit the domain (for example, illustrative only, adapt to the active project: an authenticated workspace shell, a public landing plus authenticated app, or a minimal single-column shell).
   - **Roles and tenancy.** Define role permissions and explicit onboarding paths so a newly signed-up user never lands on a dead-end screen (for example, illustrative only: owner creates an organization, member accepts an invitation, or an invite-only seed for internal tools). Account creation alone must not silently create tenants or roles. See `/backend-data-standards`.
   - **Visual direction and `DESIGN.md` (ask separately from layout).** Confirm whether to keep the project's active design system or tokens or choose new ones. Create a concise `DESIGN.md` at the repo root with palette, typography, surface hierarchy, and domain personality so generated UI never inherits another project's identity.
3. Separate user-facing approval output from technical artifacts:
   - **In chat:** a plain-language business summary (workflows, roles, onboarding paths, device and shell matrix, visual direction) with a `generative_ui` visual (mockup, role and screen table, or flow diagram).
   - **In `docs/`:** cross-cutting ADRs (numbered from `max + 1`), the domain ERD, shared contracts, and API and route specs. Use the validation library and contract layout the project already uses.
4. Once the user approves, recommend `/strategy-handoff-breakdown` to split the work into conflict-free task files under `docs/handoff/{YYYYMMDD}-{title}/`.

## Phase 2: Infrastructure and Human-Only Gate #1

Before building features against a live environment:

1. List the setup and environment scripts that actually exist (from `package.json`, a `scripts/` directory, or project docs). Prefer them. Tell non-programmer users to run credential-bearing scripts in their own terminal so secrets stay out of chat. For example, illustrative only, adapt to the active project: a guided `<pm> run <setup-script>` wizard, a `<pm> run <check-script>` verifier, or a CLI sync command for tool connections.
2. Verify connectivity to the project's tools (hosting, database, and so on) through whichever MCP servers or CLIs the workspace configures.
3. **Env placement.** Map each variable to the file the project's tooling reads (server runtime vars, client build vars, migration tool vars) by reading `.env.example` files and docs. Keep server-side secrets out of anything the client build reads. Pre-fill only non-secret values.
4. For dashboard-only steps, present a **Human-Only Checklist** following the invariants. Typical items (illustrative only, adapt to the active project): create staging and production projects for the chosen database and hosting vendors, authorize their MCP or CLI access, configure auth redirect URLs using the real local origin read from the project's dev server config (never a guessed default port), configure a real mail provider before production because built-in mailers are usually rate limited, and supply the database connection string.
5. **Docs-first third-party integration protocol** (messaging, payments, email, webhooks):
   1. Read the provider's current official documentation before writing code or checklist steps: auth scheme, sandbox versus production credentials, dashboard prerequisites, webhook signature verification, and compatibility with the project's runtime.
   2. Wrap each provider behind a service interface with a safe local fallback (console or dry-run) when credentials are empty.
   3. Declare every new env key before presenting the checklist (required keys uncommented, optional keys commented with their fallback).
6. Apply the project's baseline migration to staging using its migration script or MCP tool, and confirm any storage buckets the spec needs exist.

## Phase 3: Task Breakdown (`/strategy-handoff-breakdown`)

1. Break the approved spec into atomic, wave-ordered task files with disjoint file ownership. Freeze shared contracts, DTOs, and error codes in the first wave before parallel API and web waves depend on them.
2. **Repository, issues, and commit gate.** After the handoff files pass the conflict and semantic audit, follow `/strategy-handoff-breakdown` Step 6 without adding redundant branch prompts:
   - When a remote and the `gh` CLI are ready on the integration branch, commit `docs/handoff/...`, push, create issues, and continue into `/swarm` for its pre-flight quota and wave budget gate. Execute in an isolated git worktree on a new feature branch.
   - When the remote or `gh` is missing, or the target branch differs, ask the user, commit locally on the confirmed branch, and give them the setup steps (an existing repo script if present, otherwise the manual remote and auth flow) to run in their own terminal.

## Phase 4: Parallel Implementation and Live Verification (`/swarm`)

1. Run the `/swarm` pre-flight gate if not yet done, then execute waves in parallel in an isolated worktree branched from the integration branch.
2. Enforce workspace rules: `/code-standard`, `/backend-data-standards`, `antislop` in `during` mode, and any design skill the project uses. Server-side pagination, summary endpoints, tab-scoped fetching, layout-stable loading states, and real data only apply to every project.
3. Run the project's full quality gate using the scripts it defines (format, lint, docs lint, typecheck, test, build). Also run migrations from scratch against a fresh empty database so ordering and DDL never fail on clean environments.
4. Verify in a live browser across desktop, tablet, and mobile viewports, then clean up manual test records:
   - **Readiness first.** Run the project's check script if one exists, and confirm API health, auth session, and database connectivity from the terminal before opening a browser, using the real origin from the project's config.
   - **Real UI end to end.** Test critical flows through actual clicks, forms, uploads, and navigation. Confirm that views after onboarding or mutation show fresh state with no stale cache or `401`/`403`.
   - **Performance and accessibility.** Collect Core Web Vitals traces, an accessibility audit, and network and console error inspection with whichever browser tooling is available.
   - **Evidence and sign-off.** Attach desktop and mobile screenshots and close with a 3 to 5 step User Acceptance Checklist in plain end-user language.

## Phase 5: Production Release and Human-Only Gate #2

1. Merge the feature branch to the integration branch, open a pull request to the production branch, wait for CI, and merge.
2. Present the final **Human-Only Production Checklist** (full guide in the project's environment doc):
   - Prefer the project's own production setup script if one exists, run by the user in their own terminal so secrets travel via `stdin` and never appear in chat or client bundles.
   - Otherwise list each runtime secret and CI secret with its destination, scoped to the narrowest credential type the vendor offers.
   - Include provider-specific cutover steps (live keys, domain and DNS verification, production webhook URLs, production mail provider) verified against official docs.
   - Attach custom domains, create the initial production admin account, and verify production login.
