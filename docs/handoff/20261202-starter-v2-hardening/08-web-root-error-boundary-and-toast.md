# Task 08: Global Error Boundary, Root Cleanup & Toast System

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Membersihkan sisa domain lama di `routes/__root.tsx`, menghubungkan `<html lang>` ke `DEFAULT_LOCALE`, menambahkan global `errorComponent`, serta membangun sistem notifikasi `Toaster` berbasis Legend State.

## Context & Constraints

- `routes/__root.tsx` saat ini masih memiliki meta description `"Aplikasi keuangan internal __PROJECT_NAME__"` dan `buildEarlyDashboardScript` yang memanggil endpoint `/organizations/:orgId/dashboard?from=...&to=...` secara hardcoded. Keduanya harus dihapus agar starter benar-benar app-agnostic.
- Global `errorComponent` wajib menyediakan tombol aksi pemulihan (coba lagi / kembali ke beranda) dengan gaya UI yang konsisten dan aman dari kebocoran stack trace di production.
- Sistem `Toaster` harus ringan, mendukung varian semantik (`success`, `destructive`, `warning`, `info`), dan tidak menyebabkan layout shift (Zero CLS).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/routes/__root.tsx`
- `template/apps/web/src/components/ui/toast.tsx`
- `template/apps/web/src/components/ui/toast.test.tsx`
- `template/apps/web/src/stores/toast.ts`

## Implementation Steps

1. Buat `template/apps/web/src/stores/toast.ts` berbasis `@legendapp/state` untuk mengelola antrean toast (`toast.success`, `toast.error`, `toast.warning`, `toast.info`, `dismissToast`).
2. Buat `template/apps/web/src/components/ui/toast.tsx` (`Toaster`) menggunakan token semantik dari Task 01 dengan animasi ringan dan dukungan aksesibilitas (`aria-live="polite"`, tombol tutup).
3. Tambahkan unit test di `template/apps/web/src/components/ui/toast.test.tsx`.
4. Perbarui `template/apps/web/src/routes/__root.tsx`:
   - Hapus `buildEarlyDashboardScript` beserta pemanggilannya di `head.scripts`.
   - Ganti meta description menjadi deskripsi aplikasi netral berbasis `__PROJECT_NAME__`.
   - Gunakan `DEFAULT_LOCALE` (diambil bagian bahasanya, mis. `'id'` atau `'en'`) dari `@starter/shared/locale` untuk atribut `<html lang>`.
   - Tambahkan `errorComponent` global dan pasang `<Toaster />` di `RootComponent`.

## Acceptance Criteria

- [ ] Tidak ada referensi `buildEarlyDashboardScript` atau teks `"Aplikasi keuangan internal"` di `__root.tsx`.
- [ ] Global `errorComponent` dan `<Toaster />` terpasang di root route.
- [ ] Seluruh check lint, typecheck, test, dan build di `template` lolos.

## Verification

```bash
cd template && bun run lint && bun run typecheck && bun run test && bun run build
```
