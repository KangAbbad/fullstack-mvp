# Task 04: Architecture Decision Records (ADR) System

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Membangun sistem **Architecture Decision Records (ADR)** di dalam `template/docs/adr/` lengkap dengan indeks, template ringan, dan 4 ADR baseline yang mendokumentasikan keputusan arsitektur inti starter kit.

## Context & Constraints

- Starter kit ini memiliki sejumlah keputusan arsitektur yang sengaja berbeda dari default umum (misalnya tanpa `service_role` key, SSR cookie bridge, Hyperdrive + modular repository, dan kompresi WebP R2). Tanpa ADR, AI agent maupun developer baru rentan melakukan regresi arsitektur.
- Gunakan format ringkas bergaya MADR/Nygard (`Status`, `Date`, `Context`, `Decision`, `Alternatives Considered`, `Consequences`) agar mudah dibaca dan cepat diperbarui.
- Gunakan gaya penulisan alami, ringkas, dan berbasis prinsip (hindari kalimat filler atau pengulangan).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/docs/adr/README.md`
- `template/docs/adr/0000-template.md`
- `template/docs/adr/0001-auth-es256-jwks-and-rls.md`
- `template/docs/adr/0002-ssr-httponly-cookie-bridge.md`
- `template/docs/adr/0003-hyperdrive-drizzle-modular-repos.md`
- `template/docs/adr/0004-r2-webp-compression-pipeline.md`

## Implementation Steps

1. Buat `template/docs/adr/README.md` berisi penjelasan singkat kapan ADR perlu dibuat (keputusan berdampak luas/mahal untuk dibalik) dan tabel indeks seluruh ADR.
2. Buat `template/docs/adr/0000-template.md` sebagai template baku penulisan ADR baru.
3. Tulis 4 ADR baseline (`Accepted`):
   - `0001`: Verifikasi JWT ES256 JWKS + PostgreSQL RLS tanpa `service_role` key.
   - `0002`: HttpOnly cookie session bridge untuk SSR TanStack Start.
   - `0003`: Cloudflare Hyperdrive + Drizzle modular repositories + in-memory repository untuk isolasi unit test.
   - `0004`: Pipeline upload R2 dengan kompresi lossy WebP (client + server `@cf-wasm/photon`).

## Acceptance Criteria

- [ ] Seluruh 6 file di `template/docs/adr/` tersedia dan tertaut rapi dari `template/docs/adr/README.md`.
- [ ] Setiap ADR baseline menjelaskan konteks, keputusan, alternatif yang dipertimbangkan, dan konsekuensi secara jelas tanpa filler.
- [ ] Format markdown lolos Prettier check di `template`.

## Verification

```bash
cd template && bun run format:check
```
