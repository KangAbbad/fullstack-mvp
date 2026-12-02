# Task 05: Agent Research Verification Rule in AGENTS.md

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Memperkuat aturan riset di `plugin/rules/AGENTS.md` agar agent selalu memverifikasi asumsi terhadap dokumentasi resmi sebelum memberikan rekomendasi teknis, konfigurasi cloud, izin token, atau alur CI/CD.

## Context & Constraints

- Saat ini butir `Research before settling` di `plugin/rules/AGENTS.md` hanya berbunyi: *"When facing technical constraints, library limitations, or awkward UX behavior, consult official documentation and established patterns before accepting suboptimal defaults or workarounds."*
- Rumusan tersebut terlalu sempit karena hanya aktif ketika menemui kendala/limitasi, sehingga agent berisiko menjawab konfigurasi cloud, token/permissions, auth, atau CI/CD dari memori lama atau asumsi.
- Pastikan perubahan tetap ringkas, memakai bahasa Inggris yang konsisten dengan `AGENTS.md`, dan lolos `node scripts/lint-docs.mjs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/rules/AGENTS.md`

## Implementation Steps

1. Perbarui butir `Research before settling` di `plugin/rules/AGENTS.md` menjadi **Verify assumptions against official docs first**:
   - Wajibkan agent memverifikasi langsung ke dokumentasi resmi (via pencarian web, Context7, atau sumber resmi) sebelum mengusulkan konfigurasi cloud/infra, keamanan, auth, token atau permission scopes, CI/CD, API eksternal, maupun CLI flags.
   - Larang agent mengandalkan asumsi atau memori lama untuk perilaku vendor/platform yang dapat berubah, serta wajibkan mencatat prerequisite dan batasan penting yang ditemukan dari dokumentasi resmi.

## Acceptance Criteria

- [ ] `plugin/rules/AGENTS.md` memuat aturan eksplisit untuk memverifikasi asumsi ke dokumentasi resmi sebelum memberi rekomendasi teknis atau konfigurasi.
- [ ] `node scripts/lint-docs.mjs` dan `npm run test:plugin` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:plugin
```
