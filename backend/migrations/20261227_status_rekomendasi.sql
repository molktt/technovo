-- Menyimpan penanda "sudah dijalankan" untuk setiap rekomendasi.
--
-- Tabel `rekomendasi` dibuat ulang setiap kali analisis dijalankan: baris
-- baru dengan id_rekomendasi baru dan id_run baru. Karena itu status tidak
-- boleh disimpan di tabel itu, atau status akan hilang saat analisis diulang.
--
-- Kunci pada tabel ini dihitung dari identitas rekomendasi (jenis + objek
-- yang ditunjuk), bukan dari id_rekomendasi, sehingga status tetap menempel
-- pada rekomendasi yang sama walau analisis dijalankan ulang.
--
--   kunci             : sidik jari identitas rekomendasi
--   jenis             : jenis rekomendasi pada tabel `rekomendasi`
--   judul             : judul rekomendasi saat ditandai
--   sudah_dijalankan  : 1 bila tindakan sudah dikerjakan
--   ditandai_pada     : waktu penandaan terakhir
CREATE TABLE IF NOT EXISTS status_rekomendasi (
  kunci varchar(64) NOT NULL,
  jenis varchar(30) NOT NULL,
  judul varchar(150) NOT NULL,
  sudah_dijalankan tinyint(1) NOT NULL DEFAULT 0,
  ditandai_pada datetime DEFAULT NULL,
  created_at datetime NOT NULL DEFAULT current_timestamp,
  updated_at datetime NOT NULL DEFAULT current_timestamp ON UPDATE current_timestamp,
  PRIMARY KEY (kunci),
  KEY idx_status_jenis (jenis)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
