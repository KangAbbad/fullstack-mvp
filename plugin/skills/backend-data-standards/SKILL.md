---
name: backend-data-standards
description: Apply when designing, implementing, or reviewing backend APIs, database schemas, migrations, auth, file storage, or data-fetching architecture across projects.
---

# Backend, Data, and API Standards

- **Code standards:** Follow the active `/code-standard` conventions across shared contracts, modular database repositories, API routes, and frontend services/hooks.
- **Tenant isolation and RBAC:** Enforce tenant/organization-scoped data isolation with Row-Level Security on every table and gate sensitive administrative or audit endpoints strictly to authorized roles.
- **Activity log and auditability:** Record actor identity on all create, update, and delete mutations and persist structured entries to an activity/audit log.
- **Authentication security:** Prefer asymmetric JWT verification (JWKS) paired with an `HttpOnly` session cookie bridge. For Supabase clients, use the new **Publishable Key (`sb_publishable_...`)** (legacy `anon` and `service_role` JWT keys are deprecated in early 2027), and never use `service_role` or secret keys in runtime client/API code.
- **Attachment storage and image hygiene:** Store user uploads in private Cloudflare R2 buckets (not Supabase Storage), enforcing a 2 MB per-file limit, 3 files per record, and `PDF`, `JPG`, `PNG`, `WEBP` formats by default unless a project specifies otherwise. Accept multi-file selections gracefully up to the remaining slot capacity and compress uploaded images to lossy WebP on both client and server.
- **Query efficiency:** Never load unbounded or bulk datasets into the client for in-memory filtering or pagination. Implement server-side pagination, dedicated summary endpoints, and tab-scoped fetching so the client requests only what the user currently views. Cache stable master data with an appropriate stale time, use non-blocking SSR prefetching, and route web-to-API traffic through same-origin service bindings where supported.
- **Real data only:** Never embed sample, mock, or dummy fallback data in production UI or API responses; always represent genuine loading, empty, or error states.
- **Third-party integrations (Docs-First Protocol):** Before implementing any external API (messaging, email, payments, webhooks), consult its current official documentation to verify auth headers, sandbox vs production credentials, webhook signatures, and Cloudflare Workers (`workerd`) compatibility (prefer `fetch()` REST APIs over Node-only SDKs). Wrap the client behind a clean service interface with a safe dry-run/console fallback when credentials are unset, and declare all variables in `.env.example` and `apps/api/src/env.ts`.
