# 0003: Pemisahan `fullstack-mvp-kit` dan `fullstack-mvp-template`

- **Status**: Accepted
- **Date**: 2026-12-12

## Context

Monorepo `fullstack-mvp` saat ini menyatukan dua produk dengan siklus hidup dan audiens berbeda: perangkat konsistensi harness Antigravity (`plugin/`, `evals/`) serta boilerplate aplikasi beropini (`template/`, `bin/cli.mjs`). Penggabungan ini menimbulkan kopling yang tidak perlu:

- Perubahan pada aturan atau skill plugin memicu rilis dan pemeriksaan pada repositori template, begitu pula sebaliknya.
- `bin/cli.mjs` memasang plugin global ke `~/.gemini/config/plugins/` secara otomatis saat scaffolding proyek, sehingga template ikut mengontrol lingkungan global pengguna.
- Skill `mvp-migrate` memperlebar cakupan pemeliharaan ke skenario migrasi proyek lama di luar kebutuhan utama.
- Asumsi stack di dalam skill kit mengikat perangkat konsistensi ke struktur `template/`.

Keputusan di [ADR 0002](./0002-antigravity-only-plugin-distribution.md) tetap berlaku untuk distribusi khusus Antigravity pada repositori kit.

## Decision

1. **Pemisahan menjadi Dua Repositori Standalone**: `KangAbbad/fullstack-mvp` diganti nama menjadi `KangAbbad/fullstack-mvp-kit` untuk menaungi `plugin/`, `evals/`, dan dokumentasi harness. Bagian `template/` beserta `bin/cli.mjs` diekstrak menjadi repositori independen `KangAbbad/fullstack-mvp-template`. Keduanya tidak memiliki dependensi runtime lintas-repo.
2. **Pertahankan Subfolder `plugin/` (Opsi A)**: `fullstack-mvp-kit` mempertahankan struktur direktori `plugin/` agar jalur instalasi plugin Antigravity tetap terpisah dari skrip pengujian, `evals/`, dan konfigurasi repositori.
3. **Fokus Greenfield Saja**: `mvp-migrate` dipensiunkan. Pengembangan dan pemeliharaan difokuskan pada proyek baru (greenfield).
4. **Nol Instalasi Plugin Otomatis di Template**: `bin/cli.mjs` pada `fullstack-mvp-template` tidak lagi memasang atau memperbarui plugin global. Template hanya mengirimkan konteks minimal spesifik-template di bawah `template/.agents/`.
5. **Skill Kit Bersifat Stack-Agnostic**: Skill di `fullstack-mvp-kit` direfaktor agar dapat digunakan lintas stack tanpa bergantung pada struktur atau paket `template/`.
6. **Siklus Rilis Terpisah**: Masing-masing repositori menjalankan `release-please` dan penomoran versi secara mandiri.

## Alternatives Considered

- **Mempertahankan Monorepo Tunggal**: Tetap mengikat siklus rilis kit dan template, memaksa pengguna template ikut membawa metadata harness, dan menyulitkan penggunaan kit pada stack lain.
- **Meratakan `plugin/` ke Root Repositori (Opsi B)**: Meningkatkan risiko file tooling, `evals/`, dan tes ikut terbawa ke dalam bundel plugin Antigravity serta memaksa perubahan jalur distribusi yang sudah stabil.
- **Tetap Memasang Plugin Global dari Template CLI**: Menciptakan efek samping di luar direktori proyek baru dan mempertahankan kopling tersembunyi ke repositori kit.
- **Mempertahankan `mvp-migrate`**: Menambah beban pengujian dan dokumentasi untuk alur migrasi legacy yang tidak lagi menjadi target produk.

## Consequences

### Positif

- Batas tanggung jawab tegas dengan nol dependensi runtime antara `fullstack-mvp-kit` dan `fullstack-mvp-template`.
- Pembaruan aturan plugin maupun boilerplate aplikasi dapat dirilis secara independen melalui `release-please` masing-masing repositori.
- Footprint `.agents/` di `fullstack-mvp-template` tetap minimal dan tidak mengubah konfigurasi global pengguna.
- Skill dan aturan pada `fullstack-mvp-kit` lebih mudah digunakan ulang pada berbagai proyek greenfield dan stack teknologi.

### Negatif / Trade-off

- Pengguna yang membutuhkan boilerplate aplikasi sekaligus plugin harness harus memasang keduanya secara terpisah.
- Tidak ada lagi satu gerbang CI bersama untuk memeriksa perubahan di kedua repositori sekaligus.
- Proyek eksisting yang sebelumnya mengandalkan `mvp-migrate` tidak lagi mendapatkan dukungan resmi dari kit.
