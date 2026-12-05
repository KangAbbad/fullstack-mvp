# Task 08: Babehwash Web Thin Proxy, SSR & Code/UI Audit Fixes

- **Wave**: 3
- **Depends On**: Task 03, Task 05
- **Status**: Todo

## Objective

Menyederhanakan `../babehwash-laundry-beta/apps/web` menjadi UI + SSR + same-origin proxy `Cookie`/`Set-Cookie`, sekaligus menutup seluruh pelanggaran `code-standard` dan `ui-ux-standards` di `apps/web` dan `packages/shared`.

## Context & Constraints

- Target repo adalah `../babehwash-laundry-beta`.
- Pengecualian ukuran teks `< 14px` hanya boleh jika secara eksplisit berada di komponen cetak thermal/label (`ThermalReceiptPrint.tsx`, `ProductionLabelPrint.tsx`); seluruh UI layar reguler wajib minimal `14px` (`text-sm`).
- Nama route URL publik (`/nota/:token` bila diperlukan untuk pelanggan) dapat dipertahankan atau disesuaikan, namun route internal `_app` dan komponen wajib memakai identifier bahasa Inggris.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `../babehwash-laundry-beta/apps/web/.dev.vars.example`
- `../babehwash-laundry-beta/apps/web/.env.example`
- `../babehwash-laundry-beta/apps/web/src/server/auth/*`
- `../babehwash-laundry-beta/apps/web/src/routes/api.auth.*.ts`
- `../babehwash-laundry-beta/apps/web/src/routes/api.$.ts`
- `../babehwash-laundry-beta/apps/web/src/routeTree.gen.ts`
- `../babehwash-laundry-beta/apps/web/src/lib/api.ts`
- `../babehwash-laundry-beta/apps/web/src/lib/api.proxy.test.ts`
- `../babehwash-laundry-beta/apps/web/src/lib/ssr-data.ts`
- `../babehwash-laundry-beta/apps/web/src/components/**`
- `../babehwash-laundry-beta/apps/web/src/routes/**`
- `../babehwash-laundry-beta/packages/shared/src/laundry/index.ts`

## Implementation Steps

1. Hapus `apps/web/.dev.vars.example`, `apps/web/src/server/auth/*`, dan `apps/web/src/routes/api.auth.*.ts`.
2. Perbarui `apps/web/src/lib/api.ts`, `apps/web/src/routes/api.$.ts`, `apps/web/src/lib/ssr-data.ts`, dan `apps/web/src/lib/api.proxy.test.ts` untuk forwarding `Cookie`/`Set-Cookie` dua arah via Service Binding.
3. Hapus barrel `index.ts` di `apps/web/src/components/pos/index.ts`, `apps/web/src/components/production/index.ts`, dan `packages/shared/src/laundry/index.ts`, lalu ubah seluruh import ke file langsung.
4. Ganti penamaan fungsi internal berawalan `handle*` di `apps/web/src/routes/` dan `apps/web/src/components/` menjadi nama aksi langsung (mis. `submitForm`, `completeStage`, `startTask`, `signOut`).
5. Tingkatkan kelas teks UI reguler yang memakai `text-[11px]` / `text-xs` (seperti `mobile-bottom-nav.tsx`, `OrdersListPage.tsx`, `VoidApprovalTab.tsx`, `settings.audit-logs.tsx`, `CustomersDirectory.tsx`, `service-recipe-editor.tsx`, dan komponen `ui/`) menjadi minimal `text-sm` (`14px`).
6. Ubah nama file route internal non-Inggris (`_app/produksi.tsx` -> `_app/production.tsx`, `_app/kurir.tsx` -> `_app/deliveries.tsx`) serta perbarui link navigasi terkait, lalu jalankan `tsr generate`.

## Acceptance Criteria

- [ ] `apps/web/.dev.vars.example`, `src/server/auth/*`, dan `src/routes/api.auth.*.ts` terhapus.
- [ ] Tidak ada barrel `index.ts` dan tidak ada fungsi internal `handle*` di `apps/web/src/`.
- [ ] Seluruh teks UI reguler berukuran minimal `14px` (`text-sm`).

## Verification

```bash
cd ../babehwash-laundry-beta && bun run lint && bun run lint:tw && bun run typecheck && bun run test -- apps/web/
```
