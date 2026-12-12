---
name: backend-data-standards
description: Apply stack-agnostic backend, data, and API architecture standards: tenant isolation, audit logs, server-owned auth sessions, secret boundaries, private object storage, and server-side pagination. Use when designing or reviewing APIs, schemas, migrations, auth, file storage, or data-fetching architecture across projects.
---

# Backend, Data, and API Standards

These standards describe outcomes. Discover how the active project achieves them (framework, database, auth provider, storage vendor) from its workspace and ADRs. Any vendor or framework named below is for example, illustrative only, adapt to the active project.

## Explicit Invariants

- **Tenant isolation:** Scope every tenant-owned row to its tenant and enforce isolation at the data layer (for example, row-level security policies or mandatory tenant predicates in a single query layer), not only in UI code. Gate administrative and audit endpoints to authorized roles.
- **Neutral signup and explicit onboarding:** Creating an account never silently creates an organization or assigns a tenant role. Store roles on a membership record unique per (tenant, user) so one account can hold different roles in different tenants. Read-only endpoints such as "current user" never provision anything. Require explicit onboarding (an owner creating a tenant, or a member accepting an invitation).
- **Auditability:** Record actor identity on every create, update, and delete, and persist structured entries to an audit log.
- **Secret boundary:** Auth provider keys, service credentials, and database URLs live only in the server runtime. Client bundles and client-exposed env files never contain them, and client code never imports server-only SDKs. Never use privileged service or secret keys in code paths reachable from a client request.
- **Server-owned sessions:** Browser sessions are held in `HttpOnly`, `Secure`, `SameSite` cookies issued by the server (a backend-for-frontend boundary). Frontend code forwards cookies and does not store tokens in script-readable storage.
- **Token verification:** Verify tokens server-side against the issuer's published keys or an equivalent trusted mechanism. Prefer asymmetric verification, and prefer the provider's current key type over deprecated legacy keys.
- **Private uploads:** Store user uploads in private object storage and serve them through short-lived signed access. Validate size, count, and type on the server. Defaults when the project does not say otherwise: 2 MB per file, 3 files per record, PDF, JPG, PNG, and WEBP. Accept multi-file selections up to remaining capacity, and compress images before storage.
- **Bounded queries:** Never load unbounded datasets into the client for in-memory filtering or pagination. Paginate on the server, expose dedicated summary endpoints for counts and totals, and fetch only the data for the visible tab or view.
- **Real data only:** Never embed sample, mock, or dummy fallback data in production UI or API responses. Represent genuine loading, empty, and error states.
- **Docs-first integrations:** Before implementing an external API (messaging, email, payments, webhooks), read its current official documentation: auth headers, sandbox versus production credentials, webhook signatures, and compatibility with the project's runtime. Wrap the client behind a service interface with a safe dry-run fallback when credentials are unset, and declare every variable in the env example and the typed env loader if one exists.

## Adaptive Principles

- Follow the active `/code-standard` conventions across shared contracts, repositories, routes, and frontend services.
- Pick the pagination style (cursor or offset) from the access pattern: cursors for large or fast-changing feeds, offsets for small admin tables that need page numbers.
- Cache stable master data with a sensible stale time, prefetch without blocking render, and prefer same-origin routing between web and API so cookies work without cross-site configuration.
- Choose the isolation mechanism, session transport, and storage vendor from the project's ADRs. If none exist, propose one in an ADR before implementing.
- For example, illustrative only, adapt to the active project: a Postgres database with row-level security, an API-owned `/api/auth/*` session boundary, and S3-compatible private buckets with presigned uploads.
