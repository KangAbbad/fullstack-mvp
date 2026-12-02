# Task 05: Docs & Phrasing Verification Gate (`lint:docs`)

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Membuat skrip verifikasi otomatis (`scripts/lint-docs.mjs`) dan unit test-nya untuk memeriksa setiap perubahan pada dokumentasi, aturan, dan skill agar bebas dari kebocoran domain lama, frasa AI-slop/formulaik, dan tautan relatif yang rusak, lalu mengintegrasikannya ke CI root.

## Context & Constraints

- Setiap perubahan dokumen (`README.md`, `docs/`, `template/docs/`, `plugin/rules/`, `plugin/skills/`) harus melewati gate verifikasi gaya bahasa dan kebersihan referensi.
- Pemeriksaan harus deterministik, cepat (zero external network calls), dan memberikan pesan error yang jelas (nama file, nomor baris, dan alasan pelanggaran).
- Hindari false positive pada code block atau kutipan literal (abaikan isi fenced code blocks saat memeriksa pola gaya bahasa).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `scripts/lint-docs.mjs`
- `tests/lint-docs.test.mjs`
- `package.json`
- `.github/workflows/ci.yml`

## Implementation Steps

1. Buat `scripts/lint-docs.mjs` yang memindai file markdown di `README.md`, `docs/`, `template/docs/`, `plugin/rules/`, dan `plugin/skills/` (kecuali `docs/handoff/` jika bersifat arsip historis, atau periksa tautan saja) untuk:
   - Kebocoran domain lama yang tidak relevan pada template app-agnostic.
   - Pola frasa formulaik/AI-slop yang dilarang (misalnya konstruksi klise berulang atau filler).
   - Validasi tautan markdown lokal (`[label](./path)` / `[label](../path)`) agar target file benar-benar ada.
2. Buat unit test di `tests/lint-docs.test.mjs` yang menguji kasus lolos dan kasus gagal untuk setiap aturan pemeriksaan.
3. Tambahkan script `"lint:docs": "node scripts/lint-docs.mjs"` dan `"test:docs": "node --test tests/lint-docs.test.mjs"` di root `package.json`.
4. Tambahkan langkah eksekusi `npm run lint:docs` dan `npm run test:docs` pada `.github/workflows/ci.yml`.

## Acceptance Criteria

- [ ] `node scripts/lint-docs.mjs` berjalan dan lolos pada kondisi dokumen repo saat ini.
- [ ] `node --test tests/lint-docs.test.mjs` memverifikasi deteksi broken link, domain leak, dan frasa terlarang.
- [ ] Root CI menjalankan gate `lint:docs` secara otomatis.

## Verification

```bash
node scripts/lint-docs.mjs && node --test tests/lint-docs.test.mjs
```
