# Task 07: API Transactional Mailer & Cloudflare Cron Pattern

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menyediakan abstraksi `Mailer` yang ringan dan provider-agnostic (adapter Resend API via `fetch` + console fallback untuk dev/test) serta pola entry point `scheduled()` Cloudflare Workers di `apps/api`.

## Context & Constraints

- Mayoritas MVP segera membutuhkan pengiriman email transaksional dan tugas terjadwal (cron). Pola ini harus siap pakai tanpa menambah dependency berat.
- Karena berjalan di Cloudflare Workers, pengiriman HTTP ke provider email harus menggunakan `fetch` standar (tanpa Node SMTP library).
- Di environment lokal/test tanpa API key, `Mailer` otomatis memakai console/no-op adapter yang terstruktur agar tidak pernah mengirim email sungguhan secara tidak sengaja.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/src/services/mailer.ts`
- `template/apps/api/src/services/mailer.test.ts`
- `template/apps/api/src/scheduled.ts`
- `template/apps/api/src/index.ts`
- `template/apps/api/src/env.ts`
- `template/apps/api/.env.example`

## Implementation Steps

1. Tambahkan variabel environment opsional (`RESEND_API_KEY`, `MAIL_FROM`) di `template/apps/api/src/env.ts` dan dokumentasikan di `template/apps/api/.env.example`.
2. Buat `template/apps/api/src/services/mailer.ts` dengan interface `Mailer` (`send({ to, subject, html, text })`), implementasi `createResendMailer`, `createConsoleMailer`, serta factory `createMailer(env)`.
3. Buat `template/apps/api/src/services/mailer.test.ts` untuk menguji routing adapter (console fallback vs Resend fetch payload dengan mock `fetch`).
4. Buat `template/apps/api/src/scheduled.ts` sebagai handler cron terstruktur dan ekspor `scheduled` bersama `fetch` di `template/apps/api/src/index.ts`.

## Acceptance Criteria

- [ ] `createMailer(env)` otomatis memilih console adapter jika `RESEND_API_KEY` kosong dan Resend adapter jika tersedia.
- [ ] `apps/api/src/index.ts` mengekspor handler `fetch` dan `scheduled` yang kompatibel dengan Cloudflare Workers.
- [ ] Typecheck, unit test, dan build `apps/api` lolos.

## Verification

```bash
cd template && bun run typecheck && bun run test && bun run build
```
