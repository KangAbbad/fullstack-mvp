# Task 08: Anti-Oversight Handoff Template and Deterministic Lint Gate

- **Wave**: 1
- **Depends On**: None
- **Status**: Todo

## Objective

Menerapkan mekanisme anti-lalai deterministik (memisahkan judgment dari enforcement) melalui section wajib pada template overview handoff serta validasi otomatis di `scripts/lint-docs.mjs` agar pemeriksaan ADR dan verifikasi dokumentasi resmi tidak terlewat lagi.

## Context & Constraints

- Aturan teks di `AGENTS.md` bersifat probabilistik dan rawan terlewat ketika konteks percakapan memanjang (attention dilution).
- Untuk mencegah kelalaian berulang, template handoff (`overview-template.md`) perlu menjadi structural forcing function, dan `scripts/lint-docs.mjs` perlu menjalankan gate deterministik yang berjalan di CI maupun sebelum commit.
- Validasi struktural handoff harus berlaku hanya untuk folder handoff mulai tanggal `20261203` ke atas (`YYYYMMDD >= 20261203`) agar folder handoff historis sebelumnya tidak rusak.
- Pastikan perubahan di `plugin/skills/strategy-handoff-breakdown/` dan `scripts/lint-docs.mjs` lolos `node scripts/lint-docs.mjs` dan unit test di `tests/lint-docs.test.mjs`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `plugin/skills/strategy-handoff-breakdown/SKILL.md`
- `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md`
- `scripts/lint-docs.mjs`
- `tests/lint-docs.test.mjs`

## Implementation Steps

1. Di `plugin/skills/strategy-handoff-breakdown/resources/overview-template.md`:
   - Tambahkan section `## ADR Impact Assessment` dengan panduan mengisi nomor ADR baru yang dijadwalkan di Wave 1, atau alasan eksplisit `No ADR required: <alasan>` setelah memeriksa direktori ADR.
   - Tambahkan section `## Official Docs Verified` dengan panduan mencantumkan URL dokumentasi resmi yang sudah dicek beserta tanggal verifikasi, atau `N/A` untuk refactor internal murni.
2. Di `plugin/skills/strategy-handoff-breakdown/SKILL.md`:
   - Pada Step 1 (`Extract Scope and Boundaries`), tambahkan kewajiban memeriksa `docs/adr/` atau `template/docs/adr/` untuk menilai dampak ADR dan memverifikasi referensi dokumentasi resmi terkait.
   - Pada Step 5 (`Verify Before Reporting`), tambahkan verifikasi bahwa `00-overview.md` memuat `ADR Impact Assessment` dan `Official Docs Verified` secara lengkap.
   - Pada Step 6 (`Commit & Push Handoff, GitHub Issues Gate, & Isolated Worktree`), hapus permintaan konfirmasi ulang ketika remote `origin` dan `gh` sudah siap: setiap selesai membuat folder handoff, langsung commit dan push ke `staging`, serta secara paralel buat seluruh GitHub Issues (labels, milestone, assignee, project). Tambahkan juga aturan sinkronisasi otomatis: jika ada revisi isi task, sync GitHub Issue terkait (`gh issue edit`); jika ada penambahan atau pengurangan task, buat issue baru (`gh issue create`) atau tutup issue yang dihapus (`gh issue close`).
3. Di `scripts/lint-docs.mjs`:
   - Tambahkan **ADR Index Integrity Check**: pindai direktori `docs/adr/` dan `template/docs/adr/` (bila ada); setiap file `NNNN-*.md` (selain `0000-template.md` dan `README.md`) wajib terdaftar di `README.md` pada direktori ADR yang sama.
   - Tambahkan **Handoff Overview Structural Check**: untuk setiap `docs/handoff/{YYYYMMDD}-*/00-overview.md` dengan `YYYYMMDD >= 20261203`, wajib memiliki heading `## ADR Impact Assessment` dan `## Official Docs Verified` yang masing-masing memiliki isi non-kosong. Pastikan pengecekan struktural ini dijalankan di luar guard `linksOnly` (karena `docs/handoff/` memakai `linksOnly = true` untuk aturan phrasing).
4. Di `tests/lint-docs.test.mjs`:
   - Tambahkan unit test untuk **ADR Index Integrity Check** (lulus bila sinkron, gagal bila ada file ADR yang belum masuk `README.md`).
   - Tambahkan unit test untuk **Handoff Overview Structural Check** (lulus bila kedua section terisi, gagal bila salah satu hilang atau kosong, serta tetap meloloskan folder handoff historis `< 20261203`).

## Acceptance Criteria

- [ ] `overview-template.md` dan `strategy-handoff-breakdown/SKILL.md` mewajibkan `ADR Impact Assessment` dan `Official Docs Verified`.
- [ ] `strategy-handoff-breakdown/SKILL.md` Step 6 mewajibkan langsung commit, push ke `staging`, dan paralel membuat/sinkronisasi GitHub Issues tanpa konfirmasi ulang saat remote dan `gh` sudah siap.
- [ ] `scripts/lint-docs.mjs` memvalidasi integritas indeks ADR dan struktur overview handoff mulai `20261203`.
- [ ] `tests/lint-docs.test.mjs` menguji kasus lulus dan gagal untuk kedua gate baru tersebut.
- [ ] `node scripts/lint-docs.mjs` dan `npm run test:docs` lulus tanpa error.

## Verification

```bash
node scripts/lint-docs.mjs
npm run test:docs
```
