# Task 09: Auth Sign Up, Forgot Password & Reset Password

- **Wave**: 2
- **Depends On**: Task 01, Task 02
- **Status**: Todo

## Objective

Memperbarui `login.tsx` ke token semantik baru serta melengkapi alur autentikasi dengan halaman **Sign Up (`/signup`)**, **Forgot Password (`/forgot-password`)**, dan **Reset Password (`/reset-password`)** beserta helper Supabase Auth dan validasi Zod-nya.

## Context & Constraints

- Template saat ini hanya menyediakan halaman `/login`, padahal aplikasi SaaS, marketplace, dan portal publik membutuhkan registrasi mandiri dan pemulihan kata sandi.
- Seluruh halaman auth baru harus konsisten dengan layout kartu pada `login.tsx`, memakai token semantik dari Task 01 (tidak boleh ada `bg-due-soft` atau `bg-expense-soft`), dan tidak membocorkan informasi apakah suatu email terdaftar saat forgot password.
- Route tree TanStack Router perlu di-generate ulang (`typecheck` / `generate-routes`) agar `routeTree.gen.ts` tetap sinkron.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/routes/login.tsx`
- `template/apps/web/src/routes/signup.tsx`
- `template/apps/web/src/routes/forgot-password.tsx`
- `template/apps/web/src/routes/reset-password.tsx`
- `template/apps/web/src/lib/auth-client.ts`
- `template/apps/web/src/lib/login.ts`
- `template/apps/web/src/lib/login.test.ts`

## Implementation Steps

1. Tambahkan skema validasi Zod (`signupSchema`, `forgotPasswordSchema`, `resetPasswordSchema`) dan pemetaan error di `template/apps/web/src/lib/login.ts` (atau ekspor bersama `loginSchema`).
2. Tambahkan fungsi `signUp`, `requestPasswordReset`, dan `updatePassword` di `template/apps/web/src/lib/auth-client.ts` menggunakan Supabase Auth SDK.
3. Perbarui `template/apps/web/src/routes/login.tsx` untuk memakai token semantik dari Task 01 (`warning`, `destructive`) dan tambahkan tautan navigasi ke `/signup` dan `/forgot-password`.
4. Buat `signup.tsx`, `forgot-password.tsx`, dan `reset-password.tsx` dengan state loading, validasi field, serta feedback yang jelas.
5. Perbarui `template/apps/web/src/lib/login.test.ts` untuk menguji skema validasi baru.

## Acceptance Criteria

- [ ] `login.tsx` tidak lagi menggunakan kelas `due` atau `expense`.
- [ ] Route `/signup`, `/forgot-password`, dan `/reset-password` dapat dirender dan lolos typecheck TanStack Router.
- [ ] Validasi form auth baru teruji di `login.test.ts`.

## Verification

```bash
cd template && bun run typecheck && bun run test && bun run build
```
