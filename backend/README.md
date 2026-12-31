# Technovo Backend

REST API untuk platform manajemen penjualan live shopping dan marketplace.

## Fitur

- **Manajemen Penjualan Marketplace**: Pesanan, pelanggan, produk, kategori
- **Live Shopping**: Jadwal live, laporan performa, bonus host
- **Analisis Data**: RFM segmentation, Apriori market basket analysis, rekomendasi
- **Manajemen Stok**: Perhitungan otomatis, riwayat perubahan
- **Import/Export**: Excel untuk pesanan dan laporan live
- **Role-Based Access Control**: Leader, Admin Operasional, Host

## Tech Stack

- Node.js 18+
- Express 4
- MySQL 8+
- JWT Authentication
- Zod validation
- ExcelJS

## Instalasi

### Prerequisites

- Node.js 18.18+
- MySQL 8+

### Steps

```bash
# Clone repository
cd backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your database credentials
# See Configuration section below

# Start development server
npm run dev

# Or start production server
npm start
```

## Konfigurasi

Salin `.env.example` ke `.env` dan sesuaikan:

```env
# Server
PORT=4002
CORS_ORIGIN=http://localhost:3000

# Database
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=technovo
DB_TIMEZONE=+07:00

# JWT
JWT_SECRET=your-secret-key-at-least-32-characters-long
JWT_EXPIRES_IN=7d

# Security
LOGIN_GENERIC_ERROR=true

# Analisis (default values)
OUTLIER_IQR_K=3
MIN_COUNT_RULE=2
MIN_TRX_PER_SEGMEN=30
RFM_VALID_HOURS=24
MIN_SUPPORT=0.02
MIN_CONFIDENCE=0.5

# Batas rekomendasi berbasis aturan
REK_LAPTOP_REPEAT_MIN=0.1
REK_LAPTOP_RANK_TOP=5
REK_STOK_HARI_MAKS=90
REK_STOK_WINDOW_HARI=90
REK_TREN_TURUN_MIN=0.15
REK_SLOT_MIN_SESI=5
REK_SLOT_TOP=3
```

## Menetapkan Akun Pengguna

Akun pengguna dibuat dari file kredensial lokal `scripts/users.local.json` (file ini tidak di-commit).
Salin dari contoh lalu isi password masing-masing:

```bash
cp scripts/users.example.json scripts/users.local.json
```

Jalankan dry-run dulu untuk melihat rencana (tidak mengubah apa pun):

```bash
npm run seed:users
```

Terapkan setelah rencana dicek:

```bash
npm run seed:users -- --yes
```

Skrip ini idempotent: akun dicari berdasarkan email, jadi aman dijalankan berulang kali.
Akun yang tidak ada di daftar target dinonaktifkan (tidak dihapus) dan data historisnya
dialihkan ke akun target sesuai role.

## Membuat Akun Leader Pertama

Setelah database di-setup, buat akun leader pertama:

```bash
node scripts/seed-leader.js "Nama Leader" email@domain-anda password
```

## Seed Data Demo

Untuk testing dengan data sintetis realistis:

```bash
node scripts/seed-demo.js
```

Script ini akan:
- Membuat 300 pelanggan
- Membuat ~3000 transaksi selama 6 bulan
- Membuat 50 sesi live shopping
- Meminta konfirmasi sebelum menulis ke database
- Memakai akun host dan petugas yang sudah ada di tabel `users` (script ini tidak membuat akun)

## Matriks Akses Endpoint

| Endpoint | Leader | Admin | Host |
|----------|--------|-------|------|
| Auth (login, logout, me) | ✅ | ✅ | ✅ |
| Dashboard | ✅ | ✅ | ✅ |
| Jadwal Live (baca) | ✅ | ❌ |milik sendiri |
| Jadwal Live (tulis) | ❌ | ❌ | ✅ |
| Laporan Live (input) | ❌ | ❌ | ✅ |
| Laporan Live (baca) | ✅ | ❌ | ❌ |
| Bonus Host | ✅ (baca) | ❌ | ✅ (milik) |
| Stok (baca) | ✅ | ✅ | ❌ |
| Stok (tulis) | ❌ | ✅ | ❌ |
| Pesanan Marketplace | ✅ (baca) | ✅ | ❌ |
| Kategori/Kondisi | ✅ | ✅ | ❌ |
| Pelanggan/Platform | ✅ | ✅ | ❌ |
| Produk (CRUD) | ✅ (hapus) | ✅ | baca |
| Konfigurasi Bonus | ✅ | ❌ | ❌ |
| Import Excel | ✅ | ✅ (pesanan) | ✅ (live) |
| Export Excel | ✅ | ✅ (marketplace, stok) | ❌ |
| Analisis RFM/Apriori | ✅ | ❌ | ❌ |
| Log Aktivitas | ✅ | ❌ | ❌ |

## Import Excel

### Format Pesanan Marketplace

Template kolom untuk import pesanan:

| Kolom | Alias | Required |
|-------|-------|----------|
| no_pesanan | nomor, order | Ya |
| tanggal_pesanan | tanggal, date | Ya |
| nama_pelanggan | pelanggan, customer | Ya |
| nama_platform | platform | Ya |
| kode_sku | sku, kode | Ya |
| qty | jumlah, quantity | Ya |
| harga_satuan | harga, price | Opsional |

### Format Laporan Live

| Kolom | Alias | Required |
|-------|-------|----------|
| tanggal | date | Ya |
| jam_mulai | mulai, jam | Ya |
| jam_selesai | selesai | Ya |
| nama_platform | platform | Ya |
| judul | title | Ya |
| views | penayangan | Ya |
| likes | suka | Ya |
| comments | komentar | Ya |
| shares | bagikan | Ya |
| produk_terjual | terjual | Ya |
| total_penjualan | penjualan, sales | Ya |

## Parameter Analisis RFM/Apriori

### POST /api/analisis/run

```json
{
  "periode_mulai": "2023-07-01",        // Opsional, default: 180 hari lalu
  "periode_akhir": "2024-01-01",        // Opsional, default: hari ini
  "min_support": 0.02,                  // Opsional, default: 0.02
  "min_confidence": 0.5,                // Opsional, default: 0.5
  "min_count": 2,                       // Opsional, default: MIN_COUNT_RULE
  "level": "produk",                    // Opsional: "produk" atau "jenis"
  "paksa_hitung_rfm": false,            // Opsional, force recalculate
  "filter_outlier": true                // Opsional, default: true
}
```

`level` menentukan satuan item pada Apriori. `produk` memakai id produk (SKU),
`jenis` memakai nama jenis produk: seluruh varian laptop menjadi satu item `Laptop`,
Chromebook dipisahkan, dan aksesoris memakai jenisnya masing-masing. Rinciannya ada
di [docs/UJI-APRIORI-JENIS.md](docs/UJI-APRIORI-JENIS.md).

### Uji Ambang Batas Apriori

```bash
# Bandingkan jumlah aturan pada beberapa ambang support dan confidence
node scripts/uji-apriori.js --dari 2025-10-01 --sampai 2026-10-31 \
  --level jenis --support 0.01,0.02,0.03 --confidence 0.1,0.2,0.3,0.4 --top 5
```

### Audit Selisih Data Marketplace

```bash
# Bandingkan file ekspor Shopee/TikTok dengan isi database
node scripts/audit-pesanan.mjs
```

Hasil dan penjelasannya ada di [docs/AUDIT-PESANAN.md](docs/AUDIT-PESANAN.md).

### Backup dan Pemulihan Database

```bash
# Membuat backup (dump .sql ke folder backups/ di root proyek)
node scripts/backup-db.mjs [nama-file-tanpa-ekstensi]

# Mempulihkan; awali dengan pemulihan ke database uji
node scripts/restore-db.mjs technovo_restore_uji <nama-file-backup.sql>
```

Panduan lengkap, termasuk cara memverifikasi backup dan jebakan yang perlu diperhatikan, ada di
[docs/BACKUP-DATABASE.md](docs/BACKUP-DATABASE.md). Isi `.env` tidak pernah dicetak oleh skrip-skrip ini.

### Skrip pendukung

| Skrip | Kegunaan |
|-------|----------|
| `scripts/backup-db.mjs` | Membuat backup `.sql` + checksum SHA-256 |
| `scripts/restore-db.mjs` | Memulihkan database dari file backup |
| `scripts/audit-pesanan.mjs` | Rekonsiliasi file ekspor Shopee/TikTok dengan database (hanya baca) |
| `scripts/audit-pesanan-kosong.mjs` | Menelusuri pesanan tanpa baris detail dan Mengecek itemnya di file ekspor (hanya baca) |
| `scripts/dry-run-impor.mjs` | Pratinjau impor marketplace: jumlah baru, duplikat, dan yang dilewati (hanya baca) |
| `scripts/impor-marketplace.mjs` | Impor pesanan Shopee/TikTok dari file ekspor asli |
| `scripts/uji-apriori.js` | Matriks uji ambang support/confidence untuk level produk dan jenis (hanya baca) |
| `scripts/jalankan-analisis.mjs` | Menjalankan analisis penuh (RFM + Apriori + rekomendasi) seperti di aplikasi |
| `scripts/hapus-run-analisis.mjs` | Menghapus run analisis beserta turunannya (isi run dicetak lebih dulu) |
| `scripts/jalankan-migrasi.mjs` | Menjalankan satu berkas migrasi SQL dari folder `migrations` |
| `scripts/verifikasi-rekomendasi.mjs` | Menyusun rekomendasi berbasis aturan dari data database tanpa menyimpan apa pun |

### Environment Variables untuk Analisis

| Variable | Default | Description |
|----------|---------|-------------|
| OUTLIER_IQR_K | 3 | IQR multiplier untuk outlier detection |
| MIN_COUNT_RULE | 2 | Minimum transaksi untuk rule |
| MIN_TRX_PER_SEGMEN | 30 | Minimum transaksi per segmen RFM |
| RFM_VALID_HOURS | 24 | Jam valid cache RFM sebelum perlu recalculate |
| MIN_SUPPORT | 0.02 | Minimum support (2%) |
| MIN_CONFIDENCE | 0.5 | Minimum confidence (50%) |

### Environment Variables untuk Rekomendasi Berbasis Aturan

| Variable | Default | Description |
|----------|---------|-------------|
| REK_LAPTOP_REPEAT_MIN | 0.1 | Minimal persentase repeat purchase laptop (10%) |
| REK_LAPTOP_RANK_TOP | 5 | Jumlah baris teratas per dimensi laptop terlaris |
| REK_STOK_HARI_MAKS | 90 | Maksimal hari persediaan aksesoris |
| REK_STOK_WINDOW_HARI | 90 | Jendela hitung rata-rata unit terjual per hari |
| REK_TREN_TURUN_MIN | 0.15 | Minimal penurunan omzet kategori (15%) |
| REK_SLOT_MIN_SESI | 5 | Minimal sesi live per slot hari dan jam |
| REK_SLOT_TOP | 3 | Jumlah slot live terbaik yang ditampilkan |

## API Documentation

Lihat [docs/API.md](docs/API.md) untuk dokumentasi lengkap semua endpoint.

## Development

```bash
# Run tests (tanpa database)
npm test

# Run with hot reload
npm run dev

# Production build
npm start
```

## Keterbatasan yang Diketahui

1. **Analisis tanpa real-time update**: RFM segmentasi di-cache 24 jam, perlu paksa recalculate untuk data baru
2. **Bulk operations**: Import Excel terbatas 20.000 baris per file
3. **Session management**: Menggunakan JWT stateless, token tidak bisa di-revoke sebelum expired
4. **Concurrency**: Tidak ada optimistic locking untuk update simultan pada pesanan/stok yang sama
5. **File storage**: Upload file tidak di-support (hanya download template)
6. **Multi-tenancy**: Single database, tidak ada data isolation antar organisasi
7. **Rate limiting**: Tidak ada rate limiting pada endpoint (saran: gunakan reverse proxy)

## License

Proprietary - Technovo
