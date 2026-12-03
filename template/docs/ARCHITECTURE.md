# Architecture

This project runs a split Cloudflare Workers architecture backed by Supabase Auth, Supabase PostgreSQL with Row-Level Security (RLS), and Cloudflare R2 for private media storage.

## Request & Data Flow

```mermaid
flowchart LR
  Browser["Browser (React 19)"] -->|"cookie only same-origin"| WebBFF["TanStack Start Web BFF"]
  WebBFF -->|"Auth REST + publishable key server-only"| Auth["Supabase Auth"]
  WebBFF -->|"inject Bearer via /api/$"| Api["Hono API Worker"]
  Api -->|"ES256 JWKS Verify"| Auth
  Api -->|"Pooled SQL (Drizzle)"| Hyperdrive["Cloudflare Hyperdrive"]
  Hyperdrive -->|"Session Pooler :5432"| Pg["Supabase Postgres (RLS)"]
  Api -->|"Private WebP Objects"| R2["Cloudflare R2"]
```

## Runtime Layers

- **Web (`apps/web`):** React 19 and TanStack Start deployed as a Cloudflare Worker (local dev on `:3760`). The web worker is the **BFF**: `/api/auth/*` holds HttpOnly session cookies, and `/api/$` proxies resource calls to the API with Bearer injection. Route loaders prefetch over the same cookie → proxy path. The browser **never** receives access/refresh tokens and **never** bundles `VITE_SUPABASE_*`.
- **API (`apps/api`):** Hono on Cloudflare Workers (local dev on `:3761`). Validates inputs with `zod/v4-mini`, verifies Supabase JWTs via `ES256` JWKS (never `service_role`), and delegates data access to modular Drizzle repositories with in-memory implementations for unit tests. The API is a JWT verifier only — not an OAuth/login client.
- **Shared (`packages/shared`):** Shared Zod schemas, RBAC permission checks (`owner`, `admin`, `viewer`), and environment-driven locale/timezone helpers (`@starter/shared/locale`).

## Auth BFF & Same-Origin Proxy

1. The browser signs in through same-origin `POST /api/auth/login` (and related `/api/auth/*` routes). The web BFF exchanges credentials with Supabase Auth REST using a **server-only** publishable key and sets HttpOnly access + refresh cookies (prefer `__Host-` on HTTPS).
2. UI session state comes from `GET /api/auth/session` and `/me` metadata — **no tokens in JSON or client storage**.
3. Browser and SSR call the API only via same-origin `/api/...` with `credentials: 'same-origin'`. The proxy reads the access cookie, refreshes when near expiry (serialized; refresh tokens are single-use), injects `Authorization: Bearer <access>`, strips upstream `Cookie`, and returns `Cache-Control: private, no-store` on session-touching responses.
4. Every database query executes inside a scoped PostgreSQL transaction that sets `request.jwt.claims` and `role`, enforcing RLS policies per user and organization.

See [ADR 0006](./adr/0006-bff-httponly-auth-session.md) (supersedes the ADR 0002 client→cookie sync bridge).

## Database & Storage

- **Hyperdrive + Drizzle:** Production and staging API workers connect to Supabase Session Pooler (`:5432`) through Cloudflare Hyperdrive. Local development uses `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`.
- **Cloudflare R2:** Uploads are compressed to lossy WebP on the client and validated/stored in a private R2 bucket.

## Related Docs & ADRs

- [Environment Setup](./ENVIRONMENT_SETUP.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)
- [ADR Index](./adr/README.md)
- [ADR 0001 — ES256 JWKS & PostgreSQL RLS](./adr/0001-auth-es256-jwks-and-rls.md)
- [ADR 0002 — SSR HttpOnly Cookie Bridge (superseded)](./adr/0002-ssr-httponly-cookie-bridge.md)
- [ADR 0003 — Hyperdrive & Drizzle Modular Repositories](./adr/0003-hyperdrive-drizzle-modular-repos.md)
- [ADR 0004 — R2 WebP Compression Pipeline](./adr/0004-r2-webp-compression-pipeline.md)
- [ADR 0005 — Cloudflare Staging Env & CI/CD Isolation](./adr/0005-cloudflare-staging-env-and-cicd-isolation.md)
- [ADR 0006 — BFF HttpOnly Auth Session](./adr/0006-bff-httponly-auth-session.md)
