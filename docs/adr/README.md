# Architecture Decision Records (ADR)

Dokumen di direktori ini mencatat keputusan arsitektur tingkat monorepo pada `fullstack-mvp`, mencakup distribusi plugin multi-editor, CLI scaffolding, serta sinkronisasi infrastruktur antar proyek turunan. Keputusan runtime aplikasi template dicatat secara terpisah di [template/docs/adr/README.md](../../template/docs/adr/README.md).

## Kapan ADR Monorepo Perlu Dibuat?

Buat ADR baru di sini saat mengambil keputusan yang berdampak pada struktur monorepo, tooling CLI (`bin/cli.mjs`), distribusi plugin (`plugin/` dan `plugin-cursor/`), atau pipeline rilis.

## Cara Menambahkan ADR

1. Salin [0000-template.md](./0000-template.md) dengan nomor urut berikutnya (`0002-judul-singkat.md`).
2. Isi setiap bagian secara ringkas dan berbasis prinsip tanpa filler.
3. Daftarkan ADR baru pada tabel indeks di bawah ini.

## Indeks ADR

| No                                                            | Judul                                                            | Status   | Tanggal    |
| ------------------------------------------------------------- | ---------------------------------------------------------------- | -------- | ---------- |
| [0000](./0000-template.md)                                    | Template ADR                                                     | Template | 2026-12-05 |
| [0001](./0001-isolated-multi-editor-plugin-and-sync-infra.md) | Distribusi Plugin Multi-Editor Terisolasi Murni dan `sync-infra` | Accepted | 2026-12-05 |
