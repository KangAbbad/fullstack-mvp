# Environment Setup SOP — **PROJECT_NAME**

Panduan ini menjelaskan cara menyiapkan environment variable dan secret untuk **Local + Docker**, **Local + Remote Staging**, **Cloudflare Preview/Staging**, dan **Production** tanpa pernah memasukkan kredensial ke Git.

> **Penting — Supabase API Keys (2027 Ready):**
> Gunakan **Publishable Key (`sb_publishable_...`)** dari **Supabase Dashboard → Project Settings → API Keys** untuk variabel `VITE_SUPABASE_PUBLISHABLE_KEY` / `PROD_SUPABASE_PUBLISHABLE_KEY`. Legacy JWT keys (`anon` dan `service_role`) mulai dihentikan pada awal 2027.
> Backend `apps/api` sudah bebas `service_role` key karena memakai **ES256 JWKS** (`SUPABASE_URL`) + PostgreSQL RLS.

---

## 1. Ringkasan File Environment Lokal

File lokal berikut sudah masuk `.gitignore` dan **tidak boleh di-commit**:

| File                  | Dipakai Oleh                           | Sumber Template         |
| :-------------------- | :------------------------------------- | :---------------------- |
| `apps/web/.env.local` | Vite / TanStack Start (`dev:web`)      | `apps/web/.env.example` |
| `apps/api/.dev.vars`  | Cloudflare `wrangler dev` (`dev:api`)  | `apps/api/.env.example` |
| `apps/api/.env.local` | `drizzle-kit`, `db:migrate`, `db:seed` | `apps/api/.env.example` |

---

## 2. Mode A — Local + Remote Staging (Direkomendasikan)

Mode ini menjalankan frontend (`localhost:3008`) dan API (`localhost:3080`) di laptop sambil terhubung ke Supabase Staging agar verifikasi CRUD, Auth, dan RLS langsung nyata.

### Langkah 1: Salin template environment

```bash
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.dev.vars
cp apps/api/.env.example apps/api/.env.local
```

### Langkah 2: Isi `apps/web/.env.local`

Ambil dari **Supabase Staging Dashboard → Project Settings → API Keys** (atau minta agent mengisi otomatis via MCP `supabase-starter-app-stg` → `get_project_url` & `get_publishable_keys`):

```env
VITE_API_URL=http://localhost:3080
VITE_SUPABASE_URL=https://__SUPABASE_STG_REF__.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

### Langkah 3: Isi `apps/api/.dev.vars` dan `apps/api/.env.local`

1. Buka **Supabase Staging Dashboard → Connect → Session Pooler (port `5432`)**.
2. Salin connection string, lalu ganti `[YOUR-PASSWORD]` dengan password database Anda.
3. **Jika password mengandung karakter khusus** (`@`, `#`, `%`, `?`, `/`, `:`, `&`), wajib di-URL-encode (misalnya `@` → `%40`, `#` → `%23`, `%` → `%25`).
4. Pastikan isi `apps/api/.dev.vars` dan `apps/api/.env.local` sama:

```env
ENVIRONMENT=staging
SUPABASE_URL=https://__SUPABASE_STG_REF__.supabase.co
DATABASE_URL=postgresql://postgres.__SUPABASE_STG_REF__:<URL_ENCODED_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=postgresql://postgres.__SUPABASE_STG_REF__:<URL_ENCODED_PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
WEB_ORIGIN=http://localhost:3008,http://127.0.0.1:3008
```

### Langkah 4: Jalankan lokal

```bash
__PACKAGE_MANAGER__ run dev
```

---

## 3. Mode B — Local + Docker (Supabase CLI)

Cocok untuk eksperimen offline atau testing terisolasi:

1. Jalankan Supabase lokal (`supabase start`, port default di template `:3081` API / `:3082` DB).
2. Jalankan `supabase status` untuk melihat **Publishable key** lokal.
3. Aktifkan blok `MODE 1: Local + Docker` di `apps/web/.env.local`, `apps/api/.dev.vars`, dan `apps/api/.env.local`.

---

## 4. Cloudflare Workers (Staging & Production Runtime Secrets)

Jangan pernah menaruh `DATABASE_URL`, token API pihak ketiga, atau secret lainnya di `wrangler.jsonc`.

1. **Hyperdrive:** Buat Hyperdrive config di Cloudflare Dashboard (atau CLI `wrangler --profile <profile> hyperdrive create ...`) mengarah ke **Session Pooler (`:5432`)** Supabase, lalu tempel ID-nya ke `apps/api/wrangler.jsonc` (`REPLACE_WITH_HYPERDRIVE_ID`).
2. **Runtime Secrets di Worker API:**
   ```bash
   wrangler --profile <profile> secret put SUPABASE_URL --cwd apps/api
   wrangler --profile <profile> secret put DATABASE_URL --cwd apps/api
   ```
   _(Tambahkan secret integrasi lain seperti API token WhatsApp/email dengan pola yang sama.)_

---

## 5. GitHub Actions CI/CD Secrets & Variables

Buka **GitHub Repository → Settings → Secrets and variables → Actions**:

### Repository Secrets (Wajib untuk Production Deploy `main`)

| Secret                          | Keterangan                                                                   |
| :------------------------------ | :--------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`          | API Token Cloudflare dengan izin `Workers Scripts: Edit`                     |
| `CLOUDFLARE_ACCOUNT_ID`         | Account ID Cloudflare Workers                                                |
| `PROD_SUPABASE_URL`             | URL proyek Supabase Production (`https://__SUPABASE_PROD_REF__.supabase.co`) |
| `PROD_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) dari Supabase Production              |
| `PROD_DATABASE_URL`             | Connection string Session Pooler (`:5432`) Supabase Production               |

### Repository Secrets & Variables (Opsional untuk PR Preview)

| Nama                               | Jenis    | Keterangan                                              |
| :--------------------------------- | :------- | :------------------------------------------------------ |
| `PREVIEW_SUPABASE_PUBLISHABLE_KEY` | Secret   | Publishable key (`sb_publishable_...`) Supabase Staging |
| `PREVIEW_VITE_SUPABASE_URL`        | Variable | URL Supabase Staging                                    |
| `PREVIEW_VITE_API_URL`             | Variable | URL API Preview/Staging                                 |
| `PROD_VITE_API_URL`                | Variable | URL API Production (default `/api` via Service Binding) |
