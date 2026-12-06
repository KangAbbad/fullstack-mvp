# 0010: Keamanan Supply-Chain CI/CD, GitHub Environments, dan Rollback Otomatis

- **Status**: Accepted
- **Date**: 2026-12-06

## Context

ADR [0005](./0005-cloudflare-staging-env-and-cicd-isolation.md) telah memisahkan environment Wrangler antara production dan staging. Namun, workflow GitHub Actions pada template masih memiliki beberapa celah operasional dan keamanan supply-chain:

- Referensi action pihak ketiga masih menggunakan tag bergerak (`@v4`, `@v2`) sehingga rentan terhadap perubahan tag upstream.
- Workflow belum seluruhnya menerapkan `GITHUB_TOKEN` least-privilege, batas waktu eksplisit (`timeout-minutes`), dan `concurrency` guard untuk membatalkan run lama pada branch yang sama.
- Setup toolchain (`bun`, caching dependensi) masih diduplikasi di tiap workflow, sementara job CI berjalan berurutan tanpa pemisahan paralel untuk static checks, integration/RLS tests, dan build.
- Deployment `staging` dan `production` belum terikat ke GitHub Environments untuk pembatasan branch, isolasi secret per environment, dan required reviewers sebelum rilis production.
- Belum ada verifikasi kesehatan pasca-deployment (`healthcheck`) maupun mekanisme rollback otomatis ketika deployment baru gagal merespons.

## Decision

- **Immutable Commit SHA Pinning & Dependabot**: Seluruh third-party GitHub Actions wajib di-pin ke commit SHA 40 karakter yang immutable (disertai komentar versi untuk keterbacaan), dan pembaruan versinya dikelola otomatis melalui `.github/dependabot.yml`.
- **Least-Privilege Token, Timeout, dan Concurrency**: Setiap workflow mendeklarasikan `permissions` minimal pada level workflow atau job, menyetel `timeout-minutes` eksplisit untuk mencegah job menggantung, serta menggunakan `concurrency` guard (`cancel-in-progress: true` untuk PR/CI dan antrean teratur untuk deployment).
- **Composite Toolchain Action & Paralelisasi CI**: Setup Bun dan caching dependensi (`~/.bun/install/cache`) dikonsolidasikan ke dalam composite action bersama. Pipeline CI diparalelkan menjadi job `Static Checks`, `Integration & RLS Tests`, dan `Build` dengan unggahan artefak laporan JUnit dan coverage.
- **GitHub Environments (`staging` dan `production`)**: Workflow deployment mengikat job ke GitHub Environment `staging` dan `production` untuk menegakkan pembatasan branch, mengisolasi secret per environment, serta mewajibkan persetujuan reviewer sebelum deployment ke `production`.
- **Post-Deployment Health Check & Rollback Otomatis**: Setelah deployment selesai, workflow memeriksa endpoint kesehatan menggunakan `STAGING_HEALTHCHECK_URL` atau `PROD_HEALTHCHECK_URL`. Jika pemeriksaan gagal, pipeline menjalankan `wrangler rollback --yes` secara otomatis untuk memulihkan versi Worker sebelumnya.

## Alternatives Considered

- **Mempertahankan tag versi semantik (`@v4`) pada GitHub Actions**: Ditolak karena tag Git dapat dipindahkan sewaktu-waktu oleh pemilik repositori atau pihak yang mengambil alih akun, sehingga membuka risiko eksekusi kode yang tidak terverifikasi.
- **Rollback manual melalui dashboard Cloudflare**: Ditolak karena memperlambat pemulihan insiden pasca-deployment ketika endpoint sudah gagal merespons tepat setelah rilis.

## Consequences

### Positif

- Risiko serangan supply-chain dari perubahan tag GitHub Actions berkurang karena seluruh eksekusi terkunci pada commit SHA tertentu.
- Waktu eksekusi CI lebih cepat berkat caching dependensi terpusat dan paralelisasi `Static Checks`, `Integration & RLS Tests`, serta `Build`.
- Deployment production terlindungi oleh gate reviewer di GitHub Environments, dan kegagalan pasca-deployment langsung dipulihkan melalui `wrangler rollback --yes`.

### Negatif / Trade-off

- Deployment Cloudflare Workers tetap menggunakan Account API Token karena native OIDC federation belum tersedia untuk Wrangler.
- Fitur keamanan GitHub seperti Dependency Review dan CodeQL tersedia gratis pada repositori publik, sedangkan repositori privat memerlukan lisensi GitHub Advanced Security (GHAS).
- Pembaruan versi action melalui SHA pinning memerlukan review PR berkala dari Dependabot.
