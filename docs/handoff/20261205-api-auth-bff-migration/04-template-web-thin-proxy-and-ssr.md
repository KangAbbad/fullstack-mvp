# Task 04: Simplify Template Web to Thin UI + SSR + Same-Origin Proxy

- **Wave**: 2
- **Depends On**: Task 01
- **Status**: Todo

## Objective

Menghapus seluruh kode Auth BFF dan `.dev.vars.example` dari `template/apps/web`, lalu memperbarui `proxyToApi` dan `ssr-data.ts` agar meneruskan `Cookie` dan `Set-Cookie` dua arah ke `apps/api` via Service Binding.

## Context & Constraints

- `apps/web` tidak lagi menyimpan `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, maupun `src/server/auth/*`.
- `Response` di Cloudflare Workers bersifat immutable; gunakan `new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers })` dan salin semua nilai `Set-Cookie` memakai `upstream.headers.getSetCookie()` agar multi-cookie tidak hilang.
- Setiap respons `/api/auth/*` atau yang memiliki `Set-Cookie` wajib diset `Cache-Control: private, no-store`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/.dev.vars.example`
- `template/apps/web/.env.example`
- `template/apps/web/src/server/auth/*`
- `template/apps/web/src/routes/api.auth.*.ts`
- `template/apps/web/src/routes/api.$.ts`
- `template/apps/web/src/routeTree.gen.ts`
- `template/apps/web/src/lib/api.ts`
- `template/apps/web/src/lib/api.proxy.test.ts`
- `template/apps/web/src/lib/ssr-data.ts`
- `template/apps/web/src/vite-env.d.ts`

## Implementation Steps

1. Hapus `template/apps/web/.dev.vars.example`, seluruh folder `template/apps/web/src/server/auth/`, dan seluruh file `template/apps/web/src/routes/api.auth.*.ts`.
2. Perbarui `template/apps/web/src/lib/api.ts` dan `template/apps/web/src/routes/api.$.ts` agar meneruskan `Cookie` dari incoming request ke `apps/api` (lewat Service Binding atau `API_ORIGIN`), serta menyalin seluruh `Set-Cookie` dari `apps/api` kembali ke respons client dengan `Cache-Control: private, no-store` bila menyentuh `/api/auth/*` atau terdapat `Set-Cookie`.
3. Perbarui `template/apps/web/src/lib/ssr-data.ts` agar `getSsrBootstrap` memanggil `apps/api` (`/me`) via Service Binding (atau `API_ORIGIN`) dengan meneruskan header `Cookie` incoming request.
4. Perbarui `template/apps/web/.env.example`, `template/apps/web/src/vite-env.d.ts`, regenerate `template/apps/web/src/routeTree.gen.ts` (`tsr generate`), dan perbarui `template/apps/web/src/lib/api.proxy.test.ts`.

## Acceptance Criteria

- [ ] `template/apps/web/.dev.vars.example`, `src/server/auth/*`, dan `src/routes/api.auth.*.ts` sudah tidak ada.
- [ ] `proxyToApi` meneruskan `Cookie` dan menyalin multi-value `Set-Cookie` dari `apps/api` dengan benar.
- [ ] Typecheck dan unit test `apps/web` lulus.

## Verification

```bash
cd template && bun run --filter '@starter/web' typecheck && bun run test -- apps/web/
```
