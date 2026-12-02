# Task 02: Centralized Locale & Timezone Configuration

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Memusatkan konfigurasi locale (`id-ID`) dan timezone (`Asia/Jakarta`) yang sebelumnya tersebar dan hardcoded ke dalam modul terpusat di `@starter/shared` yang mendukung override melalui environment variable.

## Context & Constraints

- Template harus mudah diadaptasi ke aplikasi berbahasa Indonesia, Inggris, maupun multi-region tanpa harus mencari-cari string `'Asia/Jakarta'` atau `'id-ID'` di banyak file.
- Nilai default tetap kompatibel mundur (`id-ID` dan `Asia/Jakarta`) jika environment variable tidak disetel.
- Fungsi helper harus aman dijalankan di browser (Vite `import.meta.env`), SSR, maupun Cloudflare Workers runtime.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/packages/shared/src/locale.ts`
- `template/packages/shared/src/locale.test.ts`
- `template/packages/shared/src/dates.ts`
- `template/packages/shared/src/dates.test.ts`
- `template/apps/web/src/lib/format.ts`
- `template/apps/web/src/lib/format.test.ts`
- `template/apps/web/src/components/ui/date-picker.tsx`
- `template/apps/web/src/components/ui/date-range-picker.tsx`
- `template/apps/web/src/routes/_app/settings.audit-logs.tsx`
- `template/apps/api/src/repositories/audit-logs/findAuditLogList.ts`

## Implementation Steps

1. Buat `template/packages/shared/src/locale.ts` yang mengekspor `DEFAULT_LOCALE`, `DEFAULT_TIMEZONE`, serta helper resolver (`resolveLocale`, `resolveTimezone`) dengan validasi aman dan fallback.
2. Tambahkan unit test di `template/packages/shared/src/locale.test.ts`.
3. Perbarui `dates.ts`, `format.ts`, `date-picker.tsx`, `date-range-picker.tsx`, `settings.audit-logs.tsx`, dan `findAuditLogList.ts` untuk memakai konstanta/helper dari `@starter/shared/locale` alih-alih string literal hardcoded.
4. Perbarui `dates.test.ts` dan `format.test.ts` jika diperlukan untuk memverifikasi dukungan locale/timezone dinamis.

## Acceptance Criteria

- [ ] Tidak ada literal hardcoded `'Asia/Jakarta'` di luar `packages/shared/src/locale.ts` dan test-nya.
- [ ] Seluruh formatter tanggal dan filter audit log menggunakan konfigurasi terpusat dari `@starter/shared`.
- [ ] Typecheck dan unit test di `template` lolos.

## Verification

```bash
cd template && bun run typecheck && bun run test
```
