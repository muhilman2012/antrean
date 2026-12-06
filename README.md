# Sistem Pemanggilan Antrian Bergilir (Laravel + React + Tailwind + Docker)

Aplikasi web pemanggilan antrian bergilir yang dapat disesuaikan sewaktu-waktu untuk berbagai keperluan layanan/acara.

## Fitur Utama

- **Pemanggilan Antrian Bergilir (Auto-Rotate & Manual per Konter)**:
  - Tombol **Panggil Bergilir** otomatis menggilir konter aktif `1 → 2 → ... → N → 1`.
  - Setiap konter juga memiliki kontrol mandiri: **Panggil Berikutnya**, **Panggil Ulang (Recall)**, **Selesai**, dan **Lewati**.
  - Opsi *auto-issue* agar operator bisa langsung memanggil nomor baru tanpa perlu kios terlebih dahulu.
- **Adjust 1–10 Konter Pemanggilan**:
  - Jumlah konter aktif dapat diubah kapan saja antara **1 sampai 10 konter**, langsung dari toolbar Operator maupun halaman Pengaturan.
  - Label umum konter (`Konter`, `Loket`, `Meja`, `Poli`, `Ruang`, `Kasir`) dan nama tiap konter dapat diubah.
- **Judul, Subjudul & Logo Dinamis + Identitas Default**:
  - Tersedia identitas & logo vektor default bawaan serta format nomor antrian default (`A-001`).
  - Judul, subjudul, teks berjalan (*running text*), format prefix/digit/nomor awal, serta **upload logo baru** dapat diganti sewaktu-waktu dan dikembalikan ke default dengan 1 klik.
- **Layar Display TV (`/display`)**:
  - Tampilan kontras tinggi yang beradaptasi otomatis untuk 1–10 konter, lengkap dengan mode gelap/terang, jam real-time, bel chime (Web Audio API), dan suara pemanggilan otomatis Bahasa Indonesia (Web Speech API).
- **Kios Ambil Nomor (`/kiosk`)**:
  - Pengambilan tiket antrian mandiri lengkap dengan pratinjau slip tiket dan dukungan cetak (`window.print()`).

## Menjalankan dengan Docker

```bash
docker compose up -d --build
```

Aplikasi akan berjalan di:
- **Login Admin & Petugas Konter**: `http://localhost:8000/login`
- **Panel Admin / Pilih Konter**: `http://localhost:8000/operator` (khusus Admin)
- **Halaman Pemanggilan 1 Konter**: `http://localhost:8000/konter/{uuid-token}` (tautan unik per konter, tidak menggunakan nomor berurutan)
- **Layar Display TV (Publik, Standalone)**: `http://localhost:8000/display`
- **Kios Ambil Nomor (Publik, Standalone)**: `http://localhost:8000/ambil-nomor` (atau `http://localhost:8000/kiosk`)
- **Pengaturan & Keamanan Akun**: `http://localhost:8000/settings` (khusus Admin)

## Akun Login Default

Ubah password default melalui menu **Pengaturan → Keamanan Akun Login & Token Tautan Konter** setelah pertama kali masuk:

- **Administrator**: username `admin`, password `admin123`
- **Petugas Konter 1–10**: username `konter1` s.d. `konter10`, password `konter123`

Untuk mengubah port host (default `8000`):

```bash
APP_PORT=8085 docker compose up -d --build
```

Untuk menghentikan container:

```bash
docker compose down
```
