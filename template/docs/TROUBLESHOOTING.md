# Troubleshooting

Common issues across local development, staging, and production deployments. For initial setup steps, see [Environment Setup](./ENVIRONMENT_SETUP.md) and [Architecture](./ARCHITECTURE.md).

## 1. CORS Errors (`Access-Control-Allow-Origin` / Preflight Failures)

**Symptoms:** Browser requests to `apps/api` fail with CORS errors or blocked `OPTIONS` preflight responses.

**Cause:** Cross-origin calls to the API with `Authorization` still require an exact `WEB_ORIGIN` allowlist (no `*`). Under the BFF model, the browser should prefer same-origin `/api/...` (service binding / proxy) so CORS is a fallback path only.

**Fix:**

1. Prefer same-origin `/api` from the web app so the BFF injects Bearer; avoid pointing the browser at a cross-origin `VITE_API_URL` for authenticated traffic.
2. If a fallback cross-origin path is still used, check `WEB_ORIGIN` in `apps/api/.dev.vars` (local) or Cloudflare Worker variables (staging/production).
3. Include all active frontend origins as a comma-separated list without trailing slashes, for example:
   `WEB_ORIGIN=http://localhost:3760,http://127.0.0.1:3760`
4. Restart `wrangler dev` after editing `apps/api/.dev.vars`.

## 2. Session Cookie Issues on `localhost`

**Symptoms:** SSR renders an unauthenticated state or redirects to `/login` even though login appeared to succeed, or `POST /api/auth/login` / `GET /api/auth/session` does not show HttpOnly cookies in DevTools.

**Causes & Fixes:**

- **Host mismatch (`localhost` vs `127.0.0.1`):** Browsers treat `localhost` and `127.0.0.1` as different cookie hosts. Open the web app consistently on `localhost` (recommended: `http://localhost:3760`).
- **`Secure` / `__Host-` on HTTP:** Staging/production set `Secure` (and prefer `__Host-`) cookies over HTTPS. Local HTTP should use the non-`__Host-` fallback names and avoid `Secure` when `ENVIRONMENT=development`.
- **Wrong auth surface:** Login must go through same-origin `/api/auth/*` on the web worker. The browser must not call `*.supabase.co/auth` or hold tokens in `localStorage`.
- **Stale session snapshot:** After switching Supabase projects or user accounts, clear browser cookies for `localhost:3760` (access + refresh + org cookies).
- **OAuth / email callback:** Confirm Supabase Redirect URLs include `http://localhost:3760/api/auth/callback` (and the deployed web origin equivalent).

## 3. Cloudflare Hyperdrive Cache & Connection Errors

**Symptoms:**

- Queries return stale rows right after a write or RLS policy change.
- Drizzle or `postgres-js` fails with prepared-statement errors (`prepared statement "..." already exists` or `does not exist`).
- Local API fails to connect to Supabase.

**Fixes:**

- **Disable query caching for RLS-scoped reads:** Hyperdrive caching is unsafe for per-user RLS queries unless explicitly partitioned. Keep Hyperdrive query caching disabled on the Hyperdrive config.
- **Use Session Pooler port `5432` (not `6543`):** Supabase Transaction Pooler (`:6543`) breaks prepared statements used by Drizzle. Use Session Pooler (`:5432`) in both `DATABASE_URL` and `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE`.
- **URL-encode special characters in DB passwords:** Characters like `@`, `#`, `/`, or `?` in the database password break URI parsing. Re-run `setup:staging` or encode the password with `encodeURIComponent(...)`.

## 4. PostgreSQL RLS Denials (`403` or Empty Query Results)

**Symptoms:** Authenticated API calls return `403 Forbidden`, empty arrays, or `new row violates row-level security policy`.

**Checks:**

1. **Token validity & JWKS:** Verify `SUPABASE_URL` on the **API** worker (`apps/api/.dev.vars`) matches `SUPABASE_URL` on the **web** BFF (server-only env / wrangler secrets). Both must point at the same Supabase project so JWKS matches tokens issued by Auth REST. There must be **no** client `VITE_SUPABASE_*`.
2. **Organization context:** Multi-tenant endpoints require an active organization membership (`owner`, `admin`, or `viewer`) and a matching `organizationId` / `x-organization-id` header.
3. **Scoped transaction helper:** Ensure repository methods run inside the API's RLS-aware transaction wrapper so `request.jwt.claims` and `role` are set before queries execute.
4. **Proxy Bearer path:** Confirm the browser hits same-origin `/api/...` so the web proxy injects `Authorization: Bearer` from the HttpOnly access cookie. A missing/expired cookie yields 401 before RLS.
