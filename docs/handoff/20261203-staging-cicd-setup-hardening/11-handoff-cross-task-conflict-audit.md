# Task 11: Cross-Task Conflict and Semantic Audit in strategy-handoff-breakdown

- **Wave**: 2
- **Depends On**: Task 08
- **Status**: Todo

## Objective

Memperbarui skill `strategy-handoff-breakdown` agar secara otomatis menjalankan **Cross-Task Conflict & Semantic Audit** sebelum commit, push, dan pembuatan GitHub Issues, sehingga konflik file, kontrak silang, dan jebakan validator atau test terdeteksi sejak tahap breakdown.

## Context & Constraints

- Selama ini Step 5 (`Verify Before Reporting`) hanya memeriksa overlap path `Owned Files` secara permukaan, belum mengaudit konflik semantik antar-task (misalnya perubahan struktur config yang memengaruhi skrip checker lain, guard existing seperti `linksOnly` yang dapat melewati validasi baru, atau task audit di wave akhir yang belum mencakup modul baru dari wave awal).
- Task ini berjalan di Wave 2 setelah Task 08 selesai agar bebas konflik kepemilikan file, lalu hasilnya ikut diaudit oleh Task 09 di Wave 3.
- Semua tambahan SOP harus mengikuti prinsip *Principle-Governed Scaffolding* (prinsip lintas proyek, invariant eksplisit, dan contoh ilustratif berlabel).

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/strategy-handoff-breakdown/SKILL.md`
- `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md`

## Implementation Steps

1. Di `plugin/skills/strategy-handoff-breakdown/SKILL.md` Step 5 (`Verify Before Reporting`), perluas pemeriksaan menjadi **Cross-Task Conflict & Semantic Audit** wajib atas 4 dimensi sebelum commit, push, dan pembuatan GitHub Issues:
   - **File Ownership Matrix:** nol overlap file pada wave yang sama dan nol circular dependency.
   - **Semantic & Shared-Contract Impact:** periksa apakah perubahan config, schema, placeholder, atau env pada satu task memengaruhi skrip, helper, atau test lain di luar `Owned Files` task tersebut; jika iya, masukkan ke task terkait atau urutkan lintas wave.
   - **Validator, Guard & Intermediate-CI Safety:** pastikan aturan atau cek baru tidak terlewati oleh guard existing dan tidak mematahkan test suite antar-wave.
   - **Downstream Audit/Integration Coverage:** pastikan task audit atau integrasi di wave akhir mencakup seluruh modul, skill, atau file baru yang ditambahkan pada wave sebelumnya.
2. Tambahkan instruksi eksplisit bahwa bila ditemukan potensi konflik, agent wajib memperbaiki `Owned Files`, urutan wave, atau langkah task terlebih dahulu sebelum commit, push, dan pembuatan GitHub Issues.
3. Di `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md`, tambahkan ringkasan singkat pada bagian verifikasi agar hasil audit konflik lintas-task terverifikasi sebelum eksekusi.

## Acceptance Criteria

- [ ] `plugin/skills/strategy-handoff-breakdown/SKILL.md` Step 5 mewajibkan **Cross-Task Conflict & Semantic Audit** atas 4 dimensi (file ownership, semantic/shared-contract impact, validator/guard safety, dan downstream coverage) sebelum commit dan push.
- [ ] `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md` selaras tanpa mengikat contoh ke satu proyek tertentu.
- [ ] `node scripts/lint-docs.mjs`, `npm run test:docs`, dan `npm run test:plugin` lulus seluruhnya.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
npm run test:plugin
```
