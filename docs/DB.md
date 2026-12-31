# Database Technovo - Ringkasan Skema

Database: `technovo` (MySQL 8+, utf8mb4)

## Daftar Tabel

1. [analisis_run](#analisis_run) - Catatan eksekusi analisis Apriori
2. [aturan_asosiasi](#aturan_asosiasi) - Aturan asosiasi hasil Apriori
3. [bonus_host](#bonus_host) - Bonus host berdasarkan laporan live
4. [detail_pesanan](#detail_pesanan) - Item-item dalam pesanan
5. [detail_produk_live](#detail_produk_live) - Produk terjual dalam laporan live
6. [jadwal_live](#jadwal_live) - Jadwal sesi live shopping
6. [kategori_produk](#kategori_produk) - Kategori produk
7. [kondisi_produk](#kondisi_produk) - Kondisi produk (BARU, dll)
8. [konfigurasi_bonus](#konfigurasi_bonus) - Aturan bonus host
9. [laporan_live](#laporan_live) - Laporan hasil live shopping
10. [log_aktivitas](#log_aktivitas) - Log aktivitas pengguna
11. [notifikasi](#notifikasi) - Notifikasi pengguna
12. [pelanggan](#pelanggan) - Data pelanggan
13. [pesanan](#pesanan) - Header pesanan marketplace
14. [platform](#platform) - Platform marketplace dan live
15. [produk](#produk) - Katalog produk
16. [rekomendasi](#rekomendasi) - Rekomendasi dari hasil analisis
17. [riwayat_import](#riwayat_import) - Riwayat import Excel
18. [riwayat_stok](#riwayat_stok) - Riwayat perubahan stok
19. [segmentasi_rfm](#segmentasi_rfm) - Segmentasi pelanggan RFM
20. [status_rekomendasi](#status_rekomendasi) - Penanda rekomendasi yang sudah dijalankan
21. [users](#users) - Akun pengguna sistem

---

## analisis_run

Catatan eksekusi analisis Apriori dan segmentasi RFM.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_run | int(11) PK AUTO_INCREMENT | ID runs |
| id_user | int(11) FK → users | User yang menjalankan |
| periode_mulai | date | Tanggal mulai analisis |
| periode_akhir | date | Tanggal akhir analisis |
| min_support | decimal(6,5) DEFAULT 0.01000 | Minimum support (CHECK: 0-1) |
| min_confidence | decimal(6,5) DEFAULT 0.50000 | Minimum confidence (CHECK: 0-1) |
| status | ENUM('proses','selesai','gagal') | Status analisis |
| started_at | datetime DEFAULT current_timestamp | Waktu mulai |
| finished_at | datetime NULL | Waktu selesai |

**Constraint:**
- CHECK: `periode_akhir >= periode_mulai`

---

## aturan_asosiasi

Aturan asosiasi hasil algoritma Apriori.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_aturan | int(11) PK AUTO_INCREMENT | ID aturan |
| id_run | int(11) FK → analisis_run | Runs analisis |
| segmen | varchar(30) | Segmen pelanggan target |
| antecedent | longtext JSON | Item antecedent (CHECK json_valid) |
| consequent | longtext JSON | Item consequent (CHECK json_valid) |
| support | decimal(6,5) | Nilai support (CHECK: 0-1) |
| confidence | decimal(6,5) | Nilai confidence (CHECK: 0-1) |
| lift | decimal(8,4) | Nilai lift (CHECK: >= 0) |
| jumlah_transaksi | int(11) | Jumlah transaksi mendukung |

**Index:** `idx_aturan_run_segmen (id_run, segmen)`

---

## bonus_host

Bonus host berdasarkan performa live shopping.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_bonus | int(11) PK AUTO_INCREMENT | ID bonus |
| id_host | int(11) FK → users | Host yang menerima bonus |
| id_laporan | int(11) FK → laporan_live UNIQUE | Laporan live terkait |
| id_konfigurasi | int(11) FK → konfigurasi_bonus | Konfigurasi bonus digunakan |
| jumlah_bonus | decimal(12,2) DEFAULT 0.00 | Jumlah bonus |
| periode | char(7) | Periode (YYYY-MM) |
| status | ENUM('estimasi','final') DEFAULT 'estimasi' | Status bonus |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

**Index:** `idx_bonus_host_periode (id_host, periode)`

---

## detail_pesanan

Item-item dalam pesanan marketplace.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_detail | int(11) PK AUTO_INCREMENT | ID detail |
| id_pesanan | int(11) FK → pesanan | Pesanan induk |
| id_produk | int(11) FK → produk | Produk yang dipesan |
| qty | int(11) | Jumlah (CHECK: > 0) |
| harga_satuan | decimal(12,2) | Harga per unit (CHECK: >= 0) |
| subtotal | decimal(14,2) | Subtotal |

**Constraint CHECK:**
- `qty > 0`
- `harga_satuan >= 0`

---

## jadwal_live

Jadwal sesi live shopping.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_jadwal | int(11) PK AUTO_INCREMENT | ID jadwal |
| id_host | int(11) FK → users | Host penjadwal |
| id_platform | int(11) FK → platform | Platform live |
| judul | varchar(150) | Judul live |
| tanggal | date | Tanggal live |
| jam_mulai | time | Jam mulai |
| jam_selesai | time | Jam selesai (CHECK: > jam_mulai) |
| status | ENUM('terjadwal','berlangsung','selesai','dibatalkan') | Status |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

**Index:** `idx_jadwal_host_tanggal (id_host, tanggal)`, `idx_jadwal_tanggal (tanggal)`

---

## kategori_produk

Kategori produk.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_kategori | int(11) PK AUTO_INCREMENT | ID kategori |
| nama_kategori | varchar(50) UNIQUE | Nama kategori |

---

## kondisi_produk

Kondisi produk (misalnya: BARU, SANGAT BAIK, BAIK, dll).

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_kondisi | int(11) PK AUTO_INCREMENT | ID kondisi |
| nama_kondisi | varchar(30) UNIQUE | Nama kondisi |

---

## konfigurasi_bonus

Aturan konfigurasi bonus untuk host.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_konfigurasi | int(11) PK AUTO_INCREMENT | ID konfigurasi |
| nama_konfigurasi | varchar(100) | Nama aturan bonus |
| tipe_bonus | ENUM('persentase','nominal') | Tipe bonus |
| nilai | decimal(12,2) | Nilai bonus |
| min_penjualan | decimal(14,2) | Minimum penjualan untuk eligible |
| berlaku_mulai | date | Tanggal berlaku mulai |
| berlaku_sampai | date NULL | Tanggal berlaku sampai |
| status | ENUM('aktif','nonaktif') DEFAULT 'aktif' | Status |

---

## laporan_live

Laporan hasil live shopping.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_laporan | int(11) PK AUTO_INCREMENT | ID laporan |
| id_jadwal | int(11) FK → jadwal_live UNIQUE | Jadwal terkait |
| views | int(11) DEFAULT 0 | Jumlah penayangan |
| likes | int(11) DEFAULT 0 | Jumlah like |
| comments | int(11) DEFAULT 0 | Jumlah komentar |
| shares | int(11) DEFAULT 0 | Jumlah share |
| produk_terjual | int(11) DEFAULT 0 | Jumlah produk terjual |
| total_penjualan | decimal(14,2) DEFAULT 0.00 | Total penjualan |
| total_orders | int(11) DEFAULT 0 | Total pesanan yang dilaporkan |
| peak_viewers | int(11) NULL | Peak viewer |
| product_clicks | int(11) NULL | Klik produk |
| catatan | text NULL | Evaluasi live |
| kendala | text NULL | Kendala live |
| catatan_performa | text NULL | Catatan performa |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

## detail_produk_live

Baris produk yang dilaporkan terjual selama sesi live. Nilai harga dan subtotal disimpan sebagai snapshot `DECIMAL`, dan penghapusan laporan menghapus detail terkait.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id | int PK AUTO_INCREMENT | ID detail |
| laporan_live_id | int FK -> laporan_live | Laporan induk |
| produk_id | int FK -> produk | Produk master |
| qty_terjual | int | Kuantitas terjual (> 0) |
| harga_jual | decimal(12,2) | Snapshot harga jual |
| subtotal | decimal(14,2) | Qty × harga jual |
| created_at | timestamp | Waktu dibuat |

---

## log_aktivitas

Log aktivitas semua pengguna.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_log | int(11) PK AUTO_INCREMENT | ID log |
| id_user | int(11) FK → users | User pelaku |
| aksi | varchar(50) | Aksi (login, create, update, delete, dll) |
| modul | varchar(50) | Modul yang diakses |
| deskripsi | text NULL | Detail aktivitas |
| created_at | datetime DEFAULT current_timestamp | Waktu aksi |

**Index:** `idx_log_created (created_at)`, `idx_log_user (id_user, created_at)`

---

## notifikasi

Notifikasi untuk pengguna.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_notifikasi | int(11) PK AUTO_INCREMENT | ID notifikasi |
| id_user | int(11) FK → users | Tujuan notifikasi |
| judul | varchar(100) | Judul notifikasi |
| pesan | text | Isi notifikasi |
| sudah_dibaca | tinyint(1) DEFAULT 0 | Sudah dibaca |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

**Index:** `idx_notif_user_baca (id_user, sudah_dibaca)`

---

## pelanggan

Data pelanggan marketplace.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_pelanggan | int(11) PK AUTO_INCREMENT | ID pelanggan |
| nama | varchar(100) | Nama lengkap |
| no_hp | varchar(20) NULL | Nomor HP |
| email | varchar(100) NULL | Email |
| kota | varchar(50) NULL | Kota |
| created_at | datetime DEFAULT current_timestamp | Waktu registrasi |

---

## pesanan

Header pesanan marketplace.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_pesanan | int(11) PK AUTO_INCREMENT | ID pesanan |
| no_pesanan | varchar(30) UNIQUE | Nomor pesanan |
| id_pelanggan | int(11) FK → pelanggan | Pelanggan |
| id_platform | int(11) FK → platform | Platform pemesanan |
| id_user | int(11) FK → users | Admin/petugas |
| tanggal_pesanan | datetime | Tanggal pesanan |
| total_item | int(11) DEFAULT 0 | Total item |
| total_harga | decimal(14,2) DEFAULT 0.00 | Total harga |
| status | ENUM('baru','diproses','dikirim','selesai','dibatalkan') | Status pesanan |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

**Index:** `idx_pesanan_tanggal (tanggal_pesanan)`, `idx_pesanan_pelanggan (id_pelanggan, tanggal_pesanan)`, `idx_pesanan_status (status)`

---

## platform

Platform marketplace dan live shopping.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_platform | int(11) PK AUTO_INCREMENT | ID platform |
| nama_platform | varchar(50) UNIQUE | Nama platform |
| jenis | ENUM('marketplace','live','keduanya') | Jenis platform |
| status | ENUM('aktif','nonaktif') DEFAULT 'aktif' | Status |

---

## produk

Katalog produk laptop dan Chromebook.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_produk | int(11) PK AUTO_INCREMENT | ID produk |
| kode_sku | varchar(30) UNIQUE | Kode SKU |
| nama_produk | varchar(150) | Nama produk |
| id_kategori | int(11) FK → kategori_produk | Kategori |
| id_kondisi | int(11) FK → kondisi_produk | Kondisi |
| harga_jual | decimal(12,2) | Harga jual |
| stok | int(11) DEFAULT 0 | Stok tersedia (CHECK: >= 0) |
| stok_minimum | int(11) DEFAULT 5 | Minimal stok alert |
| status | ENUM('aktif','nonaktif') DEFAULT 'aktif' | Status produk |

**Index:** `fk_produk_id_kategori (id_kategori)`, `fk_produk_id_kondisi (id_kondisi)`

---

## rekomendasi

Rekomendasi yang dihasilkan dari hasil analisis.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_rekomendasi | int(11) PK AUTO_INCREMENT | ID rekomendasi |
| id_run | int(11) FK → analisis_run | Runs analisis |
| id_aturan | int(11) FK → aturan_asosiasi NULL | Aturan terkait |
| jenis | ENUM('cross_sell','targeting_segmen','personalisasi','waktu_platform','prioritas_stok','repeat_laptop','laptop_terlaris','stok_persediaan','tren_kategori') | Jenis rekomendasi |
| judul | varchar(150) | Judul rekomendasi |
| deskripsi_aksi | text | Langkah aksi |
| segmen_target | varchar(30) NULL | Segmen target |
| prioritas | ENUM('tinggi','sedang','rendah') DEFAULT 'sedang' | Prioritas |
| dasar_data | text | Dasar data rekomendasi |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |

**Index:** `idx_rekom_run_prioritas (id_run, prioritas)`

Nilai enum `repeat_laptop`, `laptop_terlaris`, `stok_persediaan`, dan
`tren_kategori` ditambahkan lewat `backend/migrations/20261226_rekomendasi_jenis.sql`.
Rekomendasi dengan jenis baru hanya dapat disimpan setelah migrasi itu dijalankan.

---

## riwayat_import

Riwayat import data dari file Excel.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_import | int(11) PK AUTO_INCREMENT | ID import |
| id_user | int(11) FK → users | User yang import |
| jenis_data | ENUM('pesanan','laporan_live','jadwal_live') | Jenis data diimport |
| nama_file | varchar(150) | Nama file |
| total_baris | int(11) | Total baris di file |
| baris_berhasil | int(11) | Baris berhasil diimport |
| baris_gagal | int(11) | Baris gagal |
| status | ENUM('berhasil','sebagian','gagal') | Status import |
| created_at | datetime DEFAULT current_timestamp | Waktu import |

---

## riwayat_stok

Riwayat perubahan stok produk.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_riwayat | int(11) PK AUTO_INCREMENT | ID riwayat |
| id_produk | int(11) FK → produk | Produk |
| id_user | int(11) FK → users | User penanggung jawab |
| tipe | ENUM('masuk','keluar','penyesuaian') | Tipe perubahan |
| jumlah | int(11) | Jumlah perubahan |
| stok_sebelum | int(11) | Stok sebelum perubahan |
| stok_sesudah | int(11) | Stok setelah perubahan |
| keterangan | text NULL | Catatan perubahan |
| tanggal | datetime DEFAULT current_timestamp | Waktu perubahan |

**Index:** `idx_riwayat_produk_tanggal (id_produk, tanggal)`

---

## segmentasi_rfm

Segmentasi pelanggan berdasarkan analisis RFM.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_segmentasi | int(11) PK AUTO_INCREMENT | ID segmentasi |
| id_run | int(11) FK → analisis_run | Runs analisis |
| id_pelanggan | int(11) FK → pelanggan | Pelanggan |
| recency | int(11) | Hari sejak transaksi terakhir |
| frequency | int(11) | Jumlah transaksi |
| monetary | decimal(14,2) | Total pengeluaran |
| skor_r | tinyint(4) | Skor Recency (CHECK: 1-5) |
| skor_f | tinyint(4) | Skor Frequency (CHECK: 1-5) |
| skor_m | tinyint(4) | Skor Monetary (CHECK: 1-5) |
| segmen | varchar(30) | Nama segmen |

**Index:** `idx_rfm_run_segmen (id_run, segmen)`, `idx_rfm_pelanggan (id_pelanggan)`

---

## status_rekomendasi

Penanda "sudah dijalankan" untuk setiap rekomendasi pada Pusat Rekomendasi.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| kunci | varchar(64) PK | Sidik jari identitas rekomendasi (jenis + objek yang ditunjuk) |
| jenis | varchar(30) | Jenis rekomendasi |
| judul | varchar(150) | Judul rekomendasi saat ditandai |
| sudah_dijalankan | tinyint(1) DEFAULT 0 | 1 bila tindakan sudah dikerjakan |
| ditandai_pada | datetime NULL | Waktu penandaan terakhir |
| created_at | datetime DEFAULT current_timestamp | Waktu dibuat |
| updated_at | datetime DEFAULT current_timestamp ON UPDATE current_timestamp | Waktu diubah |

**Index:** `idx_status_jenis (jenis)`

Tabel ini dibuat lewat `backend/migrations/20261227_status_rekomendasi.sql`. Kunci
berasal dari identitas rekomendasi, bukan dari `id_rekomendasi`, sehingga status
tetap menempel pada rekomendasi yang sama setelah analisis dijalankan ulang.

---

## users

Akun pengguna sistem.

| Kolom | Tipe | Keterangan |
|-------|------|------------|
| id_user | int(11) PK AUTO_INCREMENT | ID user |
| nama | varchar(100) | Nama lengkap |
| email | varchar(100) UNIQUE | Email (login) |
| password_hash | varchar(255) | Hash password (bcrypt) |
| role | ENUM('leader','admin_operasional','host') | Peran user |
| status | ENUM('aktif','nonaktif') DEFAULT 'aktif' | Status akun |
| created_at | datetime DEFAULT current_timestamp | Waktu registrasi |

**Roles:**
- `leader` - Manajer/pemimpin tim
- `admin_operasional` - Admin operasional
- `host` - Host live shopping

---

## Relasi Antar Tabel

```
users ─┬─→ analisis_run
       ├─→ bonus_host ────────────────────→ konfigurasi_bonus
       │                                    └─→ laporan_live ──→ jadwal_live ──→ platform
       ├─→ jadwal_live ────────────────────┘
       ├─→ log_aktivitas
       ├─→ notifikasi
       ├─→ pesanan ──→ pelanggan
       │        └─→ platform
       ├─→ riwayat_import
       ├─→ riwayat_stok ──→ produk
       │                   ├─→ kategori_produk
       │                   └─→ kondisi_produk
       └─→ segmentasi_rfm ──→ pelanggan
              └─→ aturan_asosiasi ──→ rekomendasi
```
