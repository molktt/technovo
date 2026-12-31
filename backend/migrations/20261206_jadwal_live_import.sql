ALTER TABLE riwayat_import
  MODIFY COLUMN jenis_data ENUM('pesanan', 'laporan_live', 'jadwal_live') NOT NULL;
