# Audit Selisih Data Pesanan Marketplace (Okt 2025 - Okt 2026)

Dokumen ini membandingkan isi database dengan dua file ekspor marketplace:

- `Pesanan_Shopee_Okt2025-Okt2026 (1).xlsx` (sheet `orders`, 1.642 baris data)
- `Pesanan_TikTok_Okt2025-Okt2026.xlsx` (sheet `OrderSKUList`, 10.188 baris data)

Skrip audit: `backend/scripts/audit-pesanan.mjs` (hanya membaca, tidak menambah atau mengubah transaksi).

Dokumen ini memuat dua keadaan: **sebelum impor** (bagian 1-5, hasil audit awal 24 Des 2026 sebelum
perubahan data) dan **sesudah impor TikTok** (bagian 6-8).

## 1. Ringkasan angka (sebelum impor)

| Tahap | Shopee | TikTok Shop | Total |
|-------|--------|-------------|-------|
| Pesanan unik di file ekspor | 1.000 | 6.185 | 7.185 |
| Dikurangi pesanan dibatalkan | 62 | 371 | 433 |
| **Pesanan tanpa pembatalan (angka 6.752)** | **938** | **5.814** | **6.752** |
| Pesanan di database | 907 | 3.060 | 3.967 |
| Transaksi yang dipakai analisis | – | – | 3.920 |
| Transaksi setelah preprocessing | – | – | **3.904** |

Selisih 6.752 - 3.967 = 2.785 pesanan, dan 3.967 - 3.904 = 63 transaksi.

## 2. Rekonsiliasi per platform (sebelum impor)

### 2.1 Shopee - selisih kecil, penyebabnya satu aturan

| Kelompok | Jumlah | Keterangan |
|----------|--------|------------|
| Dibatalkan | 62 | Tidak diimpor, sesuai aturan |
| Seluruhnya retur (qty 0) | 19 | Tidak diimpor, sesuai aturan |
| Lolos impor | 919 | 907 sudah di DB, **12 belum di DB** |
| Di antaranya retur sebagian | 12 | Qty sudah dikurangi barang yang diretur, tetapi versi impor lama membuangnya |

Basis harga yang dipakai saat impor: **setelah diskon** (`Harga Setelah Diskon`). Dicocokkan baris per baris,
907 dari 907 pesanan di database menghasilkan nilai `total_harga` yang identik dengan file ekspor.

### 2.2 TikTok Shop - selisih besar, penyebabnya data yang belum diimpor

| Kelompok | Jumlah | Keterangan |
|----------|--------|------------|
| Dibatalkan | 371 | Tidak diimpor, sesuai aturan |
| Seluruhnya retur (qty 0) | 80 | 47 di DB sebagai pesanan kosong (total 0, tanpa detail), 33 belum di DB |
| Lolos impor | 5.734 | 3.013 sudah di DB, **2.721 belum di DB** |
| Di antaranya retur sebagian | 68 | 32 sudah di DB, 36 belum di DB |

Basis harga yang dipakai saat impor: **setelah semua diskon** (`SKU Subtotal After Discount`). Dicocokkan baris
per baris, 3.013 dari 3.013 pesanan di database menghasilkan nilai `total_harga` yang identik dengan file ekspor.

**Titik potong data TikTok di database: 10 Mei 2026 02:26:39.** Setiap pesanan di file ekspor dengan tanggal
sebelum titik potong tersebut sudah ada di database (kecuali yang dibatalkan). Sebaliknya, tidak ada satu pun
pesanan di database yang tanggalnya melewati titik potong itu. Rinciannya:

- File ekspor: 3.288 pesanan sebelum titik potong, 2.897 pesanan sesudahnya.
- Yang sebelum titik potong tetapi tidak ada di DB: 228 pesanan, semuanya berstatus `Canceled`.
- Yang sesudah titik potong tetapi ada di DB: 0 pesanan.

Artinya database berisi **seluruh** pesanan TikTok non-batal sampai 10 Mei 2026, dan **tidak ada** pesanan TikTok
setelah tanggal itu.

## 3. Tabel per bulan (sebelum impor)

Kolom `file` = pesanan unik di file ekspor, `batal` = pesanan dibatalkan, `retur_penuh` = pesanan yang seluruh
barangnya diretur, `lolos` = pesanan yang lolos aturan impor, `lolos_di_db` = sudah ada di database,
`lolos_belum_db` = belum ada di database, `db` = jumlah pesanan di database.

| Bulan | Platform | file | batal | retur_penuh | lolos | lolos_di_db | lolos_belum_db | db |
|-------|----------|------|-------|-------------|-------|-------------|---------------|-----|
| 2025-10 | Shopee | 41 | 5 | 2 | 34 | 34 | 0 | 34 |
| 2025-10 | TikTok Shop | 169 | 5 | 2 | 162 | 162 | 0 | 164 |
| 2025-11 | Shopee | 63 | 5 | 0 | 58 | 58 | 0 | 58 |
| 2025-11 | TikTok Shop | 392 | 30 | 3 | 359 | 359 | 0 | 362 |
| 2025-12 | Shopee | 113 | 8 | 2 | 103 | 103 | 0 | 103 |
| 2025-12 | TikTok Shop | 587 | 45 | 11 | 531 | 531 | 0 | 542 |
| 2026-01 | Shopee | 71 | 5 | 2 | 64 | 62 | 2 | 62 |
| 2026-01 | TikTok Shop | 485 | 31 | 6 | 448 | 448 | 0 | 454 |
| 2026-02 | Shopee | 87 | 3 | 2 | 82 | 82 | 0 | 82 |
| 2026-02 | TikTok Shop | 502 | 48 | 7 | 447 | 447 | 0 | 454 |
| 2026-03 | Shopee | 77 | 8 | 1 | 68 | 67 | 1 | 67 |
| 2026-03 | TikTok Shop | 518 | 27 | 7 | 484 | 484 | 0 | 491 |
| 2026-04 | Shopee | 65 | 5 | 3 | 57 | 57 | 0 | 57 |
| 2026-04 | TikTok Shop | 463 | 30 | 7 | 426 | 426 | 0 | 433 |
| 2026-05 | Shopee | 80 | 0 | 0 | 80 | 78 | 2 | 78 |
| 2026-05 | TikTok Shop | 495 | 24 | 9 | 462 | 156 | **306** | 160 |
| 2026-06 | Shopee | 61 | 4 | 1 | 56 | 56 | 0 | 56 |
| 2026-06 | TikTok Shop | 464 | 29 | 5 | 430 | 0 | **430** | 0 |
| 2026-07 | Shopee | 70 | 3 | 1 | 66 | 65 | 1 | 65 |
| 2026-07 | TikTok Shop | 455 | 23 | 1 | 431 | 0 | **431** | 0 |
| 2026-08 | Shopee | 61 | 2 | 2 | 57 | 56 | 1 | 56 |
| 2026-08 | TikTok Shop | 522 | 25 | 9 | 488 | 0 | **488** | 0 |
| 2026-09 | Shopee | 97 | 5 | 1 | 91 | 88 | 3 | 88 |
| 2026-09 | TikTok Shop | 543 | 28 | 6 | 509 | 0 | **509** | 0 |
| 2026-10 | Shopee | 114 | 9 | 2 | 103 | 101 | 2 | 101 |
| 2026-10 | TikTok Shop | 577 | 26 | 7 | 544 | 0 | **544** | 0 |
| 2026-11 | TikTok Shop | 13 | 0 | 0 | 13 | 0 | **13** | 0 |

Per platform per bulan, penyebab selisihnya:

- **Shopee, Okt 2025 - Apr 2026**: tidak ada selisih. 1 pesanan per bulan yang belum masuk database adalah retur
  sebagian (bulan dengan transaksi paling banyak: Jan 2, Mar 1).
- **Shopee, Mei - Okt 2026**: 1 - 3 pesanan per bulan yang belum masuk database, semuanya retur sebagian.
  Total 12 pesanan retur sebagian Shopee yang belum diimpor.
- **TikTok Shop, Okt 2025 - Apr 2026**: tidak ada pesanan yang hilang. Selisih `db` yang lebih besar daripada
  `lolos_di_db` berasal dari pesanan yang seluruh barangnya diretur: pesanan ini pernah masuk ke database sebagai
  pesanan kosong (`total_harga` 0 tanpa baris detail).
- **TikTok Shop, Mei 2026**: 306 pesanan sudah lewat titik potong 10 Mei 2026 pukul 02:26, belum diimpor.
- **TikTok Shop, Jun - Nov 2026**: seluruh pesanan pada bulan ini belum diimpor (2.415 pesanan).

## 4. Sisi analisis: dari 3.967 pesanan ke 3.904 transaksi

Run analisis terbaru (periode 2025-10-01 s.d. 2026-10-31):

| Tahap | Jumlah | Keterangan |
|-------|--------|------------|
| Pesanan di database (bukan dibatalkan) | 3.967 | 907 Shopee + 3.060 TikTok Shop |
| Dikurangi pesanan tanpa baris detail | 47 | Pesanan retur penuh: `total_harga` 0, tidak ada baris detail, tidak menyumbang transaksi |
| Transaksi dengan minimal satu item | 3.920 | Dasar perhitungan RFM dan Apriori |
| Dikurangi outlier (IQR, k = 3) | 16 | Transaksi dengan `total_harga` di atas 6.430.000 dibuang |
| **Transaksi dipakai analisis** | **3.904** | Angka yang muncul pada laporan |

Jadi selisih 6.752 ke 3.904 terbagi menjadi dua tahap:

| Tahap | Selisih | Rincian |
|-------|---------|---------|
| File ekspor ke database | 2.785 | TikTok belum diimpor 2.754 (2.721 lolos + 33 retur penuh, semuanya setelah 10 Mei 2026 02:26) dan Shopee belum diimpor 31 (19 retur penuh + 12 retur sebagian) |
| Database ke analisis | 63 | 47 pesanan tanpa baris detail + 16 outlier |

Selisih 2.785 + 63 = 2.848, sama dengan 6.752 - 3.904.

## 5. Usulan perbaikan (sebelum impor)

Tidak ada transaksi yang ditambahkan atau diubah dalam audit ini. Perbaikan berikut memerlukan persetujuan:

1. **Impor pesanan TikTok yang belum masuk (2.721 pesanan, 11 Mei 2026 s.d. 11 November 2026).**
   Impor ulang `Pesanan_TikTok_Okt2025-Okt2026.xlsx` dengan profil TikTok, mode `selesai`, basis harga
   `setelah_semua_diskon` (agar sama dengan basis yang dipakai di database), tanpa memotong stok.
   Pesanan lama yang sudah ada dilewati otomatis oleh importer.
2. **Bersihkan 47 pesanan retur penuh** yang tercatat di database sebagai pesanan kosong (`total_harga` 0 tanpa
   detail). Jika dihapus, jumlah pesanan turun 47 dan tidak memengaruhi omzet.
3. **Impor 12 pesanan retur sebagian Shopee** (versi impor lama membuangnya karena justru diberi label retur).
   Pesanan seperti ini tetap penjualan yang sah karena jumlahnya sudah dikurangi barang yang diretur.
4. **Simpan level analisis di tabel `analisis_run`.** Tabel ini belum memiliki kolom `level`, sehingga level run
   disimpulkan dari isi item aturan yang tersimpan. Run tanpa aturan sama sekali dianggap level produk.

Perubahan kode yang sudah dilakukan pada audit ini (tidak menyentuh transaksi):

- Aturan impor marketplace: pesanan yang seluruh barangnya diretur (jumlah pesanan 0) kini diberi alasan
  `seluruhnya retur` dan tidak diimpor, sedangkan retur sebagian tetap diimpor karena jumlahnya sudah dikurangi
  barang yang diretur. Aturan ini sebelumnya membuang seluruh pesanan yang berlabel retur.
- Pemetaan jenis produk untuk level Apriori "jenis" sudah tersedia di `src/services/analisis/jenisProduk.js`.

## 6. Impor TikTok yang disetujui (24 Des 2026)

Sebelum mengubah data, backup database diambil dan divalidasi (lihat `docs/BACKUP-DATABASE.md`).

| Tahap | Nilai |
|-------|-------|
| Backup | `backups/technovo-pre-import-tiktok-2026-12-24.sql` (3,17 MB, 21 tabel, 43.581 baris, SHA-256 `8b8a6dd7…e65933d`) |
| Sumber | `Pesanan_TikTok_Okt2025-Okt2026.xlsx` (file asli, tidak diubah) |
| Dry run | 5.734 pesanan lolos, 3.013 sudah ada, **2.721 baru**, 4.615 baris detail, Rp 2.945.926.993; 0 SKU tidak cocok; 0 platform baru |
| Eksekusi | 4.615 baris berhasil, 0 gagal; +2.721 pesanan, +4.579 baris detail, **+Rp 2.945.926.993** |

Nilai hasil impor identik dengan hasil dry run sampai rupiah. Verifikasi ulang memakai skrip audit: seluruh
5.734 pesanan TikTok yang lolos di database menghasilkan `total_harga` yang sama dengan file ekspor pada basis
`setelah_semua_diskon` (cocok 5.734, beda 0). Basis harga Shopee tetap `setelah_diskon` (cocok 907, beda 0).

Stok tidak dipotong (`potong_stok = false`) dan tidak ada hubungan ke sesi laporan live, sehingga bonus tidak
dihitung ulang.

**Titik potong data TikTok sudah hilang.** Rentang data TikTok di database sekarang
`2025-10-02 00:00:37` s.d. `2026-11-01 06:32:04`, seluruh pesanan file ada di database kecuali yang dibatalkan
atau seluruhnya diretur.

## 7. 47 pesanan kosong: asal-usul dan penanganannya

Ke-47 pesanan tersebut adalah pesanan yang **seluruh barangnya diretur** (`Cancelation/Return Type =
Return/Refund`, `Quantity` = `Sku Quantity of return`). Semua 47 ada di file ekspor, masing-masing satu baris:

| Pola di file | Jumlah pesanan | Nilai file |
|--------------|---------------|------------|
| qty 1, retur 1 (bersih 0) | 36 | Rp 24.727.600 |
| qty 2, retur 2 (bersih 0) | 8 | Rp 1.398.900 |
| qty 5, retur 5 (bersih 0) | 2 | Rp 183.600 |
| qty 3, retur 3 (bersih 0) | 1 | Rp 253.200 |
| **Total** | **47** | **Rp 26.563.300** |

Jadi **itemnya ada di file ekspor, tetapi jumlah bersihnya nol** - tidak ada penjualan yang bisa dilengkapi.
Baris detail sengaja tidak ditambahkan karena setiap baris_detail_pesanan akan membuat pesanan ikut terhitung
sebagai transaksi di RFM dan Apriori; 47 transaksi nilai nol itu akan merusak hasil analisis.

Penanganan yang dipakai: pesanan ini **tidak dihapus** (sesuai instruksi), melainkan ditandai `dibatalkan` oleh
mekanisme non-bonus milik importer saat impor TikTok di atas. Ke-47 baris tetap ada di database sebagai jejak
audit, tetapi tidak lagi dihitung sebagai penjualan. Efeknya: `pesanan` berstatus `selesai` turun dari 3.967
menjadi 6.641, dan pesanan berstatus `dibatalkan` berjumlah 47.

## 8. Sisa selisih terhadap 6.752 pesanan (keadaan sebelum impor Shopee)

Sebelum impor, selisihnya 2.848 (2.785 file ke database + 63 database ke analisis). Impor TikTok menutup 2.721, sehingga
sisa 127 terpecah menjadi:

| Sisa | Jumlah | Keterangan |
|------|--------|------------|
| Retur sebagian Shopee belum diimpor | 12 | Penjualan sah (qty sudah dikurangi barang diretur), di luar persetujuan impor TikTok |
| Retur penuh tidak ada di database | 52 | 19 Shopee + 33 TikTok; jumlah bersih 0 sehingga memang bukan penjualan |
| Pesanan kosong di database | 47 | Sudah ditandai `dibatalkan` pada bagian 7 |
| Outlier dibuang preprocessing | 16 | IQR k = 3, `total_harga` di atas batas atas |
| **Total** | **127** | 12 + 52 + 47 + 16 = 127 ✓ |

Kalau dihitung dari sisi jumlah akhir: file 6.752 pesanan tanpa pembatalan = 99 pesanan retur penuh (tidak
menghasilkan penjualan; 47 di antaranya kini ada di database berstatus `dibatalkan`) + 12 retur sebagian Shopee
(belum diimpor) + 6.641 pesanan berstatus `selesai` di database. Dari 6.641 itu,
13 pesanan ber tanggal 1 Nov 2026 berada di luar periode analisis 2025-10-01 s.d. 2026-10-31, dan 19 transaksi
buang sebagai outlier, sehingga **6.609 transaksi** dipakai analisis.

Ringkasan: yang benar-benar hilang sebagai penjualan tinggal **12 pesanan Shopee retur sebagian**; sisanya
adalah pesanan retur penuh (tidak ada penjualan), data di luar periode, dan outlier preprocessing. Kedua belas
pesanan tersebut sudah diimpor pada bagian 9; keadaan akhirnya ada di bagian 10.

## 9. Impor 12 pesanan retur sebagian Shopee (24 Des 2026)

Backup diambil lebih dulu: `backups/technovo-pre-import-shopee-2026-12-24.sql` (3,77 MB, 21 tabel, 52.571 baris,
SHA-256 `7e23e7e6d51ac6d951b992b334e793d92c8e613ded2792db16b441fb21aaf347`) dan divalidasi dengan pemulihan ke
database uji (jumlah baris `pesanan`, `detail_pesanan`, `pelanggan`, `analisis_run`, `aturan_asosiasi`, dan
`riwayat_import` identik).

Sumber file: `Pesanan_Shopee_Okt2025-Okt2026 (1).xlsx` (file ekspor asli, tidak diubah). Berkas Shopee **tanpa**
suffiks `(1)` tidak dipakai: SKU di berkas itu berakhiran `-01` (mis. `PRD-063-01`) dan tidak ada di master
produk, sehingga 1.519 baris terbuang sebagai "SKU tidak cocok". Berkas `(1)` cocok sempurna dengan master
(0 SKU tidak cocok) dan sama dengan yang dipakai saat impor awal.

| Tahap | Nilai |
|-------|-------|
| Dry run | 919 pesanan lolos, 907 sudah ada, **12 baru**, 32 baris detail, Rp 11.816.200; 0 SKU tidak cocok; 0 platform baru |
| Eksekusi | 32 baris berhasil, 0 gagal; +12 pesanan, +20 baris detail, **+Rp 11.816.200** |

Sebaran 12 pesanan: Jan 2 · Mar 1 · Mei 2 · Jul 1 · Agu 1 · Sep 3 · Okt 2. Nilai identik dengan dry run sampai
rupiah. Stok tidak dipotong dan bonus tidak dihitung ulang. Karena jumlah pesanannya sudah dikurangi barang
yang diretur di file ekspor, pesanan ini tetap penjualan sah.

## 10. Keadaan akhir setelah dua impor

| Tahap | Nilai |
|-------|-------|
| Pesanan unik di file ekspor | 7.185 |
| Dikurangi dibatalkan | 433 |
| **Pesanan tanpa pembatalan** | **6.752** |
| Pesanan di database | 6.700 (6.653 `selesai` + 47 `dibatalkan`) |
| Transaksi dalam periode analisis | 6.640 |
| Dikurangi outlier (IQR, k = 3) | 19 |
| **Transaksi dipakai analisis** | **6.621** |

Selisih file ke database untuk penjualan yang sah kini **nol**: seluruh pesanan non-batal dan bukan retur penuh
sudah ada di database. Rekonsiliasi lengkapnya:

| Kelompok | Jumlah | Keterangan |
|----------|--------|------------|
| Pesanan retur penuh | 99 | 19 Shopee + 80 TikTok (47 di database berstatus `dibatalkan`, 33 tidak ada di database); jumlah bersih 0 sehingga memang bukan penjualan |
| Pesanan di database berstatus `selesai` | 6.653 | Seluruhnya hasil impor TikTok (2.721) dan Shopee (12) serta impor awal (3.920) |
| **Total** | **6.752** | ✓ |

Sisa terhadap angka analisis: 6.752 - 6.621 = **131**, terdiri atas 99 pesanan retur penuh (tidak menghasilkan
penjualan) + 13 pesanan bertanggal 1 Nov 2026 (di luar periode 2025-10-01 s.d. 2026-10-31) + 19 outlier IQR.

Artinya **tidak ada lagi penjualan yang hilang** antara file ekspor dan database. Yang tersisa hanyalah pesanan
retur penuh yang memang bukan penjualan, data di luar periode, dan outlier preprocessing.

## 11. Cara menjalankan ulang audit

```bash
cd backend
node scripts/audit-pesanan.mjs
```
