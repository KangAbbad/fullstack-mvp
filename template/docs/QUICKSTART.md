# Quickstart — **PROJECT_NAME**

Panduan singkat 1 halaman untuk langsung menjalankan aplikasi ini di komputer Anda tanpa perlu memahami istilah teknis yang rumit.

---

## 1. Yang Perlu Disiapkan (3 Akun Gratis)

Sebelum mulai, pastikan Anda sudah memiliki 3 akun gratis berikut:

1. **GitHub** — untuk menyimpan kode proyek Anda: [github.com](https://github.com)
2. **Supabase** — untuk database dan sistem login: [supabase.com/dashboard](https://supabase.com/dashboard)
3. **Cloudflare** — untuk hosting aplikasi dan penyimpanan file: [dash.cloudflare.com](https://dash.cloudflare.com)

---

## 2. 3 Langkah Mulai

### Langkah 1: Jalankan Wizard Setup

Buka terminal di folder proyek ini, lalu jalankan satu perintah ini:

```bash
__PACKAGE_MANAGER__ run setup:start
```

Wizard ini akan memandu Anda langkah demi langkah untuk menyambungkan GitHub, Cloudflare, dan Supabase secara otomatis. Semua password dan token disembunyikan saat Anda mengetiknya.

### Langkah 2: Aktifkan MCP Servers di Antigravity

1. Buka folder proyek ini di **Antigravity**.
2. Buka panel **MCP Servers** dan klik **_Authenticate_** pada server Supabase dan Cloudflare yang muncul.
3. Jika Anda baru menambahkan atau mengubah `project_ref` Supabase belakangan, jalankan perintah ini di terminal agar konfigurasi MCP ikut terbarui:

```bash
fullstack-mvp sync-mcp
```

### Langkah 3: Jalankan Aplikasi

Jalankan perintah berikut di terminal:

```bash
__PACKAGE_MANAGER__ run dev
```

Setelah berjalan, buka browser dan kunjungi **`http://localhost:3760`**.

---

## 3. Kalau Ada Kendala

Berikut 3 kendala yang paling sering ditemui dan cara cepat mengatasinya:

1. **Error koneksi database (`:5432` vs `:6543`):**
   Pastikan Anda menggunakan alamat **Session Pooler (`:5432`)** dari Supabase Dashboard, bukan Transaction Pooler (`:6543`). Jika menjalankan `__PACKAGE_MANAGER__ run setup:start`, wizard akan membantu memvalidasinya.
2. **Gagal login atau redirect setelah daftar (_Redirect URL_ Supabase):**
   Buka **Supabase Dashboard -> Authentication -> URL Configuration**, lalu tambahkan `http://localhost:3760/**` ke daftar **Redirect URLs**.
3. **Tidak bisa langsung login di staging (_Confirm email_):**
   Untuk mempermudah uji coba di staging, buka **Supabase Dashboard -> Authentication -> Providers -> Email** dan matikan sementara opsi **Confirm email** agar akun baru bisa langsung masuk tanpa verifikasi email.

Untuk panduan lengkap pengaturan manual atau produksi, lihat [ENVIRONMENT_SETUP.md](./ENVIRONMENT_SETUP.md). Untuk daftar solusi kendala lainnya, lihat [TROUBLESHOOTING.md](./TROUBLESHOOTING.md).
