# Task 01: Template ADR 0008 & Shared Auth Contracts

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menetapkan keputusan arsitektur baru di `template/docs/adr/0008-api-worker-auth-bff.md` (men-supersede `0006-bff-httponly-auth-session.md`) dan memastikan kontrak di `template/packages/shared/src/auth.ts` siap dipakai oleh `apps/api` dan `apps/web`.

## Context & Constraints

- Sesuai IETF RFC 10017 dan Cloudflare Workers Service Bindings, `apps/api` bertindak sebagai Auth BFF + Resource Server, sedangkan `apps/web` bertindak sebagai thin UI + SSR + same-origin `/api/*` proxy.
- `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` hanya berada di `apps/api`; `apps/web` tidak menyimpan `.dev.vars` maupun rahasia Supabase.
- `apps/web` wajib meneruskan header `Cookie` dan `Set-Cookie` dua arah melalui Service Binding dengan `Cache-Control: private, no-store` pada endpoint sesi.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/adr/0008-api-worker-auth-bff.md`
- `template/docs/adr/0006-bff-httponly-auth-session.md`
- `template/docs/adr/README.md`
- `template/packages/shared/src/auth.ts`
- `template/packages/shared/src/auth.test.ts`

## Implementation Steps

1. Buat `template/docs/adr/0008-api-worker-auth-bff.md` dengan status `Accepted` dan `Supersedes: 0006`, mendokumentasikan pemindahan Auth BFF ke `apps/api`, forwarding `Cookie`/`Set-Cookie` di `apps/web`, serta trade-off Service Binding.
2. Perbarui status `template/docs/adr/0006-bff-httponly-auth-session.md` menjadi `Superseded by 0008` dan tambahkan entri `0008` ke `template/docs/adr/README.md`.
3. Periksa `template/packages/shared/src/auth.ts` dan pastikan schema/tipe auth session, cookie/CSRF error, dan helper rute `/api/auth/*` tetap konsisten untuk dikonsumsi `apps/api` dan `apps/web`.

## Acceptance Criteria

- [ ] `template/docs/adr/0008-api-worker-auth-bff.md` terdokumentasi lengkap dan `0006` bertanda superseded.
- [ ] `template/packages/shared/src/auth.test.ts` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
cd template && bun run --filter '@starter/shared' typecheck && bun run test -- packages/shared/src/auth.test.ts
```
