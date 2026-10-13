# Technovo Backend
REST API untuk platform manajemen penjualan live shopping dan marketplace. Skema database dibaca dari MySQL "technovo" yang sedang berjalan (ringkasan di docs/DB.md). Jangan mengubah skema dan jangan membuat schema.sql; bila ada kolom/tabel yang kurang, laporkan dulu.

Stack: Node.js 18.18+, JavaScript ES Modules, Express 4, mysql2/promise, jsonwebtoken, bcryptjs, zod, multer, exceljs, helmet, cors, morgan, dotenv, express-rate-limit. Test memakai node:test (tanpa framework tambahan).
Perintah: npm install, npm run dev (node --watch src/server.js), npm start, npm test (harus lulus tanpa database), node scripts/seed-leader.js "Nama" email password.

Aturan kode:
- Komentar dan pesan error dalam Bahasa Indonesia. Nama tabel/kolom persis seperti database.
- Semua SQL memakai placeholder (?), tidak boleh menyambung string dari input pengguna.
- Perubahan lintas tabel wajib dalam transaksi. Stok hanya diubah lewat satu fungsi ubahStok.
- Logika murni (RFM, Apriori, bonus, parser import) dipisah dari akses database agar bisa diuji.
- Response sukses {data, meta?} (meta paginasi: page, limit, total, total_pages), error {message, details?}.
  Status: 400, 401, 403, 404, 409, 422, 500 sesuai kasus.
- Jangan menambah fitur di luar yang diminta. Bila ambigu, pilih yang paling sederhana dan catat asumsinya.
- Jangan mencetak atau meng-commit isi .env.
- Koneksi: pool mysql2 dengan dateStrings true dan decimalNumbers true.

Role (users.role): leader, admin_operasional, host. Hak akses diperiksa dengan middleware authorize(...roles) per route.
Matriks hak akses:
- Login, logout, ganti password sendiri, dashboard (respons beda per role), notifikasi milik sendiri: semua role.
- Jadwal live: leader lihat semua (hanya baca); host kelola miliknya; admin tidak punya akses.
- Laporan live: host input dan ubah miliknya; leader hanya baca.
- Laporan (live dan marketplace): leader hanya baca.
- Bonus host: leader lihat semua host (hanya baca); host lihat miliknya.
- Stok: leader dan admin lihat; hanya admin mengubah (masuk, keluar, penyesuaian).
- Pesanan marketplace: leader dan admin lihat; hanya admin menambah dan mengubah status.
- Master data kategori, kondisi, pelanggan, platform, produk: leader dan admin CRUD (produk hanya leader yang boleh hapus);
  platform boleh dibaca host. Konfigurasi bonus dan user: hanya leader.
- Import Excel: admin untuk pesanan, host untuk laporan live.
- Export: leader (live, marketplace, stok, bonus, analisis), admin (marketplace, stok).
- Analisis dan rekomendasi, log aktivitas: hanya leader.

Struktur: src/{config,middleware,utils,routes,services,services/analisis}, scripts/, tests/, docs/
