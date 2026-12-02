# Task 03: Backend API Production Hardening & Observability

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Memperkuat kesiapan produksi `apps/api` dengan menambahkan middleware keamanan standar (`secureHeaders`), pelacakan request (`requestId` + structured JSON logging), rate limiting opsional berbasis Cloudflare binding, hook error reporting, dan endpoint readiness `/health/ready`.

## Context & Constraints

- `apps/api` berjalan di Cloudflare Workers (Hono). Semua middleware baru harus ringan dan kompatibel penuh dengan Workers runtime tanpa ketergantungan Node-only API.
- Rate limiting harus bersifat _graceful/optional_ ketika binding tidak dikonfigurasi di environment lokal atau unit test agar tidak memblokir development.
- `GET /health` tetap cepat (liveness), sedangkan `GET /health/ready` melakukan pengecekan koneksi database nyata dan mengembalikan status `503` jika DB tidak tersedia/gagal.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/api/src/app.ts`
- `template/apps/api/src/routes/health.ts`
- `template/apps/api/src/middleware/observability.ts`
- `template/apps/api/src/middleware/rate-limit.ts`
- `template/apps/api/src/app.test.ts`

## Implementation Steps

1. Buat `template/apps/api/src/middleware/observability.ts` yang menerapkan `requestId()` (header `X-Request-Id`), structured JSON access log (`requestId`, `method`, `path`, `status`, `durationMs`), dan helper hook error reporting untuk `app.onError`.
2. Buat `template/apps/api/src/middleware/rate-limit.ts` untuk membaca binding rate limiter opsional dari `c.env` dan mengembalikan `429` dengan format `errorBody` standar jika kuota terlampaui.
3. Pasang `secureHeaders()`, observability middleware, dan rate-limit middleware di `template/apps/api/src/app.ts`.
4. Tambahkan endpoint `GET /health/ready` di `template/apps/api/src/routes/health.ts` untuk memverifikasi konektivitas database.
5. Buat `template/apps/api/src/app.test.ts` untuk menguji header `X-Request-Id`, security headers, `/health`, `/health/ready`, dan perilaku rate-limit middleware.

## Acceptance Criteria

- [ ] Setiap response API menyertakan `X-Request-Id` dan security headers standar.
- [ ] Log request dan error tercetak dalam format JSON terstruktur dengan `requestId`.
- [ ] `/health/ready` mengembalikan `200` saat DB sehat dan `503` saat DB tidak tersedia.
- [ ] Typecheck, test, dan dry-run build `apps/api` lolos.

## Verification

```bash
cd template && bun run typecheck && bun run test && bun run build
```
