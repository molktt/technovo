# API Documentation - Technovo Backend

Dokumentasi API untuk platform manajemen penjualan live shopping dan marketplace.

## Base URL

```
http://localhost:4002/api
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
  "email": "user@contoh.id",
  "password": "password-contoh"
}
```

**Response (200):**
```json
{
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id_user": 1,
      "nama": "Pengguna Contoh",
      "email": "user@contoh.id",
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
    "nama": "Pengguna Contoh",
    "email": "user@contoh.id",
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
  "password_lama": "password-lama-contoh",
  "password_baru": "password-baru-contoh"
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

**Akses:** Leader (memilih Host aktif untuk penugasan)

**Request Body:**
```json
{
  "id_host": 2,
  "id_platform": 1,
  "judul": "Flash Sale Laptop",
  "tanggal": "2024-01-20",
  "jam_mulai": "10:00",
  "jam_selesai": "12:00"
}
```

### PATCH /api/jadwal-live/:id/status

Ubah status jadwal.

**Akses:** Leader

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

**Akses:** Leader/Admin Operasional (semua), Host (milik sendiri)

**Query Params:**
- `page`, `limit`
- `id_host`
- `search`, `tanggal_dari`, `tanggal_sampai`, `id_platform`, `status`

### GET /api/laporan-live/ringkasan

Ringkasan sesi, penjualan, unit produk, dan total pesanan. Host hanya mendapat agregat miliknya.

### GET /api/laporan-live/:id

Detail sesi dan baris `detail_produk_live`.

**Akses:** Leader/Admin Operasional (semua), Host (milik sendiri)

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
  "total_penjualan": 15000000,
  "total_orders": 12,
  "peak_viewers": 400,
  "product_clicks": 90,
  "catatan": "Evaluasi live",
  "details": [{ "produk_id": 5, "qty_terjual": 2, "harga_jual": "100000.00" }]
}
```

### PUT /api/laporan-live/:id

Update laporan live.

**Akses:** Host (milik sendiri), Leader/Admin Operasional

### DELETE /api/laporan-live/:id

Hapus laporan dan detail produk terkait setelah pemeriksaan hak akses. Bonus terkait juga dihapus; transaksi marketplace tidak disentuh.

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
      "host": { "nama": "Host Contoh" },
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

### GET /api/import/marketplace/profil

Daftar profil ekspor marketplace dan pilihan kriteria/harga.

**Akses:** Admin operasional

### POST /api/import/marketplace/pratinjau

Pratinjau tanpa menulis ke database. Unggah workbook `.xlsx` pada field `file`; opsional field `pemetaan_sku` berisi kolom `sku_marketplace` dan `kode_sku`.

**Akses:** Admin operasional

**Opsi form:** `profil` (`shopee` atau `tiktok`), `mode_kriteria` (`selesai` atau `status`), `status_diimpor`, `basis_harga`, `gunakan_no_hp`, `pisahkan_tokopedia`, dan `format_tanggal` (`dmy` atau `mdy` untuk TikTok bila tanggal ambigu).

Respons berisi ringkasan baris/pesanan, status, SKU yang belum cocok, platform yang belum ada, rentang tanggal, dan contoh dengan username disamarkan.

### POST /api/import/marketplace

Import pesanan marketplace sebagai data historis berstatus `selesai`. Ukuran setiap file maksimal 5 MB; `potong_stok` default `false`.

**Akses:** Admin operasional

Gunakan opsi yang sama dengan endpoint pratinjau. Pesanan yang sudah ada dilaporkan sebagai `sudah ada`.

### GET /api/import/marketplace/template-pemetaan

Unduh template `.xlsx` pemetaan SKU (`sku_marketplace`, `kode_sku`).

**Akses:** Admin operasional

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

Jalankan analisis RFM dan Apriori. Dipanggil otomatis oleh halaman Analisis RFM dan
Analisis Apriori setiap kali pengguna mengubah periode atau parameter, sehingga satu
periode dianalisis ulang berkali-kali.

Recency dihitung terhadap `periode_akhir` (tanggal acuan analisis), frequency dari
jumlah transaksi unik per pelanggan, dan monetary dari total nilai pembelian transaksi
valid (status pesanan bukan `dibatalkan`).

Aturan asosiasi hanya disimpan bila lift di atas 1. Aturan per segmen dihitung ulang
dari transaksi segmen itu sendiri: jumlah transaksi A∪B, support, confidence, dan lift.

**Request Body:**
```json
{
  "periode_mulai": "2023-07-01",
  "periode_akhir": "2024-01-01",
  "min_support": 0.02,
  "min_confidence": 0.3,
  "min_count": 2,
  "level": "jenis",
  "paksa_hitung_rfm": false,
  "filter_outlier": true
}
```

`level` (opsional, default `jenis`) menentukan satuan item pada Apriori:

- `jenis` (bawaan): item berupa nama jenis produk. Seluruh varian laptop menjadi satu item
  `Laptop`, Chromebook dipisahkan, dan aksesoris memakai jenisnya masing-masing
  (`Mouse Kabel`, `Mouse Wireless`, `RAM`, `SSD`, `Keyboard Bluetooth`, dan seterusnya).
  Pemetaan SKU ke jenis ada di `src/services/analisis/jenisProduk.js`.
- `produk`: item berupa id produk (SKU). Dipakai bila pola yang dicari memang per SKU.

Level yang dipakai run disimpulkan dari isi item aturan yang tersimpan, karena tabel
`analisis_run` belum memiliki kolom `level`. Aturan, itemset, dan rekomendasi pada run
level `jenis` memakai nama jenis, bukan nama SKU.

`min_count` (opsional, default dari env `MIN_COUNT_RULE`) adalah jumlah transaksi
minimal yang harus memuat sebuah pola. Nilai dipakai sebagai batas minimum jumlah
transaksi A∪B. Parameter ini tidak disimpan pada `analisis_run` karena tabel tersebut
belum memiliki kolomnya.

Nilai bawaan `min_support` adalah `0.02` (2%) dan `min_confidence` `0.3` (30%). Batas
minimal jumlah transaksi yang dipakai adalah `max(min_count, ceil(min_support × jumlah
transaksi))`, sehingga pada periode besar ambang support langsung ikut besar. Kedua
bawaan ini diambil dari env `MIN_SUPPORT` dan `MIN_CONFIDENCE`.

Alasan pilihan bawaan tersebut: pada level `produk` (SKU) ambang 2% ke atas tidak
menghasilkan satu pun aturan pada periode 2025-10-01 s.d. 2026-10-31, karena satu SKU
hanya muncul pada sebagian kecil transaksi. Pada level `jenis` (bawaan) ambang yang sama
memberi 10 aturan pada segmen `Semua` untuk periode tersebut: `RAM → SSD` (support 3,11%,
confidence 54,50%, lift 7,19, 206 transaksi), `SSD → RAM`, pasangan
`Mouse Kabel ↔ Keyboard Kabel RGB` dan `Keyboard Kabel Biasa`, `Keyboard Wireless →
Mouse Wireless`, serta `Case Laptop → Laptop`. Rinciannya ada di
`docs/UJI-APRIORI-JENIS.md`.

Level `produk` tetap bisa dipakai dengan ambang yang lebih rendah bila memang
mencari pola per SKU, misalnya support `0.001` dengan confidence `0.5`.

`periode_mulai` dan `periode_akhir` wajib diisi dan `periode_mulai` tidak boleh melewati
`periode_akhir` (400). Jika ada analisis lain yang sedang berjalan, permintaan ditolak
dengan 409. Run yang ditinggalkan lebih dari 15 menit (misalnya server mati di tengah
analisis) ditandai `gagal` sebelum pengecekan konflik, sehingga tidak lagi memblokir
analisis berikutnya.

**Response (201):**
```json
{
  "data": {
    "id_run": 1,
    "parameter": {
      "periode_mulai": "2023-07-01",
      "periode_akhir": "2024-01-01",
      "min_support": 0.02,
      "min_confidence": 0.3,
      "min_count": 2,
      "filter_outlier": true
    },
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
      "total_rekomendasi": 25,
      "min_count_abs": 60
    }
  }
}
```

### GET /api/analisis/runs

Daftar run analisis. Setiap run membawa `level`, `min_support`, dan `min_confidence`
yang dipakai run tersebut, sehingga halaman tabel, grafik, kartu ringkasan, dan
rekomendasi bisa menampilkan level dan parameter yang sama.

### GET /api/analisis/runs/:id

Detail run analisis, termasuk `level` run tersebut.

### GET /api/analisis/rfm

Data RFM pelanggan.

**Query Params:**
- `id_run` (opsional): run ID, default run selesai terakhir
- `segmen`: filter segmen
- `search`: pencarian nama pelanggan
- `page`, `limit`: paginasi (default `page=1`, `limit=20`, maks `limit=100`)

**Response (200):**
```json
{
  "data": [
    {
      "id_pelanggan": 1,
      "nama_pelanggan": "Budi Santoso",
      "kota": "Bandung",
      "nama_platform": "Tokopedia",
      "order_terakhir": "2026-07-17 10:00:00",
      "recency": 5,
      "frequency": 12,
      "monetary": 45000000,
      "skor_r": 5,
      "skor_f": 5,
      "skor_m": 4,
      "segmen": "Champions"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 137, "total_pages": 7 },
  "ringkasan": {
    "Champions": {
      "jumlah_pelanggan": 20,
      "persentase": 14.6,
      "rata_recency": 5,
      "rata_frequency": 9.2,
      "rata_monetary": 42000000,
      "total_transaksi": 184,
      "total_monetary": 840000000
    }
  }
}
```

`ringkasan` selalu memuat seluruh tujuh segmen (termasuk yang kosong) dan dihitung
untuk seluruh run, bukan hanya hasil filter, agar kartu segmen tetap menampilkan
distribusi lengkap.

### GET /api/analisis/aturan

Aturan asosiasi. Paginasi dan filter dilakukan di sisi server.

**Query Params:**
- `id_run`: run ID
- `segmen`: filter segmen. **Bila tidak diisi, yang dikembalikan adalah aturan global
  (`Semua`)** dari periode run tersebut. Aturan per segmen hanya diambil bila
  segmennya diminta eksplisit, karena metriknya dihitung dari transaksi segmen
  sehingga tidak bisa dibandingkan dengan aturan global.
- `min_lift`: lift minimal, `0` tetap berlaku sebagai filter
- `page` (default 1), `limit` (default 20, maks 100)

**Response:**
```json
{
  "data": [
    {
      "id_aturan": 1,
      "segmen": "Semua",
      "antecedent": [66],
      "consequent": [94],
      "antecedent_names": ["Laptop ASUS"],
      "consequent_names": ["SSD Kingston 512GB"],
      "support": 0.26,
      "confidence": 0.82,
      "lift": 3.15,
      "conviction": 2.8,
      "support_consequent": 0.11,
      "bundle_transaksi": 89,
      "bundle_revenue": 112000000,
      "bundle_produk": ["Laptop ASUS", "SSD Kingston 512GB"]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 242, "total_pages": 13 },
  "ringkasan": {
    "total_rules": 242,
    "max_lift": 98.5,
    "max_confidence": 1,
    "max_support": 0.03333,
    "segmen": "Semua",
    "periode_mulai": "2025-10-01",
    "periode_akhir": "2026-10-31",
    "total_transaksi": 3904,
    "min_support": 0.001,
    "min_confidence": 0.5,
    "rule_lift_tertinggi": {
      "antecedent_names": ["Laptop ASUS"],
      "consequent_names": ["SSD Kingston 512GB"],
      "lift": 98.5,
      "confidence": 0.66,
      "support": 0.00113
    }
  }
}
```

`ringkasan` dihitung untuk seluruh aturan yang cocok dengan filter, bukan hanya
halaman yang diminta, sehingga kartu "Metrik Utama" selalu konsisten dengan filter
yang aktif. `periode_mulai`, `periode_akhir`, dan `total_transaksi` menunjukkan run
analisis yang dipakai, sehingga angka pada tabel bisa dibaca sebagai bagian dari
periode yang sama. `min_support` dan `min_confidence` adalah parameter yang dipakai
run tersebut, sehingga klien bisa menampilkan parameter yang sama dengan tabel.
`total_transaksi` adalah penyebut support dan confidence, jadi
`support × total_transaksi` selalu sama dengan `jumlah_transaksi` sebuah aturan.
`level` menunjukkan satuan item run tersebut (`produk` atau `jenis`), dan
`total_transaksi` mengikuti level itu: pada level `jenis`, transaksi tanpa pemetaan
jenis produk tidak ikut dihitung.

### GET /api/analisis/itemset

Frequent itemset, yaitu himpunan produk yang sering muncul bersama dalam satu
transaksi. Dipakai untuk visualisasi "Pola Transaksi Sering".

Itemset dihitung dari transaksi run dengan `min_support` milik run tersebut dan
minimal dua produk per himpunan. Filter confidence dan lift tidak dipakai, karena
itemset frequent menyatakan himpunan produk yang sering muncul bersama, bukan
aturan asosiasi. Karena itu itemset bisa lebih banyak daripada aturan, dan
jumlah transaksinya bisa lebih besar.

**Query Params:**
- `id_run` (wajib): run ID
- `limit` (default 10, maks 50): jumlah itemset teratas
- `level` (opsional): `produk` atau `jenis`. Tanpa parameter ini, level mengikuti
  run yang dipilih, sehingga itemset selalu sejajar dengan aturan run tersebut.

**Response:**
```json
{
  "data": [
    {
      "level": 2,
      "items": [66, 94],
      "item_names": ["Laptop ASUS", "SSD Kingston 512GB"],
      "support": 0.0119,
      "jumlah_transaksi": 46
    }
  ],
  "meta": {
    "total": 271,
    "limit": 10,
    "total_transaksi": 3904,
    "min_support": 0.001,
    "batas_efektif": 4,
    "periode_mulai": "2025-10-01",
    "periode_akhir": "2026-10-31",
    "level": "produk"
  }
}
```

`batas_efektif` adalah batas minimum jumlah transaksi yang dipakai menghitung
itemset, yaitu `max(min_count, ceil(min_support × total_transaksi))`.

Pada run level `jenis`, `items` dan `item_names` berisi nama jenis produk, misalnya
`["RAM", "SSD"]`.

### GET /api/analisis/rekomendasi

Rekomendasi.

**Query Params:**
- `id_run`, `jenis`: cross_sell, personalisasi, targeting_segmen, waktu_platform, prioritas_stok,
  repeat_laptop, laptop_terlaris, stok_persediaan, tren_kategori
- `prioritas`: tinggi, sedang, rendah
- `segmen`

#### Rekomendasi berbasis aturan

Selain rekomendasi dari aturan asosiasi, setiap run analisis menghasilkan
rekomendasi berbasis aturan bisnis. Semuanya memakai periode run yang dipilih,
setiap rekomendasi memuat masalah (`judul`), angka pendukung (`dasar_data`),
dan tindakan (`deskripsi_aksi`).

| Jenis | Indikator | Batas bawaan | Env |
|-------|-----------|--------------|-----|
| `repeat_laptop` | Persentase pembeli laptop yang membeli laptop lagi per segmen RFM | minimal 10% | `REK_LAPTOP_REPEAT_MIN` |
| `laptop_terlaris` | Peringkat unit dan omzet laptop per merek, kategori, dan produk | 5 baris teratas per dimensi | `REK_LAPTOP_RANK_TOP` |
| `stok_persediaan` | Hari persediaan aksesoris (stok ÷ rata-rata unit terjual per hari) | maksimal 90 hari, jendela 90 hari | `REK_STOK_HARI_MAKS`, `REK_STOK_WINDOW_HARI` |
| `tren_kategori` | Penurunan omzet kategori bulan lengkap terakhir dibanding bulan sebelumnya | minimal turun 15% | `REK_TREN_TURUN_MIN` |
| `waktu_platform` | Rata-rata penjualan live per hari dan jam | minimal 5 sesi per slot, 3 slot terbaik | `REK_SLOT_MIN_SESI`, `REK_SLOT_TOP` |

Merek diambil dari kata pertama `nama_produk` karena tabel `produk` tidak
memiliki kolom merek. Tipe (seri) dan spesifikasi produk tidak dipisah karena
keduanya tidak tersedia sebagai kolom terstruktur; keduanya tetap terbaca dari
nama produk.

### GET /api/analisis/pusat-rekomendasi

Data tampilan Pusat Rekomendasi. Dipakai oleh halaman Pusat Rekomendasi.

Halaman ini tidak memakai pemilih run: analisis berjalan otomatis di backend
setiap kali impor data berhasil (level jenis, support 2%, confidence 30%).
Karena itu `id_run` bersifat opsional.

**Query Params:**
- `id_run`: id run analisis, opsional. Tanpa isian, dipakai run selesai terbaru.

Angka diambil langsung dari data transaksi pada periode run tersebut, sehingga
tampilan selalu sesuai periode run yang dipakai.

**Response `data`:**

| Field | Isi |
|-------|-----|
| `id_run`, `level` | Run yang dipakai dan level analisisnya |
| `periode` | `{mulai, selesai}` periode data yang dianalisis |
| `diperbarui` | Waktu selesai analisis terakhir |
| `parameter` | `min_support` dan `min_confidence` run tersebut |
| `ringkasan` | `{total, prioritas_tinggi, sudah_dijalankan}` |
| `rekomendasi` | Daftar kartu rekomendasi, lihat di bawah |

Setiap butir pada `rekomendasi` punya:

| Field | Isi |
|-------|-----|
| `kunci` | Sidik jari identitas rekomendasi, dipakai sebagai kunci status |
| `jenis` | Jenis rekomendasi, misal `cross_sell`, `tren_kategori` |
| `kategori` | Tab yang memuatnya: `penjualan`, `produk`, `pelanggan`, atau `live` |
| `sumber` | Label sumber analisis, misal `Apriori · cross-sell` |
| `sumber_kode` | Kode sumber, misal `apriori`, `rfm`, `tren`, `stok`, `live` |
| `prioritas` | `tinggi`, `sedang`, atau `rendah` |
| `judul` | Judul kartu |
| `masalah` | Masalah singkat yang ditunjuk kartu |
| `angka` | Daftar angka pendukung `{label, nilai}` |
| `aksi` | Tindakan yang disarankan |
| `detail` | Rincian tambahan, opsional (lihat di bawah) |
| `sudah_dijalankan` | Penanda tindakan sudah dikerjakan |
| `ditandai_pada` | Waktu penandaan terakhir |

Rincian pada `detail` bergantung jenisnya: `aturan` berisi
`{beli, tawarkan, jumlah_transaksi, keyakinan}` untuk personalisasi, dan
`peringkat` berisi `{nama, unit, omzet}` untuk laptop terlaris.

Confidence hanya muncul pada rekomendasi Apriori dan memakai nilai asli
aturan. Potensi pendapatan, effort, dan persentase kenaikan tidak ditampilkan.

### PATCH /api/analisis/pusat-rekomendasi/status

Menandai sebuah rekomendasi sebagai sudah dijalankan, atau membatalkan
penandaan tersebut.

**Body:**

| Field | Isi |
|-------|-----|
| `kunci` | Sidik jari identitas rekomendasi (wajib) |
| `jenis` | Jenis rekomendasi (wajib) |
| `judul` | Judul rekomendasi saat ditandai (wajib) |
| `sudah_dijalankan` | `true` untuk menandai, `false` untuk membatalkan |

Status disimpan pada tabel `status_rekomendasi` dengan `kunci` sebagai kunci
utama. Karena kunci berasal dari identitas rekomendasi (jenis + objek yang
ditunjuk), status tetap menempel pada rekomendasi yang sama setelah analisis
berikutnya selesai.

**Response `data`:** `{kunci, sudah_dijalankan, ditandai_pada}`

### GET /api/analisis/produk-terlaris

Produk terlaris.

### GET /api/analisis/performa-live

Performa live streaming. Dipakai oleh halaman Analisis Live.

**Query Params:**
- `dari`, `sampai`: rentang tanggal (YYYY-MM-DD) pada jadwal live
- `id_platform`: batasi ke satu platform (id_platform). Kosong berarti semua platform

**Response `data`:**
- `ringkasan`: `{ jumlah_sesi, jumlah_platform, total_penjualan, total_views, total_orders,
  total_produk_terjual, engagement_rate, rata_penjualan, rata_views }`. `engagement_rate` adalah
  persentase (like + komentar + share) dibanding tayangan.
- `per_hari`: satu baris per hari (Senin–Minggu), berisi jumlah sesi, total dan rata-rata
  penjualan, tayangan, engagement, pesanan, dan unit terjual.
- `per_jam`: satu baris per jam mulai sesi, berisi jumlah sesi, total dan rata-rata penjualan,
  tayangan, dan engagement.
- `per_platform`: satu baris per platform live, berisi jumlah sesi, total dan rata-rata penjualan,
  tayangan, engagement, pesanan, unit terjual, dan porsi penjualan (persen).
- `per_hari_platform`: penjualan dan tayangan per kombinasi hari dan platform, untuk grafik
  penjualan live per hari.
- `slot_terbaik`: kombinasi hari, jam, dan platform dengan rata-rata penjualan tertinggi
  (minimal dua sesi), lengkap dengan tayangan, engagement, dan total penjualan.
- `produk_terlaris`: produk yang paling banyak terjual selama live, lengkap dengan jumlah
  terjual, omzet, dan jumlah sesi.

### GET /api/analisis/penjualan

Analisis penjualan. Dipakai oleh halaman Analisis Penjualan (tab Ringkasan, Produk,
Platform, Kategori, dan Pelanggan).

**Query Params:**
- `dimensi`: ringkasan, produk, lambat, platform, jam, kategori, pelanggan
- `dari`, `sampai`: rentang tanggal (YYYY-MM-DD). Harus diisi bersamaan dan `dari` tidak boleh
  melewati `sampai`. Bila salah satu tidak valid, balas 400.
- `bulan`: jumlah bulan terakhir (1, 3, 6, 7, 12) bila `dari`/`sampai` tidak diisi
- `hari`: jumlah hari terakhir (7, 30, 90, 180, 365) sebagai alternatif `bulan`
- `id_run`: id run analisis, wajib untuk dimensi `pelanggan`
- `limit`: batas baris (produk, lambat)

Semua dimensi memakai periode yang sama. `dari`/`sampai` juga berlaku pada `ringkasan`,
termasuk tren bulanan dan perbandingan mingguan.

**Response per dimensi:**
- `ringkasan`: `{ ringkasan, tren_bulanan, perbandingan_mingguan, insight }`
  - `tren_bulanan`: satu baris per bulan dalam periode, lengkap dengan pertumbuhan month-over-month.
    Bila periode bulat, bulan pertama memiliki `pertumbuhan` null.
  - `perbandingan_mingguan`: satu baris per potongan 7 hari dari tanggal `dari` sampai `sampai`,
    beserta `tanggal_mulai` dan `tanggal_selesai`. Tiap baris memuat omzet (`total`) dan
    jumlah aktivitas (`marketplace.jumlah_transaksi`, `live.jumlah_sesi`) untuk grafik tren
    jumlah transaksi. Tanpa `dari`/`sampai` dipakai 4 minggu terakhir.
- `produk`: data produk terlaris, `meta.rata_pertumbuhan`
- `lambat`: produk dengan perputaran rendah beserta label Perattention/Kritis
- `platform`: penjualan per platform beserta porsi persen
- `jam`: penjualan per jam
- `kategori`: penjualan per kategori beserta jumlah produk dan porsi persen
- `pelanggan`: `{ segmen, ringkasan, periode }` karakteristik RFM per segmen.
  `periode` berisi `{ id_run, periode_mulai, periode_akhir, total_transaksi,
  min_support, min_confidence }` dari run yang dipakai, sehingga angka pada kartu
  ringkasan RFM bisa dibandingkan dengan aturan asosiasi di tab Produk.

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
