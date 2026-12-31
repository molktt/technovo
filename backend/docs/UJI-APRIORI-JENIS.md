# Uji Apriori Level Jenis dan Produk + RFM (Okt 2025 - Okt 2026)

Pengujian dilakukan **setelah impor pesanan TikTok dan Shopee** (24 Des 2026, lihat `docs/AUDIT-PESANAN.md`),
periode **2025-10-01 s.d. 2026-10-31**, batas panjang itemset 3, jumlah consequent maksimal 1, syarat minimal
jumlah transaksi 2, dan aturan disaring dengan lift lebih dari 1.

Skrip: `backend/scripts/uji-apriori.js` (hanya membaca, tidak menambah atau mengubah transaksi).

```bash
cd backend
# level jenis
node scripts/uji-apriori.js --dari 2025-10-01 --sampai 2026-10-31 \
  --level jenis --support 0.01,0.02,0.03 --confidence 0.1,0.2,0.3,0.4 --top 5
# level produk (SKU)
node scripts/uji-apriori.js --dari 2025-10-01 --sampai 2026-10-31 \
  --level produk --support 0.01,0.02,0.03 --confidence 0.1,0.2,0.3,0.4 --top 5
# menjalankan analisis penuh (RFM + Apriori + rekomendasi) seperti di aplikasi
node scripts/jalankan-analisis.mjs jenis 0.02 0.3 2025-10-01 2026-10-31
node scripts/jalankan-analisis.mjs produk 0.01 0.3 2025-10-01 2026-10-31
```

## 1. Data uji

| Keterangan | Nilai |
|------------|-------|
| Pesanan di database (status `selesai`) | 6.653 |
| Transaksi diambil dari database (periode) | 6.640 |
| Transaksi dipakai (setelah preprocessing) | 6.621 |
| Dibuang: tanpa item / nilai nol / outlier | 0 / 0 / 19 |
| Transaksi dengan minimal 2 produk | 2.838 |
| Pelanggan tersegmentasi (RFM) | 1.532 |
| Batas efektif (minimal transaksi) | 1% = 67, 2% = 133, 3% = 199 |

## 2. Hasil level jenis

### Jumlah aturan per kombinasi

| min support | min confidence | Jumlah aturan | Batas efektif |
|-------------|----------------|---------------|---------------|
| 1% | 10% | 42 | 67 |
| 1% | 20% | 34 | 67 |
| 1% | 30% | 22 | 67 |
| 1% | 40% | 13 | 67 |
| 2% | 10% | 16 | 133 |
| 2% | 20% | 14 | 133 |
| 2% | 30% | 10 | 133 |
| 2% | 40% | 5 | 133 |
| 3% | 10% | 4 | 199 |
| 3% | 20% | 3 | 199 |
| 3% | 30% | 3 | 199 |
| 3% | 40% | 2 | 199 |

### Aturan teratas per kombinasi

| min support | min confidence | Aturan teratas | Support | Confidence | Lift | Transaksi |
|----------------|----------------|----------------|---------|------------|------|-----------|
| 1% | 10% | Keyboard Bluetooth → Mouse Bluetooth | 1,33% | 52,38% | 19,27 | 88 |
| 1% | 20% | Keyboard Bluetooth → Mouse Bluetooth | 1,33% | 52,38% | 19,27 | 88 |
| 1% | 30% | Keyboard Bluetooth → Mouse Bluetooth | 1,33% | 52,38% | 19,27 | 88 |
| 1% | 40% | Keyboard Bluetooth → Mouse Bluetooth | 1,33% | 52,38% | 19,27 | 88 |
| 2% | 10% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 2% | 20% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 2% | 30% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 2% | 40% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 3% | 10% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 3% | 20% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 3% | 30% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |
| 3% | 40% | RAM → SSD | 3,11% | 54,50% | 7,19 | 206 |

Aturan lain yang kuat: `SSD → RAM` (3,11% · 41,04% · lift 7,19 · 206 transaksi),
`Mouse Kabel → Keyboard Kabel RGB` (2,40% · 35,18% · lift 6,85 · 159 transaksi),
`Mouse Pad + Mouse Kabel → Keyboard Kabel RGB` (1,34% · 62,68% · lift 12,21 · 89 transaksi),
`Case Laptop → Laptop` (3,22% · 35,09% · lift 1,49 · 213 transaksi).

## 3. Hasil level produk (SKU)

| min support | min confidence | Jumlah aturan (produk) | Jumlah aturan (jenis) |
|-------------|----------------|-----------------------|-----------------------|
| 1% | 10% | 2 | 42 |
| 1% | 20% | 2 | 34 |
| 1% | 30% | 1 | 22 |
| 1% | 40% | 0 | 13 |
| 2% | 10% | 0 | 16 |
| 2% | 20% | 0 | 14 |
| 2% | 30% | 0 | 10 |
| 2% | 40% | 0 | 5 |
| 3% | 10% | 0 | 4 |
| 3% | 20% | 0 | 3 |
| 3% | 30% | 0 | 3 |
| 3% | 40% | 0 | 2 |

Dua aturan yang lolos pada level SKU (1% / 10% dan 1% / 20%) adalah pasangan produk yang selalu dibeli
bersama (support 1,27%, 84 transaksi, lift 7,33). Mulai support 2%, level produk **tidak menghasilkan satu pun
aturan**.

Level per SKU praktis tidak berguna pada ambang yang wajar, karena satu SKU hanya muncul pada sebagian kecil
transaksi. Level jenis menyatukan varian produk yang sama sehingga pola belanja bersama terlihat.

## 4. Analisis lengkap yang dijalankan di aplikasi

| Run | Level | Support | Confidence | Periode | Status | Aturan | Rekomendasi |
|-----|-------|---------|------------|---------|--------|--------|-------------|
| 48 | produk | 1% | 30% | 2025-10-01 s.d. 2026-10-31 | selesai | 42 (1 untuk segmen Semua) | 34 |
| 49 | jenis | 2% | 30% | 2025-10-01 s.d. 2026-10-31 | selesai | 78 (10 untuk segmen Semua) | 46 |
| 50 | produk | 0,1% | 50% | 2025-10-01 s.d. 2026-12-25 | selesai | 254 | 50 |
| 51 | jenis | 2% | 30% | 2025-10-01 s.d. 2026-10-31 | selesai | 78 (10 untuk segmen Semua) | 46 |
| 52 | jenis | 2% | 30% | 2025-10-01 s.d. 2026-10-31 | selesai | 78 (10 untuk segmen Semua) | 46 |

Aturan pada hasil aplikasi dihitung per segmen RFM, sehingga jumlahnya lebih banyak daripada jumlah aturan
"semua transaksi" pada tabel di atas. Run 52 (jenis, 2% / 30%) dibuat paling akhir sehingga menjadi run terbaru
yang dipakai sebagai bawaan pada halaman Analisis.

Bawaan analisis pada aplikasi: level `jenis`, support 2%, confidence 30%, minimal 2 transaksi. Level dan
parameter ini dipakai bersama oleh tabel aturan, grafik, kartu ringkasan, dan rekomendasi, sehingga semua
bagian menampilkan angka dari run yang sama. Run 50 (produk, 0,1% / 50%) sengaja dibuat dengan ambang rendah
untuk melihat pola per SKU; run seperti ini tidak lagi menjadi pilihan bawaan halaman Analisis maupun Pusat
Rekomendasi karena keduanya memakai run terbaru pada level bawaan.

## 5. Sepuluh aturan segmen "Semua" pada run 52 (level jenis, 2% / 30%)

| No | Antecedent | Consequent | Support | Confidence | Lift | Transaksi |
|----|------------|------------|---------|------------|------|-----------|
| 1 | Case Laptop | Laptop | 3,22% | 35,09% | 1,49 | 213 |
| 2 | RAM | SSD | 3,11% | 54,50% | 7,19 | 206 |
| 3 | SSD | RAM | 3,11% | 41,04% | 7,19 | 206 |
| 4 | Keyboard Kabel Biasa | Mouse Kabel | 2,46% | 44,78% | 6,56 | 163 |
| 5 | Mouse Kabel | Keyboard Kabel Biasa | 2,46% | 36,06% | 6,56 | 163 |
| 6 | Keyboard Kabel RGB | Mouse Kabel | 2,40% | 46,77% | 6,85 | 159 |
| 7 | Mouse Kabel | Keyboard Kabel RGB | 2,40% | 35,18% | 6,85 | 159 |
| 8 | Keyboard Wireless | Mouse Wireless | 2,21% | 56,59% | 5,02 | 146 |
| 9 | Mouse Kabel | Mouse Pad | 2,15% | 31,42% | 3,21 | 142 |
| 10 | Keyboard Kabel RGB | Mouse Pad | 2,02% | 39,41% | 4,03 | 134 |

Pola yang terbaca: dua pasang mouse dan keyboard/mouse pad (kabel, nirkabel, RGB) saling terhubung dengan lift
di atas 5, pasangan RAM dan SSD memiliki lift 7,19, sedangkan `Case Laptop → Laptop` paling sering terjadi
namun lift-nya hanya 1,49 - sering dibeli bersama, tetapi bukan paket yang kuat.

## 6. Hasil RFM (kedua run memakai segmentasi yang sama)

1.532 pelanggan, total nilai Rp 6.810.486.533, rata-rata Rp 4.445.487 per pelanggan.

| Segmen | Pelanggan | Total monetary | Rata-rata monetary | Rata-rata frekuensi | Rata-rata recency (hari) |
|--------|-----------|----------------|--------------------|----------------------|------------------------|
| At Risk | 376 | Rp 1.797.975.139 | Rp 4.781.849 | 4,66 | 182,2 |
| Champions | 302 | Rp 3.154.060.704 | Rp 10.443.910 | 9,58 | 19,9 |
| Lost Customers | 235 | Rp 223.837.916 | Rp 952.502 | 1,31 | 267,7 |
| Need Attention | 187 | Rp 279.139.200 | Rp 1.492.723 | 1,95 | 67,2 |
| New Customers | 168 | Rp 168.574.809 | Rp 1.003.421 | 1,00 | 22,0 |
| Potential Loyalist | 143 | Rp 321.240.159 | Rp 2.246.435 | 2,80 | 21,8 |
| Loyal Customers | 121 | Rp 865.658.606 | Rp 7.154.203 | 6,07 | 67,2 |

Sebaran frekuensi dan nilai naik jelas dari Lost Customers ke Champions, dan recency turun (pelanggan makin
baru), sehingga segmentasi RFM berperilaku seperti yang diharapkan. Untuk laporan yang mudah dibaca,
**support 2% dengan confidence 30%** (10 aturan pada level jenis) atau **support 3% dengan confidence 20%**
(3 aturan) dapat dipakai sebagai nilai bawaan pada level jenis.

## 7. Catatan

- Semua angka memakai koma sebagai pemisah desimal karena format id-ID.
- Syarat minimal jumlah transaksi 2 tetap dipakai, jadi batas efektif minimum mengikuti support yang dipilih.
- Perbandingan dengan hasil sebelum impor TikTok (3.904 transaksi, 42/34/21/13 aturan pada 1%): jumlah aturan
  pada support 1% tetap 42, tetapi frekuensi dan lift aturan teratas meningkat karena 2.721 pesanan TikTok
  dan 12 pesanan Shopee masuk ke periode analisis.
- Tidak ada transaksi yang ditambahkan atau diubah selama pengujian; yang ditambahkan hanya hasil analisis
  pada tabel `analisis_run`, `aturan_asosiasi`, `segmentasi_rfm`, dan `rekomendasi`.
