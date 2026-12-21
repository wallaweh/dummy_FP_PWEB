# Where'sMyMoney?

Aplikasi web pencatat keuangan pribadi (*Personal Finance Tracker*) berbasis **React (Vite) + Tailwind CSS**, **PHP REST API**, dan **MySQL**, dilengkapi dukungan **Progressive Web App (PWA)** agar tetap bisa digunakan saat *offline*.

Proyek ini dibuat untuk memenuhi Final Project mata kuliah **Pemrograman Web** (**Kelompok 20**).

## Anggota Kelompok

| NRP | Nama | Fokus Kontribusi |
| --- | --- | --- |
| 5025251092 | Dhia Hiroyuki Prawira | Backend API, Database, Testing & Dokumentasi |
| 5025251093 | Muhammad Hanif Musyafa | Frontend SPA, PWA & Integrasi |

## Fitur Utama

- **Autentikasi & Isolasi Akun:** Register, login, dan logout berbasis *Bearer Token* (`api_token` acak per sesi, password di-hash dengan `password_hash()`). Setiap akun hanya bisa mengakses data dompet, kategori, dan transaksinya sendiri.
- **Manajemen Dompet (`wallets`):** CRUD dompet dengan tipe `tunai`, `bank`, atau `e-wallet`.
- **Manajemen Kategori (`categories`):** CRUD kategori `income` dan `expense`, lengkap dengan filter berdasarkan tipe.
- **Pencatatan Transaksi (`transactions`):**
  - Filter berdasarkan dompet dan rentang tanggal (`start_date`–`end_date`).
  - Ringkasan otomatis `total_income` dan `total_expense`.
  - Saldo dompet ikut berubah secara atomik (`mysqli_begin_transaction`) saat transaksi ditambah, diedit, atau dihapus.
  - Upload foto struk (`JPG`, `PNG`, atau `WEBP`, maks. 2 MB) dengan validasi *MIME type* menggunakan `finfo`.
- **Visualisasi Data:** Grafik ringkasan keuangan di dashboard menggunakan Chart.js.
- **Offline Support (PWA):** *Service Worker* (`sw.js`) untuk caching aset aplikasi dan *IndexedDB* (`offlineDB.js`) untuk antrean sinkronisasi saat koneksi terputus, didukung kolom `client_sync_id` agar transaksi *offline* tidak tersimpan ganda.

## Teknologi yang Digunakan

- **Frontend:** React, Vite, Tailwind CSS, Chart.js, Lucide React, React Router, PWA (Web App Manifest, Service Worker, IndexedDB)
- **Backend:** PHP (REST API prosedural dengan ekstensi `mysqli` *prepared statements*)
- **Database:** MySQL / MariaDB (`utf8mb4_unicode_ci`)
- **Lingkungan Lokal:** XAMPP (MySQL & PHP CLI), Node.js / npm, dan opsional Cloudflare Tunnel (`cloudflared`) untuk pengujian PWA lewat HTTPS

## Struktur Folder

```text
FP_5025251092_5025251093_WheresMyMoney/
├── backend/
│   ├── api/
│   │   ├── auth.php              # Register, login, logout
│   │   ├── categories.php        # CRUD kategori
│   │   ├── transactions.php      # CRUD transaksi, filter, upload struk, sync ID
│   │   └── wallets.php           # CRUD dompet
│   ├── config/
│   │   └── database.php          # Pembacaan .env, CORS, koneksi MySQL, helper JSON
│   ├── middleware/
│   │   └── auth.php              # Validasi Bearer Token
│   ├── tests/
│   │   └── api_test.php          # Pengujian API otomatis via PHP CLI
│   ├── uploads/
│   │   └── .gitkeep              # Folder penyimpanan foto struk (isi di-ignore Git)
│   ├── .env.example
│   └── .env                      # Konfigurasi lokal (tidak di-commit)
├── database/
│   ├── schema.sql                # Skema database & 4 tabel relasional
│   └── seed.sql                  # Data contoh opsional untuk akun demo
├── docs/                         # Dokumentasi tambahan
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   ├── icons.svg
│   │   ├── logo.png
│   │   ├── manifest.json         # Web App Manifest PWA
│   │   └── sw.js                 # Service Worker PWA
│   ├── src/
│   │   ├── assets/
│   │   │   ├── hero.png
│   │   │   ├── react.svg
│   │   │   └── vite.svg
│   │   ├── components/
│   │   │   ├── Layout.jsx        # Shell navigasi & header dengan logo
│   │   │   └── TransactionModal.jsx
│   │   ├── pages/
│   │   │   ├── Categories.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   └── Wallets.jsx
│   │   ├── services/
│   │   │   ├── api.js            # Klien REST API berbasis VITE_API_URL
│   │   │   └── offlineDB.js      # Antrean offline berbasis IndexedDB
│   │   ├── App.css
│   │   ├── App.jsx               # Routing aplikasi
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── README.md
│   └── vite.config.js
├── .gitignore
├── README.md
└── router.php                    # Opsional (lokal): router build produksi + API di satu port
```

## Skema Database (ERD)

Database `fp_financial_tracker` terdiri dari 4 tabel relasional dengan `ON DELETE CASCADE`:

```mermaid
erDiagram
    users ||--o{ wallets : owns
    users ||--o{ categories : owns
    users ||--o{ transactions : owns
    wallets ||--o{ transactions : records
    categories ||--o{ transactions : classifies

    users {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar api_token
        timestamp created_at
    }
    wallets {
        int id PK
        int user_id FK
        varchar name
        enum type
        decimal balance
        timestamp created_at
    }
    categories {
        int id PK
        int user_id FK
        varchar name
        enum type
        timestamp created_at
    }
    transactions {
        int id PK
        int user_id FK
        int wallet_id FK
        int category_id FK
        enum type
        decimal amount
        varchar description
        date transaction_date
        varchar receipt_path
        varchar client_sync_id UK
        timestamp created_at
    }
```

## Cara Menjalankan di Lokal

### 1. Prasyarat
- XAMPP (pastikan layanan **MySQL** aktif; Apache diperlukan jika membuka phpMyAdmin)
- Node.js & npm
- Browser modern (Chrome / Edge)
- *(Opsional)* `cloudflared` untuk pengujian PWA melalui HTTPS

### 2. Setup Database
1. Buka phpMyAdmin (`http://localhost/phpmyadmin`).
2. Masuk ke tab **SQL**, lalu jalankan isi file `database/schema.sql`.
3. Pastikan database `fp_financial_tracker` sudah memiliki tabel `users`, `wallets`, `categories`, dan `transactions`.
4. *(Opsional)* Untuk mengisi data contoh akun demo (`demo@wheresmymoney.test`, password `password123`), buat hash password terlebih dahulu lewat terminal:
   ```powershell
   C:\xampp\php\php.exe -r "echo password_hash('password123', PASSWORD_DEFAULT) . PHP_EOL;"
   ```
   Ganti nilai `'TEMPEL_HASH_DISINI'` di `database/seed.sql` dengan hasil hash tersebut, lalu jalankan `seed.sql` di tab **SQL** phpMyAdmin.

### 3. Konfigurasi Backend (`backend/.env`)
Salin `backend/.env.example` menjadi `backend/.env`, lalu sesuaikan dengan lingkungan lokal:

```ini
DB_HOST=localhost
DB_NAME=fp_financial_tracker
DB_USER=root
DB_PASS=
FRONTEND_URL=http://localhost:5173
```

### 4. Jalankan Aplikasi

#### Opsi A — Mode Development (Frontend & Backend Terpisah)
1. **Terminal 1 (Backend PHP)** — dari folder root proyek:
   ```powershell
   C:\xampp\php\php.exe -S localhost:8000 -t backend
   ```
   *(Ganti drive/path jika PHP berada di Laragon atau lokasi lain, atau cukup jalankan `php -S localhost:8000 -t backend` jika `php` sudah terdaftar di `PATH`.)*  
   Verifikasi dengan membuka `http://localhost:8000/api/wallets.php` — respons normal tanpa login adalah JSON error `401` (`Token autentikasi tidak ditemukan`).

2. **Terminal 2 (Frontend Vite)**:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Secara default `frontend/src/services/api.js` menggunakan pola:
   ```javascript
   const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
   ```
   Buka URL yang ditampilkan Vite (default `http://localhost:5173`).

> **Catatan CORS:** `backend/config/database.php` mengizinkan origin dari `FRONTEND_URL` di `.env`, `http://localhost:5173`, dan `http://localhost:4173`. Jika Vite berjalan di port lain (misal `5174`), perbarui `FRONTEND_URL` di `backend/.env` atau daftar `$allowedOrigins`.

#### Opsi B — Mode Build Produksi Satu Port (`router.php`) & Demo HTTPS
Cocok untuk pengujian hasil build produksi sekaligus fitur PWA/offline tanpa masalah CORS lintas port:

1. Buat file `frontend/.env.production` berisi:
   ```ini
   VITE_API_URL=/api
   ```
2. Build ulang frontend dari root proyek:
   ```powershell
   Remove-Item -Recurse -Force frontend\dist -ErrorAction SilentlyContinue
   cd frontend
   npm install
   npm run build
   cd ..
   ```
3. Pastikan file `router.php` tersedia di root proyek (meneruskan `/api/*` ke `backend/api/*` dan melayani file statis serta fallback SPA dari `frontend/dist/`), lalu jalankan server PHP:
   ```powershell
   C:\xampp\php\php.exe -S 127.0.0.1:8000 router.php
   ```
   Buka `http://127.0.0.1:8000` di browser. *(Lakukan *hard refresh* `Ctrl + Shift + R` jika Service Worker masih menyajikan cache lama.)*
4. *(Opsional — Uji dari HP lewat HTTPS)* Buka terminal kedua lalu jalankan:
   ```powershell
   cloudflared tunnel --url [http://127.0.0.1:8000](http://127.0.0.1:8000)
   ```
   Buka URL `https://....trycloudflare.com` yang muncul di terminal. Penggunaan `127.0.0.1:8000` di kedua perintah menghindari kendala *Bad Gateway* akibat perbedaan IPv4/IPv6.

## Dokumentasi REST API

Base URL lokal: `http://localhost:8000/api` (atau `/api` saat dijalankan melalui `router.php` dengan `VITE_API_URL=/api`).

Seluruh endpoint selain `register` dan `login` wajib menyertakan header:

```text
Authorization: Bearer <token>
```

### Auth (`auth.php`)
| Method | Endpoint | Body / Parameter | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/auth.php?action=register` | JSON: `{ name, email, password }` | Registrasi akun baru (password min. 6 karakter) |
| `POST` | `/auth.php?action=login` | JSON: `{ email, password }` | Login & mengembalikan `token` + data `user` |
| `POST` | `/auth.php?action=logout` | Header Bearer Token | Menghapus `api_token` di database |

### Wallets (`wallets.php`)
| Method | Endpoint | Body / Parameter | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/wallets.php` | - | Mengambil daftar dompet milik user |
| `POST` | `/wallets.php` | JSON: `{ name, type, balance }` | `type`: `tunai` / `bank` / `e-wallet` |
| `PUT` | `/wallets.php?id={id}` | JSON: `{ name, type, balance }` | Memperbarui data dompet |
| `DELETE` | `/wallets.php?id={id}` | Query `id` | Menghapus dompet milik user |

### Categories (`categories.php`)
| Method | Endpoint | Body / Parameter | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/categories.php` | Opsional query `?type=income` atau `?type=expense` | Mengambil daftar kategori |
| `POST` | `/categories.php` | JSON: `{ name, type }` | `type`: `income` / `expense` |
| `PUT` | `/categories.php?id={id}` | JSON: `{ name, type }` | Memperbarui kategori |
| `DELETE` | `/categories.php?id={id}` | Query `id` | Menghapus kategori |

### Transactions (`transactions.php`)
| Method | Endpoint | Body / Parameter | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/transactions.php` | Opsional query `wallet_id`, `start_date`, `end_date` | Mengambil daftar transaksi beserta `summary` (`total_income`, `total_expense`) |
| `POST` | `/transactions.php` | Form data: `wallet_id`, `category_id`, `type`, `amount`, `description`, `transaction_date` (`YYYY-MM-DD`), opsional `client_sync_id`, opsional file `receipt` | Menambah transaksi, memperbarui saldo dompet atomik, anti-duplikat sync offline |
| `POST` | `/transactions.php?id={id}` | Form data sama + `_method=PUT` | Mengedit transaksi, menghitung ulang saldo lama & baru, opsional ganti foto struk |
| `DELETE` | `/transactions.php?id={id}` | Query `id` | Menghapus transaksi, mengembalikan saldo dompet, menghapus file struk terkait |

## Pengujian

### 1. Pengujian Backend API Otomatis
Pastikan MySQL dan server PHP (`localhost:8000`) sedang berjalan, lalu jalankan:

```powershell
C:\xampp\php\php.exe backend/tests/api_test.php
```

Skrip ini menjalankan 16 asersi otomatis yang mencakup penolakan `401` tanpa token, register/login/logout, CRUD dompet & kategori, kalkulasi saldo otomatis saat tambah/edit/hapus transaksi, dan pencegahan duplikat `client_sync_id`.

### 2. Pemeriksaan Build Produksi & Lighthouse
Jika menggunakan `frontend/.env.production` dengan `VITE_API_URL=/api`, jalankan audit langsung terhadap build produksi melalui `router.php` (`http://127.0.0.1:8000`) agar endpoint API tetap aktif. *(Jika ingin menguji dengan `npm run preview` di port `4173`, pastikan `VITE_API_URL` mengarah ke `http://localhost:8000/api`.)*

```powershell
cd frontend
npm run build
cd ..
C:\xampp\php\php.exe -S 127.0.0.1:8000 router.php
```

Buka URL lokal tersebut di Chrome/Edge, lalu jalankan audit **Lighthouse** lewat DevTools (`F12`) pada kategori Accessibility, Best Practices, dan SEO.

## Keamanan & Praktik Kode

- Semua query SQL memakai `mysqli` *prepared statements* untuk mencegah SQL Injection.
- Password disimpan menggunakan `password_hash()` dan diverifikasi dengan `password_verify()`.
- Kredensial database dan URL origin disimpan di `backend/.env` yang dikecualikan dari repositori melalui `.gitignore`.
- Upload foto struk membatasi ukuran (maks. 2 MB), memeriksa *MIME type* asli file, dan memberi nama acak (`uniqid`) sebelum disimpan di `backend/uploads/`.
- Perubahan saldo dompet saat tambah, edit, dan hapus transaksi dibungkus dalam transaksi database (`mysqli_begin_transaction` / `commit` / `rollback`).

## Log Penggunaan AI

Proyek ini dikembangkan dengan bantuan asisten AI sebagai pendukung teknis. Seluruh kode telah diintegrasikan, dijalankan, dan diuji di lingkungan lokal kelompok.

| Area | Penggunaan AI | Peninjauan & Pengujian |
| --- | --- | --- |
| Frontend & PWA | Membantu penyusunan komponen React/Tailwind, logika grafik, `api.js` (integrasi REST API berbasis `VITE_API_URL`), `sw.js`, dan `offlineDB.js` | Diuji di browser (`localhost:5173` / `127.0.0.1:8000` via `router.php`) dan build Vite |
| Backend PHP & SQL | Membantu menyusun skema `schema.sql`, `seed.sql`, middleware autentikasi token, endpoint REST API, dan `api_test.php` | Diverifikasi dengan phpMyAdmin, uji sintaks `php -l`, dan eksekusi skrip tes API |
| Debugging & Git | Membantu melacak error `Failed to fetch`, error *case-sensitivity* TypeScript (`TS 1261` pada `offlineDB.js`), typo `manifest.json`, pengaturan CORS, Cloudflare Tunnel, dan alur *branching* Git (`feat/frontend` terpisah dari backup lokal `review-dummy`) | Diperbaiki dan diuji ulang di VS Code & terminal lokal |
| Dokumentasi | Membantu penyusunan dan pembaruan `README.md` | Disesuaikan dengan struktur dan detail kelompok sebelum dikumpulkan |
