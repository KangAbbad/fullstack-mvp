# Task 09: Principle-First, Explicit Invariants, and Labeled Examples Audit

- **Wave**: 3
- **Depends On**: Task 04, Task 05, Task 08, Task 10, Task 11
- **Status**: Todo

## Objective

Memperjelas pemisahan antara pernyataan prinsip yang adaptif, aturan eksplisit yang deterministik, dan contoh ilustratif berlabel di `AGENTS.md` serta skill utama agar agent terhindar dari _template overfitting_ (menyalin contoh spesifik secara kaku) maupun ambiguitas aturan implisit.

## Context & Constraints

- Berdasarkan praktik terbaik penulisan SOP AI agent 2025-2026 (_Principle-Governed Scaffolding_):
  1. Aturan yang terlalu implisit membuat agent menebak dan memakai asumsi dari memori lama.
  2. Contoh spesifik yang ditulis tanpa label ilustratif memicu _template overfitting_, di mana agent meniru nama file, teks, atau pola satu aplikasi secara kaku ke domain lain.
  3. Setiap SOP, skill, dan rule harus memisahkan tiga kategori kalimat secara jelas:
     - **Explicit Invariants (`MUST` / `NEVER`):** khusus untuk batas keamanan, kontrak data atau schema, perintah Git atau CLI, dan larangan keras (_negative constraints_).
     - **Adaptive Principles (Goals & Why):** menjelaskan tujuan dan prinsip keputusan agar agent dapat beradaptasi ke domain mana pun.
     - **Labeled Illustrative Examples:** setiap contoh konkret wajib diberi penanda eksplisit _(for example / illustrative only, adapt to the active project)_ agar tidak disalahartikan sebagai nilai tetap.
- Terapkan _No-Op Test_: pangkas kalimat yang berulang agar konteks tetap ringkas dan tidak memicu _attention dilution_.
- Task ini berjalan di Wave 3 sebagai pass audit akhir setelah Task 04, Task 05, Task 08, Task 10, dan Task 11 selesai sehingga bebas konflik kepemilikan file.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/rules/AGENTS.md`
- `plugin/skills/strategy-handoff-breakdown/SKILL.md`
- `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md`
- `plugin/skills/mvp-bootstrap/SKILL.md`
- `plugin/skills/mvp-migrate/SKILL.md`
- `plugin/skills/session-handoff/SKILL.md`
- `plugin/skills/session-handoff/resources/prompt-template.md`

## Implementation Steps

1. Perbarui butir `Principle-First SOP Authoring` di `plugin/rules/AGENTS.md` agar secara tegas menetapkan pemisahan tiga jenis pernyataan:
   - **Explicit Invariants (`MUST` / `NEVER`):** batas keamanan, kontrak data, perintah Git/CLI, dan _negative constraints_.
   - **Adaptive Principles:** tujuan dan alasan di balik keputusan untuk situasi kontekstual.
   - **Labeled Illustrative Examples:** contoh wajib ditandai sebagai ilustrasi yang harus diadaptasi ke proyek aktif untuk mencegah _template overfitting_.
2. Audit `plugin/skills/strategy-handoff-breakdown/SKILL.md` dan `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md` (hasil Task 08 dan Task 11) agar section `ADR Impact Assessment`, `Official Docs Verified`, dan _Cross-Task Conflict Audit_ dinyatakan sebagai prinsip dan invariant lintas proyek, dengan setiap contoh format diberi label ilustratif secara eksplisit.
3. Audit `plugin/skills/mvp-bootstrap/SKILL.md`, `plugin/skills/mvp-migrate/SKILL.md` (hasil Task 04), serta `plugin/skills/session-handoff/SKILL.md` dan `plugin/skills/session-handoff/resources/prompt-template.md` (hasil Task 10) untuk memastikan aturan wajib dinyatakan secara eksplisit (tanpa asumsi tersembunyi), sedangkan contoh domain, perintah, atau teks diberi label ilustratif dan tidak mengikat ke satu aplikasi saja.
4. Terapkan _No-Op Test_ untuk memangkas pengulangan kalimat agar file tetap ringkas, lalu verifikasi dengan `node scripts/lint-docs.mjs` dan `npm run test:plugin`.

## Acceptance Criteria

- [ ] `plugin/rules/AGENTS.md` mendefinisikan pemisahan tegas antara Explicit Invariants, Adaptive Principles, dan Labeled Illustrative Examples.
- [ ] `strategy-handoff-breakdown` (`SKILL.md` dan `overview-template.md`), `mvp-bootstrap/SKILL.md`, `mvp-migrate/SKILL.md`, dan `session-handoff` (`SKILL.md` dan `prompt-template.md`) bebas dari contoh kaku tanpa label dan bebas dari aturan keamanan atau kontrak yang implisit.
- [ ] `node scripts/lint-docs.mjs`, `npm run test:docs`, dan `npm run test:plugin` lulus seluruhnya.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
npm run test:plugin
```
