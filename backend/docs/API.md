# API Documentation - Technovo Backend

Dokumentasi API untuk platform manajemen penjualan live shopping dan marketplace.

## Base URL

```
http://localhost:4000/api
```

## Authentication

Semua endpoint (kecuali `/auth/login` dan `/health`) memerlukan JWT token di header:

```
Authorization: Bearer <token>
```

## Response Format

### Success Response

```json
{
  "data": { ... },
  "meta": { ... }  // optional, untuk paginasi
}
```

### Error Response

```json
{
  "message": "Pesan error",
  "details": [ ... ]  // optional, untuk validasi error
}
```

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Unprocessable Entity |
| 500 | Internal Server Error |

---

## Health Check

### GET /api/health

Cek kesehatan server dan database.

**Akses:** Public (tanpa autentikasi)

**Response:**
```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Auth

### POST /api/auth/login

Login user.

**Akses:** Public

**Request Body:**
```json
{
  "email": "leader@test.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id_user": 1,
      "nama": "Leader Test",
      "email": "leader@test.com",
      "role": "leader",
      "status": "aktif"
    },
    "dashboard": "/dashboard/leader"
  }
}
```

**Error (401):**
```json
{
  "message": "Email atau password salah"
}
```

### POST /api/auth/logout

Logout user.

**Akses:** Semua role

**Response (200):**
```json
{
  "data": {
    "message": "Logout berhasil"
  }
}
```

### GET /api/auth/me

Ambil data user saat ini.

**Akses:** Semua role

**Response (200):**
```json
{
  "data": {
    "id_user": 1,
    "nama": "Leader Test",
    "email": "leader@test.com",
    "role": "leader",
    "status": "aktif"
  }
}
```

### PUT /api/auth/me/password

Ubah password sendiri.

**Akses:** Semua role

**Request Body:**
```json
{
  "password_lama": "oldpassword",
  "password_baru": "newpassword123"
}
```

**Response (200):**
```json
{
  "data": {
    "message": "Password berhasil diubah"
  }
}
```

---

## Dashboard

### GET /api/dashboard

Dashboard utama (respons berbeda per role).

**Akses:** Semua role

**Query Params:**
- `periode` (opsional): YYYY-MM, default bulan ini

**Response Leader:**
```json
{
  "data": {
    "ringkasan": {
      "marketplace": { "total_penjualan": 50000000, "jumlah_transaksi": 150 },
      "live": { "total_penjualan": 30000000, "jumlah_sesi": 20 }
    },
    "tren": [ ... ],
    "statistik": { ... }
  }
}
```

---

## Produk

### GET /api/produk

Daftar produk.

**Akses:** Leader, Admin, Host (baca)

**Query Params:**
- `page`, `limit`
- `search`: cari nama/kode
- `id_kategori`, `id_kondisi`, `status`
- `sort`: field_sort:asc|desc

**Response:**
```json
{
  "data": [
    {
      "id_produk": 1,
      "kode_sku": "LAP001",
      "nama_produk": "Laptop ASUS VivoBook 15",
      "id_kategori": 1,
      "nama_kategori": "Laptop",
      "harga_jual": 8500000,
      "stok": 50,
      "stok_minimum": 5,
      "status": "aktif"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

### POST /api/produk

Buat produk baru.

**Akses:** Leader, Admin

**Request Body:**
```json
{
  "kode_sku": "LAP002",
  "nama_produk": "Laptop Acer Aspire 5",
  "id_kategori": 1,
  "id_kondisi": 1,
  "harga_jual": 9200000,
  "stok": 20,
  "stok_minimum": 5,
  "status": "aktif"
}
```

**Response (201):**
```json
{
  "data": {
    "id_produk": 2,
    "kode_sku": "LAP002",
    "nama_produk": "Laptop Acer Aspire 5"
  },
  "message": "Produk berhasil dibuat"
}
```

### PUT /api/produk/:id

Update produk.

**Akses:** Leader, Admin

### DELETE /api/produk/:id

Hapus produk.

**Akses:** Leader saja

---

## Kategori

### GET /api/kategori

Daftar kategori produk.

**Akses:** Leader, Admin, Host

**Response:**
```json
{
  "data": [
    { "id_kategori": 1, "nama_kategori": "Laptop" },
    { "id_kategori": 2, "nama_kategori": "Aksesoris" }
  ]
}
```

### POST /api/kategori

Buat kategori baru.

**Akses:** Leader, Admin

**Request Body:**
```json
{
  "nama_kategori": "Mouse"
}
```

---

## Pelanggan

### GET /api/pelanggan

Daftar pelanggan.

**Akses:** Leader, Admin, Host

**Query Params:**
- `page`, `limit`
- `search`: cari nama/HP/email
- `kota`
- `tanggal_dari`, `tanggal_sampai`

**Response:**
```json
{
  "data": [
    {
      "id_pelanggan": 1,
      "nama": "Budi Santoso",
      "no_hp": "081234567890",
      "email": "budi@email.com",
      "kota": "Jakarta"
    }
  ],
  "meta": { ... }
}
```

---

## Pesanan Marketplace

### GET /api/pesanan

Daftar pesanan marketplace.

**Akses:** Leader, Admin

**Query Params:**
- `page`, `limit`
- `search`
- `status`: baru, diproses, dikirim, selesai, dibatalkan
- `id_platform`, `id_pelanggan`
- `tanggal_dari`, `tanggal_sampai`

**Response:**
```json
{
  "data": [
    {
      "id_pesanan": 1,
      "no_pesanan": "TCH-20240115-000001",
      "nama_pelanggan": "Budi Santoso",
      "nama_platform": "Tokopedia",
      "total_item": 3,
      "total_harga": 12500000,
      "status": "selesai",
      "tanggal_pesanan": "2024-01-15"
    }
  ],
  "meta": { ... }
}
```

### GET /api/pesanan/:id

Detail pesanan dengan item.

**Akses:** Leader, Admin

**Response:**
```json
{
  "data": {
    "id_pesanan": 1,
    "no_pesanan": "TCH-20240115-000001",
    "pelanggan": { "nama": "Budi Santoso" },
    "platform": { "nama_platform": "Tokopedia" },
    "items": [
      {
        "id_produk": 1,
        "nama_produk": "Laptop ASUS",
        "qty": 1,
        "harga_satuan": 8500000,
        "subtotal": 8500000
      }
    ],
    "total_item": 1,
    "total_harga": 8500000,
    "status": "selesai"
  }
}
```

### POST /api/pesanan

Buat pesanan baru.

**Akses:** Admin

**Request Body:**
```json
{
  "id_pelanggan": 1,
  "id_platform": 1,
  "tanggal_pesanan": "2024-01-15",
  "items": [
    { "id_produk": 1, "qty": 1 },
    { "id_produk": 2, "qty": 2 }
  ],
  "potong_stok": true
}
```

### PATCH /api/pesanan/:id/status

Ubah status pesanan.

**Akses:** Admin

**Request Body:**
```json
{
  "status": "diproses",
  "kembalikan_stok": true
}
```

---

## Stok

### GET /api/stok

Daftar stok produk.

**Akses:** Leader, Admin

**Query Params:**
- `page`, `limit`
- `search`
- `status`: habis, menipis, aman
- `id_kategori`

**Response:**
```json
{
  "data": [
    {
      "id_produk": 1,
      "kode_sku": "LAP001",
      "nama_produk": "Laptop ASUS",
      "stok": 50,
      "stok_minimum": 5,
      "status_stok": "aman"
    }
  ],
  "meta": { ... }
}
```

### GET /api/stok/ringkasan

Ringkasan stok keseluruhan.

**Akses:** Leader, Admin

**Response:**
```json
{
  "data": {
    "total_produk": 100,
    "total_stok": 5000,
    "produk_aman": 80,
    "produk_menipis": 15,
    "produk_habis": 5
  }
}
```

### POST /api/stok/masuk

Tambah stok produk.

**Akses:** Admin

**Request Body:**
```json
{
  "id_produk": 1,
  "jumlah": 50,
  "keterangan": "Restock dari supplier"
}
```

### POST /api/stok/keluar

Kurangi stok produk.

**Akses:** Admin

**Request Body:**
```json
{
  "id_produk": 1,
  "jumlah": 5,
  "keterangan": "Barang rusak"
}
```

### POST /api/stok/penyesuaian

Sesuaikan stok ke nilai tertentu.

**Akses:** Admin

**Request Body:**
```json
{
  "id_produk": 1,
  "jumlah": 45,
  "keterangan": "Stock opname"
}
```

### GET /api/stok/riwayat

Riwayat perubahan stok.

**Akses:** Leader, Admin

**Query Params:**
- `page`, `limit`
- `id_produk`, `tipe`: masuk, keluar, penyesuaian
- `tanggal_dari`, `tanggal_sampai`

---

## Jadwal Live

### GET /api/jadwal-live

Daftar jadwal live.

**Akses:** Leader (semua), Host (milik sendiri)

**Query Params:**
- `page`, `limit`
- `tanggal_dari`, `tanggal_sampai`
- `id_host`, `id_platform`, `status`
- `range`: hari-ini, minggu-ini

### POST /api/jadwal-live

Buat jadwal live baru.

**Akses:** Host

**Request Body:**
```json
{
  "id_platform": 1,
  "judul": "Flash Sale Laptop",
  "tanggal": "2024-01-20",
  "jam_mulai": "10:00",
  "jam_selesai": "12:00"
}
```

### PATCH /api/jadwal-live/:id/status

Ubah status jadwal.

**Akses:** Host

**Request Body:**
```json
{
  "status": "berlangsung"
}
```

Status valid: `berlangsung`, `selesai`, `dibatalkan`

---

## Laporan Live

### GET /api/laporan-live

Daftar laporan live.

**Akses:** Leader (semua), Host (milik sendiri)

**Query Params:**
- `page`, `limit`
- `id_host`

### GET /api/laporan-live/sesi-belum-dilaporkan

Sesi yang belum dilaporkan.

**Akses:** Host

### POST /api/laporan-live

Buat laporan live.

**Akses:** Host

**Request Body:**
```json
{
  "id_jadwal": 1,
  "views": 1500,
  "likes": 300,
  "comments": 50,
  "shares": 20,
  "produk_terjual": 25,
  "total_penjualan": 15000000
}
```

### PUT /api/laporan-live/:id

Update laporan live.

**Akses:** Host

---

## Bonus Host

### GET /api/bonus

Daftar bonus host.

**Akses:** Leader (semua), Host (milik sendiri)

**Query Params:**
- `page`, `limit`
- `periode`: YYYY-MM
- `id_host`

**Response:**
```json
{
  "data": [
    {
      "id_bonus": 1,
      "host": { "nama": "Host Test" },
      "laporan": { "id_jadwal": 1, "total_penjualan": 15000000 },
      "konfigurasi": { "nama_konfigurasi": "Bonus 2%", "nilai": 2 },
      "jumlah_bonus": 300000,
      "status": "final",
      "periode": "2024-01"
    }
  ],
  "meta": { ... }
}
```

### POST /api/bonus/proses

Proses bonus untuk periode tertentu.

**Akses:** Leader

**Request Body:**
```json
{
  "periode": "2024-01"
}
```

---

## Import/Export

### GET /api/import/template/:jenis

Download template import.

**Akses:** Admin (pesanan), Host (laporan-live)

**Params:** `jenis` = `pesanan` atau `laporan-live`

### POST /api/import/:jenis

Import data dari file Excel.

**Akses:** Admin (pesanan), Host (laporan-live)

**Request:** multipart/form-data dengan field `file`

**Response:**
```json
{
  "data": {
    "id_import": 1,
    "nama_file": "pesanan_januari.xlsx",
    "total_baris": 100,
    "baris_berhasil": 98,
    "baris_gagal": 2,
    "errors": [
      { "baris": 5, "error": "ID produk tidak ditemukan" }
    ]
  },
  "message": "Import berhasil"
}
```

### GET /api/export/:jenis

Export data ke Excel.

**Akses:** Leader (semua), Admin (marketplace, stok)

**Params:** `jenis` = `marketplace`, `stok`, `live`, `bonus`, `analisis`

**Query Params:**
- `dari`, `sampai`: tanggal filter
- `id_*`: filter spesifik

---

## Analisis (Leader only)

### POST /api/analisis/run

Jalankan analisis RFM dan Apriori.

**Request Body:**
```json
{
  "periode_mulai": "2023-07-01",
  "periode_akhir": "2024-01-01",
  "min_support": 0.02,
  "min_confidence": 0.5,
  "paksa_hitung_rfm": false,
  "filter_outlier": true
}
```

**Response (201):**
```json
{
  "data": {
    "id_run": 1,
    "parameter": { ... },
    "rfm_dipakai_ulang": false,
    "preprocessing": {
      "total_input": 3000,
      "total_output": 2950,
      "dihapus": { "tanpa_item": 0, "nilai_nol": 10, "outlier": 40 },
      "batas_outlier": { "atas": 50000000 }
    },
    "ringkasan_segmen": {
      "Champions": { "jumlah_pelanggan": 50, "persentase": 16.67, ... },
      ...
    },
    "statistik": {
      "total_rules": 150,
      "total_rekomendasi": 25
    }
  }
}
```

### GET /api/analisis/runs

Daftar run analisis.

### GET /api/analisis/runs/:id

Detail run analisis.

### GET /api/analisis/rfm

Data RFM pelanggan.

**Query Params:**
- `id_run` (opsional): run ID
- `segmen`: filter segmen

### GET /api/analisis/aturan

Aturan asosiasi.

**Query Params:**
- `id_run`, `segmen`, `min_lift`

### GET /api/analisis/rekomendasi

Rekomendasi.

**Query Params:**
- `id_run`, `jenis`: cross_sell, personalisasi, targeting_segmen, waktu_platform, prioritas_stok
- `prioritas`: tinggi, sedang, rendah
- `segmen`

### GET /api/analisis/produk-terlaris

Produk terlaris.

### GET /api/analisis/performa-live

Performa live shopping.

### GET /api/analisis/penjualan

Analisis penjualan.

**Query Params:**
- `dimensi`: ringkasan, produk, platform, kategori
- `dari`, `sampai`

---

## Master Data Lain

### GET /api/kondisi

Daftar kondisi produk.

**Akses:** Leader, Admin, Host

### GET /api/platform

Daftar platform.

**Akses:** Leader, Admin, Host

### GET /api/bonus-config

Konfigurasi bonus.

**Akses:** Leader

### GET /api/notifikasi

Notifikasi user.

**Akses:** Semua role (milik sendiri)

### GET /api/log-aktivitas

Log aktivitas.

**Akses:** Leader
