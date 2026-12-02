# Task 01: App-Agnostic Semantic Theme Tokens

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Mengganti token warna CSS sisa domain keuangan (`--expense-soft`, `--due-soft`, `bg-expense-soft`, `text-expense`, `bg-due-soft`, `text-due`) dengan token semantik yang netral dan app-agnostic (`destructive`, `warning`, `info`, `success`) di seluruh UI primitives `apps/web`.

## Context & Constraints

- Template ini ditujukan untuk berbagai jenis aplikasi (SaaS, marketplace, portal, internal tool), sehingga nama token UI harus mencerminkan makna semantik status (error/destructive, warning, info, success), bukan istilah domain akuntansi.
- Pastikan nilai warna light mode dan dark mode tetap menjaga kontras aksesibilitas yang baik dan konsisten dengan sistem desain `tactile-design`.
- Komponen `Money` boleh tetap menerima prop semantik internalnya, namun kelas CSS yang dipancarkan harus mengarah ke token semantik umum (`text-destructive`, `text-success`, dll.).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/styles/app.css`
- `template/apps/web/src/components/ui/badge.tsx`
- `template/apps/web/src/components/ui/dialog.tsx`
- `template/apps/web/src/components/ui/field.tsx`
- `template/apps/web/src/components/ui/label.tsx`
- `template/apps/web/src/components/ui/money.tsx`
- `template/apps/web/src/components/ui/row-actions.tsx`
- `template/apps/web/src/components/ui/states.tsx`
- `template/apps/web/src/components/ui/ui.test.tsx`
- `template/apps/web/src/components/auth/access.tsx`

## Implementation Steps

1. Definisikan token semantik umum di `template/apps/web/src/styles/app.css` (light, dark, dan `@theme inline`) untuk `destructive`/`destructive-soft`, `warning`/`warning-soft`, `info`/`info-soft`, dan `success`/`success-soft`, lalu hapus token `expense` dan `due`.
2. Perbarui seluruh komponen di daftar Owned Files (`badge.tsx`, `dialog.tsx`, `field.tsx`, `label.tsx`, `money.tsx`, `row-actions.tsx`, `states.tsx`, `access.tsx`) agar menggunakan token semantik baru.
3. Sesuaikan ekspektasi kelas CSS pada `template/apps/web/src/components/ui/ui.test.tsx`.
4. Pastikan tidak ada referensi `expense-soft`, `due-soft`, `text-expense`, atau `text-due` yang tersisa pada file-file tersebut.

## Acceptance Criteria

- [ ] Tidak ada token CSS `expense` atau `due` yang tersisa di `app.css` maupun komponen UI yang dimiliki.
- [ ] Seluruh unit test di `ui.test.tsx` dan check lint/Tailwind/typecheck di `template` lolos tanpa error.

## Verification

```bash
cd template && bun run lint && bun run lint:tw && bun run typecheck && bun run test
```
