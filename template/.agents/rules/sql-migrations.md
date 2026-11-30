---
trigger: model_decision
description: Apply when writing or reviewing SQL database migrations, table schemas, indexes, triggers, seed scripts, or Row-Level Security (RLS) policies across Supabase or PostgreSQL projects.
---

# SQL Migrations and RLS Hygiene

- **Idempotent, re-run-safe DDL and seeds:** Make migrations safe to re-run by using `IF NOT EXISTS` for tables and indexes, checking `pg_policies`/`pg_trigger` (or safe `DROP ... IF EXISTS` guards) before creating policies/triggers, and using `ON CONFLICT DO NOTHING` (or `ON CONFLICT DO UPDATE ... RETURNING` for atomic counters) on seed and sequence inserts.
- **Standard table and index hygiene:** Include `created_at` and `updated_at` timestamps with `updated_at` triggers on mutable tables, and add indexes on foreign keys. When a table uses soft deletes (`deleted_at`), enforce uniqueness using partial unique indexes (`WHERE deleted_at IS NULL`). Use unique partial indexes on `(scope_id, idempotency_key)` for idempotent financial mutations where applicable.
- **Multi-tenant RLS policies:** Enable Row-Level Security on every table, centralize tenant membership and role checks in reusable RLS helper functions rather than duplicating policy subqueries, and filter deleted rows in read policies on tables that use soft deletes. Scope access to authenticated tenant roles rather than relying on `service_role` keys in runtime API code.
- **Append-only audit tables:** Omit `updated_at` and `deleted_at` on audit/history tables and restrict policies so regular users cannot update or delete historical audit rows.
- **Expand-and-contract schema evolution:** For live staging and production databases, never drop or rename active columns/tables in the same release that changes application code. Add new nullable or defaulted columns first (expand), deploy application code using them, and remove legacy columns only in a subsequent release (contract).
