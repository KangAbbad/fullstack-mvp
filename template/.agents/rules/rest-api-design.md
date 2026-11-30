---
trigger: model_decision
description: Apply when designing, implementing, refactoring, or reviewing REST API endpoints, route handlers, controllers, services, or API contracts across projects.
---

# REST API Design and Endpoint Patterns

- **Resource-first REST contracts:** Use noun-based resource paths and match HTTP method semantics strictly (`GET` read, `POST` create, `PATCH` partial update with explicit omit-vs-null handling, `PUT` full replacement only, `DELETE` remove). Choose delete responses intentionally (`200` with a lightweight confirmation body when clients display server messages, or `204` when intentionally empty).
- **Consistent payloads and errors:** Use meaningful HTTP status codes, consistent `camelCase` field naming (unless an existing contract dictates otherwise), stable response envelopes, and structured error contracts. Never leak raw database schemas or sensitive/internal fields; shape responses for client needs via explicit DTO projection.
- **Layered separation:** Respect the repository's established layering while always keeping database queries isolated in repositories executed under RLS and validating all inputs at the route boundary with Zod. For new backends (or repositories that use a service layer), keep route handlers mount-only (`Route -> Service -> Repository`) and orchestrate auth, validation, caching, and business rules in services.
- **Identifier priority and contract parity:** When a resource has a natural public identifier (`slug`, then `code`, `symbol`, or `number`), prefer it in public API contracts before falling back to internal database `id`s, resolving to internal UUIDs server-side once when needed. Keep request/response API schemas and frontend form schemas strictly aligned on the identifier type sent and received.
- **Integrity and collections:** Support pagination, filtering, and sorting on collection endpoints, invalidate list/detail caches on mutations, guard global master records from unintended mutations, and apply optimistic locking (`If-Match`/`version`), `Idempotency-Key` for financial/critical mutations, and correlation ID tracing where appropriate.
