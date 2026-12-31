# Technovo Frontend

SPA React untuk Technovo. Backend ada di ../backend dan tidak boleh diubah dari sini. Dokumentasi API:
../backend/docs/API.md (bila berbeda dengan kode backend, ikuti kode backend). Acuan visual:
docs/design/analisis-penjualan.png dan docs/DESIGN.md. Semua teks UI Bahasa Indonesia.

Stack: React (Vite, JavaScript/JSX), React Router, TanStack Query, Axios, Recharts, Tailwind CSS, lucide-react,
react-hook-form + zod, sonner (toast). Test: Vitest + Testing Library. Tanpa library UI besar tambahan.
Perintah: npm install, npm run dev, npm run build, npm run lint, npm test.

Env: VITE_API_URL untuk base URL API (kosongkan di dev, memakai proxy /api; isi di production, contoh https://api.technovo.com/api).
VITE_BACKEND_URL untuk target proxy dev server, harus sama dengan PORT di backend/.env (default 4002).
Jangan menulis URL atau token langsung di kode.

Konvensi:
- Struktur src/: api/ (client axios dan fungsi per modul), components/ui, components/charts, components/layout,
  features/<modul> (halaman dan komponen modul), hooks/, lib/ (format, role, queryKeys), tests/.
- Semua data server lewat TanStack Query (query key terpusat di lib/queryKeys.js). Tabel memakai paginasi dan filter
  di sisi server (page, limit, q, filter) dan menampilkan meta.total.
- Setiap halaman wajib punya keadaan loading (skeleton), kosong (EmptyState dengan ajakan tindakan), dan error
  (pesan dari backend dengan tombol coba lagi).
- Error 422 dari backend {message, details:[{field, pesan}]} dipetakan ke field form; 401 -> logout otomatis dan
  arahkan ke /login; 403 -> halaman "Tidak punya akses"; 409 -> pesan backend ditampilkan apa adanya.
- Format: rupiah penuh "Rp 1.500.000" di tabel; di grafik dan kartu ringkas dalam juta ("Rp 65", dengan satuan di
  subjudul); tanggal "17 Okt 2026"; bulan singkat Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des.
- Token JWT disimpan di localStorage dan dikirim lewat interceptor Axios. Jangan mencetak token ke konsol.
- Komponen kecil dan bisa dipakai ulang; jangan menyalin-tempel markup yang sama di banyak halaman.
- Jangan menambah fitur di luar yang diminta. Bila ambigu, pilih yang paling sederhana dan catat asumsinya.
- Hak akses di UI hanya untuk kenyamanan (menyembunyikan menu dan tombol); backend tetap penentu.

Role dan menu (label role: leader = "Leader", admin_operasional = "Admin Operasional", host = "Host Live"):
- Leader: Dashboard; Data Master (Produk, Pelanggan, Host, Kategori, Kondisi, Platform, Aturan Bonus); Marketplace
  (Penjualan Marketplace, Stok Produk); Live Streaming (Jadwal Live, Laporan Live, Bonus Host); Laporan;
  Analisis (Analisis Penjualan, Analisis Live);
  pusat Rekomendasi; Log Aktivitas; Profil. Leader hanya membaca pesanan, stok, jadwal, laporan live, bonus.
- Admin Operasional: Dashboard; Data Master (Produk, Pelanggan, Kategori, Kondisi, Platform); Marketplace
  (Penjualan Marketplace, Stok Produk, Import Excel); Laporan (export marketplace dan stok); Profil.
- Host Live: Dashboard; Live Streaming (Jadwal Live, Laporan Live, Import Laporan, Bonus Saya); Profil.
Notifikasi: ikon lonceng di topbar untuk semua role.
