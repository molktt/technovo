ALTER TABLE pesanan
  ADD COLUMN id_laporan_live INT NULL AFTER id_user,
  ADD KEY idx_pesanan_laporan_live_status (id_laporan_live, status),
  ADD CONSTRAINT fk_pesanan_laporan_live FOREIGN KEY (id_laporan_live)
    REFERENCES laporan_live(id_laporan) ON DELETE SET NULL;
