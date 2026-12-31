-- Menambah jenis rekomendasi berbasis aturan.
-- Nilai lama tidak berubah, sehingga rekomendasi yang sudah tersimpan tetap utuh.
--   repeat_laptop    : repeat purchase laptop di bawah batas minimal
--   laptop_terlaris  : peringkat unit dan omzet laptop per merek, kategori, dan produk
--   stok_persediaan  : hari persediaan aksesoris di atas batas
--   tren_kategori    : penurunan omzet kategori bulan terakhir dibanding bulan sebelumnya
ALTER TABLE rekomendasi
  MODIFY COLUMN jenis ENUM(
    'cross_sell',
    'targeting_segmen',
    'personalisasi',
    'waktu_platform',
    'prioritas_stok',
    'repeat_laptop',
    'laptop_terlaris',
    'stok_persediaan',
    'tren_kategori'
  ) NOT NULL;
