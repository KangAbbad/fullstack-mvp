# Environment Setup SOP — **PROJECT_NAME**

Panduan ini menjelaskan cara menyiapkan environment variable dan secret untuk **Local + Docker**, **Local + Remote Staging**, **Cloudflare Preview/Staging**, dan **Production** tanpa pernah memasukkan kredensial ke Git.

> **Penting — Supabase API Keys (2027 Ready):**
> Gunakan **Publishable Key (`sb_publishable_...`)** dari **Supabase Dashboard → Project Settings → API Keys → tab Publishable and secret API keys**. Legacy JWT keys (`anon` dan `service_role`) mulai dihentikan pada awal 2027 ([Migrating to new API keys](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys)).
> Backend `apps/api` sudah bebas `service_role` key karena memakai **ES256 JWKS** (`SUPABASE_URL`) + PostgreSQL RLS.
> **BFF auth (ADR 0006):** `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` hanya di **server web worker** (bukan `VITE_*`). Frontend **NEVER** bundle `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_ANON_KEY`.

---

## 0. Jalur Cepat (Direkomendasikan): CLI Setup Mandiri

Daripada mengedit file `.env` dan `wrangler.jsonc` satu per satu secara manual, jalankan CLI interaktif bawaan langsung di terminal Anda sendiri (password & token di-_mask_ dan tidak pernah masuk ke chat AI):

> **Catatan Password Database:** Saat diminta password oleh `setup:staging` atau `setup:prod`, masukkan **password mentah** (belum di-URL-encode). Anda bisa menempel URI Session Pooler dari Supabase apa adanya beserta `[YOUR-PASSWORD]` atau `[YOUR-DATABASE-PASSWORD]`. CLI akan men-URL-encode karakter khusus secara otomatis.

```bash
# Gate #1: Setup lokal + Staging (env lokal, auto URL-encode DB password, Hyperdrive + wrangler.jsonc env.staging, R2 staging/prod, serta opsi push GitHub Actions & Worker staging secrets)
__PACKAGE_MANAGER__ run setup:staging

# Gate #2: Setup Production (Cloudflare Worker runtime secrets + GitHub Actions production secrets/variables, termasuk PROD_MIGRATE_DATABASE_URL)
__PACKAGE_MANAGER__ run setup:prod

# Verifikasi kesiapan lokal (read-only, tidak mencetak nilai secret)
__PACKAGE_MANAGER__ run setup:check

# Setup GitHub SSH key (default / multi-akun), full-access `gh auth`, remote `origin`, dan proteksi branch `main` & `staging`
__PACKAGE_MANAGER__ run setup:github
# (atau khusus menerapkan/update proteksi branch saja:)
__PACKAGE_MANAGER__ run setup:github protect

# Setup Cloudflare Wrangler auth profile (multi-akun), bind ke direktori proyek, dan cek Account ID
__PACKAGE_MANAGER__ run setup:cloudflare
```

Langkah manual di bawah tetap disediakan sebagai referensi/fallback apabila Anda ingin mengatur salah satu bagian lewat dashboard.

---

## 1. Ringkasan File Environment Lokal

File lokal berikut sudah masuk `.gitignore` dan **tidak boleh di-commit**:

| File                  | Dipakai Oleh                                                                                        | Sumber Template              |
| :-------------------- | :-------------------------------------------------------------------------------------------------- | :--------------------------- |
| `apps/web/.env.local` | Vite client only (bukan Supabase keys) + opsional URL API fallback                                  | `apps/web/.env.example`      |
| `apps/web/.dev.vars`  | BFF Auth REST: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (server-only; Cloudflare Vite / wrangler) | `apps/web/.dev.vars.example` |
| `apps/api/.dev.vars`  | Cloudflare `wrangler dev` (`dev:api`)                                                               | `apps/api/.env.example`      |
| `apps/api/.env.local` | `drizzle-kit`, `db:migrate`, `db:seed`                                                              | `apps/api/.env.example`      |

---

## 2. Mode A — Local + Remote Staging (Direkomendasikan)

Mode ini menjalankan frontend (`localhost:3760`) dan API (`localhost:3761`) di laptop sambil terhubung ke Supabase Staging agar verifikasi CRUD, Auth, dan RLS langsung nyata.

### Langkah 1: Salin template environment

```bash
cp apps/web/.env.example apps/web/.env.local
cp apps/web/.dev.vars.example apps/web/.dev.vars
cp apps/api/.env.example apps/api/.dev.vars
cp apps/api/.env.example apps/api/.env.local
```

### Langkah 2: Isi env web (client + BFF server-only)

- **Client (`apps/web/.env.local`):** Jangan taruh `VITE_SUPABASE_*`. Browser memakai same-origin `/api` (BFF proxy). `VITE_API_URL` hanya fallback lintas-origin bila diperlukan.
- **BFF server-only:** `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` di `apps/web/.dev.vars` (dari `.dev.vars.example`). Staging/prod: `wrangler secret put` pada `apps/web` (CI `deploy-staging.yml` / `deploy.yml` sync dari GitHub Secrets). **NEVER** prefix `VITE_`.
- **Jalur Dashboard:** Buka proyek Staging di Supabase → **Project Settings → API Keys** → salin **Project URL** dan **Publishable key (`sb_publishable_...`)** untuk **server web**, bukan bundle Vite.
  _(Agent juga dapat mengisi otomatis via MCP `supabase-starter-app-stg` → `get_project_url` & `get_publishable_keys`.)_
- **Docs resmi:** [Supabase API Keys](https://supabase.com/docs/guides/api/api-keys)

```env
# apps/web/.env.local — client only (no Supabase keys)
# Prefer same-origin /api; optional fallback:
# VITE_API_URL=http://localhost:3761
```

```env
# Web BFF server-only (NOT VITE_*) — local .dev.vars / Start server env / wrangler secret
SUPABASE_URL=https://__SUPABASE_STG_REF__.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

### Langkah 3: Isi `apps/api/.dev.vars` dan `apps/api/.env.local`

- **Jalur Dashboard:** Buka proyek Staging di Supabase → klik tombol **Connect** (bar atas) → tab **Connection String** → pilih **Method: Session pooler** (port `5432`, kompatibel IPv4 untuk lokal & Hyperdrive).
- **Penting (Region Host):** Salin **seluruh URI** dari tombol **Connect** karena host region (misalnya `aws-0-ap-southeast-1.pooler.supabase.com` vs `aws-1-ap-southeast-1.pooler.supabase.com`) dapat berbeda per proyek.
- **Penting (URL-Encode Password):** Jika password database mengandung karakter khusus (`@`, `#`, `%`, `?`, `/`, `:`, `&`), encode dulu lewat terminal agar URI valid (jangan kirim password ke chat):
  ```bash
  node -e 'console.log(encodeURIComponent("PASTE_PASSWORD_DISINI"))'
  ```
  Jika lupa password database, reset lewat **Project Settings → Database → Reset database password**.
- **Docs resmi:** [Connecting to your Supabase Postgres database](https://supabase.com/docs/guides/database/connecting-to-postgres)

Pastikan isi `apps/api/.dev.vars` dan `apps/api/.env.local` sama:

```env
ENVIRONMENT=staging
SUPABASE_URL=https://__SUPABASE_STG_REF__.supabase.co
DATABASE_URL=postgresql://postgres.__SUPABASE_STG_REF__:<URL_ENCODED_PASSWORD>@<POOLER_HOST>:5432/postgres
CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.__SUPABASE_STG_REF__:<URL_ENCODED_PASSWORD>@<POOLER_HOST>:5432/postgres
WEB_ORIGIN=http://localhost:3760,http://127.0.0.1:3760
```

### Langkah 4: Atur Supabase Auth URL Configuration (Staging)

- **Jalur Dashboard:** Buka proyek Staging di Supabase → **Authentication → URL Configuration**, lalu atur sesuai port web lokal di `apps/web/vite.config.ts` (`3760`, bukan `:5173`):
  - **Site URL:** `http://localhost:3760`
  - **Redirect URLs:** wajib sertakan callback BFF `http://localhost:3760/api/auth/callback` (plus wildcard `http://localhost:3760/**` bila dipakai; tambahkan `http://127.0.0.1:3760/api/auth/callback` atau URL Cloudflare Preview/Staging yang sama pola `/api/auth/callback`)
- Pastikan provider **Email** aktif di **Authentication → Sign In / Providers**. Untuk OAuth Google, aktifkan provider dan daftarkan redirect BFF yang sama.
- **Docs resmi:** [Supabase Auth Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

### Langkah 5: Jalankan lokal

```bash
__PACKAGE_MANAGER__ run dev
```

---

## 3. Mode B — Local + Docker (Supabase CLI)

Cocok untuk eksperimen offline atau testing terisolasi:

1. Jalankan Supabase lokal (`supabase start`, port default di template `:3762` API / `:3763` DB).
2. Jalankan `supabase status` untuk melihat **Publishable key** lokal — pasang ke **web BFF server env** (`SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY`), bukan `VITE_SUPABASE_*`.
3. Aktifkan blok `MODE 1: Local + Docker` di env web BFF, `apps/api/.dev.vars`, dan `apps/api/.env.local`.
4. Terapkan migrasi database lokal lalu jalankan server dan verifikasi di `http://localhost:3760`:
   ```bash
   __PACKAGE_MANAGER__ run db:migrate
   __PACKAGE_MANAGER__ run dev
   ```

---

## 4. Cloudflare Workers (Hyperdrive & Runtime Secrets)

Jangan pernah menaruh `DATABASE_URL`, token API pihak ketiga, atau secret lainnya di `wrangler.jsonc`.

### A. Membuat Cloudflare Hyperdrive Configuration ID

- **Via Dashboard:** Buka **Cloudflare Dashboard → Storage & Databases → Hyperdrive → Create configuration** → tempel connection string **Session Pooler (`:5432`)** Supabase → simpan → salin **Configuration ID** ke `apps/api/wrangler.jsonc` (`REPLACE_WITH_HYPERDRIVE_ID`).
- **Via CLI (alternatif):**
  ```bash
  wrangler --profile <profile> hyperdrive create starter-app-db \
    --connection-string="postgresql://postgres.<PROJECT_REF>:<URL_ENCODED_PASSWORD>@<POOLER_HOST>:5432/postgres" \
    --caching-disabled
  ```
- **Langkah lanjutan & verifikasi:** Setelah ID ditempel di `apps/api/wrangler.jsonc`, commit perubahan `wrangler.jsonc` dan jalankan `__PACKAGE_MANAGER__ run build` untuk memastikan konfigurasi valid sebelum deploy.
- **Docs resmi:** [Cloudflare Hyperdrive — Get Started](https://developers.cloudflare.com/hyperdrive/get-started/)

### B. Menambahkan Runtime Secrets pada Worker API dan Web BFF

- **Via Dashboard:** **Cloudflare Dashboard → Workers & Pages → `starter-app-api` / `starter-app-web` → Settings → Variables and Secrets → Add (Type: Secret)**.
- **Via CLI (API — JWKS + DB):**
  ```bash
  wrangler --profile <profile> secret put SUPABASE_URL --cwd apps/api
  wrangler --profile <profile> secret put DATABASE_URL --cwd apps/api
  ```
- **Via CLI (Web BFF — Auth REST publishable, server-only):**
  ```bash
  wrangler --profile <profile> secret put SUPABASE_URL --cwd apps/web
  wrangler --profile <profile> secret put SUPABASE_PUBLISHABLE_KEY --cwd apps/web
  ```
  _(API **tidak** memerlukan publishable/anon/service_role. Jangan bake `VITE_SUPABASE_*` ke build Vite. Tambahkan secret integrasi lain pada API dengan pola yang sama.)_
- **Langkah lanjutan & verifikasi:** Pastikan semua secret tercatat dengan:
  ```bash
  wrangler --profile <profile> secret list --cwd apps/api
  wrangler --profile <profile> secret list --cwd apps/web
  ```
  Setelah seluruh secret terpasang dan CI hijau, buka/merge PR `staging` → `main` untuk memicu production deploy otomatis (atau jalankan deploy sesuai workflow repo).
- **Docs resmi:** [Cloudflare Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

---

## 5. GitHub Actions CI/CD Secrets & Variables

- **Jalur Dashboard:** Buka **GitHub Repository → Settings → Secrets and variables → Actions** (tab **Secrets** dan tab **Variables**).
- **Docs resmi:** [Using secrets in GitHub Actions](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)

### Repository Secrets (Wajib untuk Production Deploy `main`)

| Secret                          | Cara Mendapatkan                                                                                                                                                                                                                                                                                                                                                                                         |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`          | **Cloudflare Dashboard → Manage Account → Account API Tokens → Create Token** (template _Edit Cloudflare Workers_, [docs resmi](https://developers.cloudflare.com/fundamentals/api/get-started/account-owned-tokens/)). Untuk deploy Worker baru pertama kali, gunakan scope account atau product-level Admin. Jika deploy mengubah route/custom domain, tambahkan izin `Zone -> Workers Routes: Write`. |
| `CLOUDFLARE_ACCOUNT_ID`         | **Cloudflare Dashboard → Workers & Pages → Overview** (panel kanan **Account ID**)                                                                                                                                                                                                                                                                                                                       |
| `PROD_SUPABASE_URL`             | **Supabase Production → Project Settings → API Keys → Project URL** (diinjeksikan ke **web BFF** + API JWKS — **bukan** `VITE_` build)                                                                                                                                                                                                                                                                   |
| `PROD_SUPABASE_PUBLISHABLE_KEY` | **Supabase Production → Project Settings → API Keys → Publishable key (`sb_publishable_...`)** — **web worker secret only** (Auth REST BFF); jangan bake ke Vite client                                                                                                                                                                                                                                  |
| `PROD_MIGRATE_DATABASE_URL`     | **Supabase Production → Connect → Session pooler (`:5432`)** (password sudah di-URL-encode)                                                                                                                                                                                                                                                                                                              |

### Repository Secrets & Variables (Opsional untuk Staging Deploy `staging`)

| Nama                               | Jenis    | Keterangan                                                                                              |
| :--------------------------------- | :------- | :------------------------------------------------------------------------------------------------------ |
| `STAGING_SUPABASE_URL`             | Secret   | URL Supabase Staging untuk web BFF + API JWKS (**bukan** `VITE_SUPABASE_*` di client bundle)            |
| `STAGING_SUPABASE_PUBLISHABLE_KEY` | Secret   | Publishable key (`sb_publishable_...`) untuk **web worker** BFF (fallback preview secrets bila dipakai) |
| `STAGING_MIGRATE_DATABASE_URL`     | Secret   | URI Session Pooler (`:5432`) Supabase Staging (wajib jika `ENABLE_DB_MIGRATE` bernilai `'true'`)        |
| `STAGING_VITE_API_URL`             | Variable | URL API Staging (opsional; browser default `/api` via Service Binding + Bearer inject)                  |
| `ENABLE_DB_MIGRATE`                | Variable | Isi `'true'` untuk mewajibkan migrasi Drizzle pra-deploy pada workflow staging/production               |

### Repository Secrets & Variables (Opsional untuk PR Preview)

| Nama                               | Jenis           | Keterangan                                                                                        |
| :--------------------------------- | :-------------- | :------------------------------------------------------------------------------------------------ |
| `PREVIEW_SUPABASE_PUBLISHABLE_KEY` | Secret          | Publishable key Staging untuk **web BFF** runtime (bukan `PREVIEW_VITE_SUPABASE_*` di Vite build) |
| `PREVIEW_SUPABASE_URL`             | Secret/Variable | URL Supabase Staging untuk web BFF + API (ganti legasi `PREVIEW_VITE_SUPABASE_URL`)               |
| `PREVIEW_VITE_API_URL`             | Variable        | URL API Preview/Staging (opsional; prefer same-origin `/api`)                                     |
| `PROD_VITE_API_URL`                | Variable        | URL API Production (default `/api` via Service Binding)                                           |

> **CI invariant (ADR 0006):** Jangan set `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` / `PREVIEW_VITE_SUPABASE_*` pada matrix build Vite. Workflow `deploy-staging.yml` / `deploy.yml` menyuntikkan `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` ke Worker lewat `wrangler secret put` **setelah** deploy (web BFF + API JWKS URL). Preview PR memakai secret runtime staging Worker yang sama — tidak di-bake ke bundle Vite.

---

## 6. Integrasi Pihak Ketiga (Third-Party APIs)

`setup:staging` hanya mengurus konfigurasi Supabase, Cloudflare Hyperdrive, dan R2. Jika aplikasi Anda menambahkan layanan pihak ketiga (email, messaging, pembayaran, atau webhook), ikuti pola berikut:

- **Lokal / Staging (`apps/api/.dev.vars`):** Jalankan `__PACKAGE_MANAGER__ run setup:staging` terlebih dahulu agar `apps/api/.dev.vars` terbentuk, lalu tambahkan secret pihak ketiga secara manual di bagian bawah file tersebut. File `apps/api/.env.local` hanya dipakai Drizzle CLI sehingga tidak perlu diisi token pihak ketiga kecuali dibutuhkan saat migrasi/seed.
- **Konvensi `.env.example` & `setup:check`:**
  - Baris aktif (`NAMA_VAR=`) berarti **wajib** dan otomatis diperiksa oleh `__PACKAGE_MANAGER__ run setup:check` (tanpa mencetak nilainya).
  - Baris komentar (`# NAMA_VAR=`) berarti **opsional** karena layanan memakai fallback aman (misalnya console/dry-run pada `RESEND_API_KEY` bawaan).
- **Production Worker:** Pasang setiap secret pihak ketiga langsung ke Cloudflare Worker melalui `wrangler --profile <profile> secret put <NAMA_VAR> --cwd apps/api`. Ikuti dokumentasi resmi masing-masing provider untuk pemisahan kunci sandbox/live, verifikasi domain, atau validasi signature webhook.
