# **PROJECT_NAME**

Fullstack web application built on **React 19 + TanStack Start + Hono + Drizzle ORM + Cloudflare Workers (Hyperdrive + R2) + Supabase (Auth & PostgreSQL) + Tailwind CSS v4 + shadcn/ui**.

## Getting Started (Local Development)

Choose one of two local modes:

### Mode A: Local + Remote Staging (Recommended)

> **New to this project?** Start with the 1-page jargon-free [Quickstart Guide](./docs/QUICKSTART.md).

Connects your local web (`http://localhost:3760`) and API (`http://localhost:3761`) servers directly to Supabase Staging so auth, CRUD, and RLS behave like production:

```bash
__PACKAGE_MANAGER__ run setup:start
__PACKAGE_MANAGER__ run dev
```

For individual setup steps (`setup:staging`, `setup:prod`, `setup:check`, `setup:github`, `setup:cloudflare`), see the commands table below or [docs/ENVIRONMENT_SETUP.md](./docs/ENVIRONMENT_SETUP.md).

### Mode B: Local + Docker (Offline)

Runs a local Supabase stack via Docker:

```bash
supabase start
__PACKAGE_MANAGER__ run db:migrate
__PACKAGE_MANAGER__ run dev
```

### Environment & Locale

- **Secrets live in `apps/api/.dev.vars`** locally and in `wrangler secret put` on `apps/api` for staging/production. Supabase keys are read server-side by the API BFF only; the browser and `apps/web` never receive them, so there are no `VITE_SUPABASE_*` variables or `apps/web/.dev.vars`.
- **`apps/web/.env.local`** holds only non-secret Vite variables such as `VITE_APP_LOCALE` (`id` | `en`, default `id`). `apps/api` uses `APP_LOCALE` and `OAUTH_GOOGLE_ENABLED`. User-facing copy comes from `@starter/shared` bilingual messages.

For manual environment variable details, production setup, and Cloudflare/GitHub CLI configuration, see [docs/ENVIRONMENT_SETUP.md](./docs/ENVIRONMENT_SETUP.md).

## Available Commands

| Command                                    | Purpose                                                                            |
| :----------------------------------------- | :--------------------------------------------------------------------------------- |
| `__PACKAGE_MANAGER__ run dev`              | Start web (`:3760`) and API (`:3761`) servers in parallel                          |
| `__PACKAGE_MANAGER__ run dev:web`          | Start only the TanStack Start web app                                              |
| `__PACKAGE_MANAGER__ run dev:api`          | Start only the Hono Cloudflare Worker API                                          |
| `__PACKAGE_MANAGER__ run build`            | Build all workspaces (`web` + `api` dry-run)                                       |
| `__PACKAGE_MANAGER__ run lint`             | Run `oxlint` across the repository                                                 |
| `__PACKAGE_MANAGER__ run lint:tw`          | Run Tailwind utility class checks                                                  |
| `__PACKAGE_MANAGER__ run format:check`     | Verify Prettier formatting                                                         |
| `__PACKAGE_MANAGER__ run typecheck`        | Generate TanStack routes and run `tsc --noEmit`                                    |
| `__PACKAGE_MANAGER__ run test`             | Run Vitest unit tests (isolated via in-memory repository)                          |
| `__PACKAGE_MANAGER__ run test:e2e`         | Run Playwright smoke E2E tests (run `bunx playwright install chromium` once first) |
| `__PACKAGE_MANAGER__ run db:generate`      | Generate Drizzle SQL migrations from schema changes                                |
| `__PACKAGE_MANAGER__ run db:migrate`       | Apply pending Drizzle migrations to the configured database                        |
| `__PACKAGE_MANAGER__ run db:seed`          | Run the database seed script                                                       |
| `__PACKAGE_MANAGER__ run setup:start`      | Recommended guided setup wizard for GitHub, Cloudflare, and local/staging env      |
| `__PACKAGE_MANAGER__ run setup:staging`    | Interactive setup for local env, Hyperdrive, R2, and optional staging secrets      |
| `__PACKAGE_MANAGER__ run setup:prod`       | Configure Cloudflare Worker and GitHub Actions production secrets                  |
| `__PACKAGE_MANAGER__ run setup:check`      | Read-only check of local environment readiness                                     |
| `__PACKAGE_MANAGER__ run setup:github`     | Configure GitHub SSH, remote, and `main`/`staging` branch protection               |
| `__PACKAGE_MANAGER__ run setup:cloudflare` | Configure Wrangler multi-account auth profile                                      |

## Included Features & Patterns

- **Authentication & Recovery:** `/login`, `/signup`, `/forgot-password`, and `/reset-password` backed by Supabase Auth (`ES256` JWKS) and a same-origin BFF with `HttpOnly` cookies (`starter_app_access`, `starter_app_refresh`, `starter_app_org`); the client keeps only non-secret session metadata under `starter_app.auth.session`.
- **Multi-Tenant Organizations & RBAC:** `owner`, `admin`, and `viewer` roles enforced with PostgreSQL Row-Level Security (RLS).
- **User & Profile Management:** Owner-only user CRUD (`/settings/users`), profile editing with 15 WebP preset avatars + custom R2 avatar uploads (`/profile`), and paginated audit logs (`/settings/audit-logs`).
- **Global Error Boundary & Feedback:** Root `errorComponent`, Legend State `Toaster`, and centralized locale/timezone configuration (`packages/shared/src/locale.ts`).
- **API Production Hardening:** `secureHeaders()`, `requestId()`, structured JSON logging, optional Cloudflare rate limiting, `/health` + `/health/ready` readiness probe, provider-agnostic `Mailer`, and Cloudflare Cron `scheduled()` entry point.
- **R2 Storage & WebP Compression:** Client-side and server-side (`@cf-wasm/photon`) lossy WebP compression.

## CI/CD & Security

GitHub Actions workflows in `.github/workflows/` share `.github/actions/setup-toolchain/action.yml` and pin all third-party actions to 40-character commit SHAs, with `.github/dependabot.yml` configured for weekly `npm` and `github-actions` updates:

- **Parallel CI (`ci.yml`):** Runs lint, typecheck, unit/integration tests, and build in parallel, uploading JUnit test reports as workflow artifacts.
- **Security Scanning (`security.yml`):** Runs `npm audit` (or `pnpm`/`yarn`/`bun` audit), Gitleaks secret scanning, GitHub Dependency Review on PRs, and CodeQL static analysis. Dependency Review and CodeQL are free on public repositories and require GitHub Advanced Security on private repositories.
- **Deployments & Rollback (`deploy-staging.yml`, `deploy.yml`):** Target GitHub Environments (`staging` and `production`). Configure **Required Reviewers** under **Settings > Environments** to gate deployments with manual approvals. Set optional `STAGING_HEALTHCHECK_URL` and `PROD_HEALTHCHECK_URL` environment variables to enable post-deploy `/health/ready` verification with automatic Wrangler rollback on failure.
- **Playwright E2E (`e2e.yml`):** Runs end-to-end tests against staging after `deploy-staging.yml` succeeds (or via `workflow_dispatch`) when `STAGING_WEB_URL` is configured.

## Editor Neutrality

Agent rules in `.agents/` are plain Markdown/JSON and editor-agnostic: Antigravity, Cursor, Claude Code, or any editor can read them. Keep editor-specific internals out of app source. MCP server definitions are templated in `.agents/mcp_config.example.json`; copy it to your editor's MCP config and fill in your own project refs (never commit tokens).

## Documentation

- [Quickstart Guide](./docs/QUICKSTART.md) — 1-page jargon-free guide for first-time setup
- [Environment Setup SOP](./docs/ENVIRONMENT_SETUP.md) — Local, Staging, Cloudflare, GitHub, and Production configuration
- [Architecture Overview](./docs/ARCHITECTURE.md) — Runtime boundaries, SSR cookie bridge, and shared contracts
- [Troubleshooting Guide](./docs/TROUBLESHOOTING.md) — Common fixes for CORS, localhost cookies, Hyperdrive caching, and RLS
- [Architecture Decision Records (ADR)](./docs/adr/README.md) — Baseline decisions and template for recording new architectural choices
