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
PORT=4000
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
```

## Membuat Akun Leader Pertama

Setelah database di-setup, buat akun leader pertama:

```bash
node scripts/seed-leader.js "Nama Leader" admin@technovo.com password123
```

Default login setelah seed demo:
- **Leader**: leader@test.com / password123
- **Admin**: admin@test.com / password123
- **Host**: host@test.com / password123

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
  "paksa_hitung_rfm": false,            // Opsional, force recalculate
  "filter_outlier": true                // Opsional, default: true
}
```

### Environment Variables untuk Analisis

| Variable | Default | Description |
|----------|---------|-------------|
| OUTLIER_IQR_K | 3 | IQR multiplier untuk outlier detection |
| MIN_COUNT_RULE | 2 | Minimum transaksi untuk rule |
| MIN_TRX_PER_SEGMEN | 30 | Minimum transaksi per segmen RFM |
| RFM_VALID_HOURS | 24 | Jam valid cache RFM sebelum perlu recalculate |
| MIN_SUPPORT | 0.02 | Minimum support (2%) |
| MIN_CONFIDENCE | 0.5 | Minimum confidence (50%) |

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
