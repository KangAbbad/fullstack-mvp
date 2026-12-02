# Task 10: Plugin Principle-First SOP, ADR Rule & Docs Gate

- **Wave**: 2
- **Depends On**: Task 04, Task 05
- **Status**: Todo

## Objective

Memperbarui `plugin/rules/AGENTS.md`, `plugin/skills/mvp-bootstrap/SKILL.md`, dan `plugin/skills/mvp-migrate/SKILL.md` untuk mengintegrasikan aturan ADR, gaya penulisan SOP berbasis prinsip (implisit), serta Docs & Phrasing Verification Gate, lalu memperluas `plugin/tests/plugin-integrity.test.mjs`.

## Context & Constraints

- Panduan SOP untuk AI agent harus lebih dominan berbasis prinsip, tujuan, dan invarians agar agent tidak terpaku (_anchoring bias_) pada satu contoh pekerjaan. Aturan deterministik/eksplisit tetap dipertahankan khusus untuk keamanan, kontrak data, dan perintah Git/CLI.
- Sebelum mengubah arsitektur inti, agent wajib memeriksa `docs/adr/` dan mencatat ADR baru untuk keputusan yang berdampak luas atau mahal untuk dibalik.
- Setiap perubahan dokumentasi wajib melewati verifikasi gaya bahasa (`lint:docs` dan self-review terhadap _Natural Writing Style_).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/rules/AGENTS.md`
- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/mvp-migrate/SKILL.md`
- `plugin/tests/plugin-integrity.test.mjs`

## Implementation Steps

1. Perbarui `plugin/rules/AGENTS.md`:
   - Tambahkan aturan **Architecture Decision Records (ADR)** (cek `docs/adr/` sebelum perubahan arsitektur inti; buat ADR hanya untuk keputusan berdampak luas).
   - Tambahkan prinsip **Principle-First SOP Authoring** (utamakan tujuan dan invarians dibanding contoh kaku).
   - Tambahkan **Docs & Phrasing Verification Gate** pada bagian Mandatory Quality Gate.
2. Perbarui `plugin/skills/mvp-bootstrap/SKILL.md` dan `plugin/skills/mvp-migrate/SKILL.md` agar menyertakan pembuatan ADR awal hasil discovery dan menggunakan bahasa berbasis prinsip yang netral.
3. Perbarui `plugin/tests/plugin-integrity.test.mjs` untuk memverifikasi keberadaan bagian ADR dan Docs Verification Gate di `AGENTS.md`.

## Acceptance Criteria

- [ ] `plugin/rules/AGENTS.md` memuat aturan ADR, Principle-First SOP, dan Docs Verification Gate.
- [ ] `mvp-bootstrap` dan `mvp-migrate` mengarahkan pembuatan ADR awal tanpa mengunci agent pada satu jenis aplikasi.
- [ ] `npm run test:plugin` dan `node scripts/lint-docs.mjs` lolos tanpa error.

## Verification

```bash
npm run test:plugin && node scripts/lint-docs.mjs
```
