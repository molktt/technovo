-- Migrasi aditif: mempertahankan semua laporan live yang sudah ada.
ALTER TABLE laporan_live
  ADD COLUMN peak_viewers INT NULL,
  ADD COLUMN product_clicks INT NULL,
  ADD COLUMN total_orders INT NOT NULL DEFAULT 0,
  ADD COLUMN catatan TEXT NULL,
  ADD COLUMN kendala TEXT NULL,
  ADD COLUMN catatan_performa TEXT NULL;

CREATE TABLE detail_produk_live (
  id INT NOT NULL AUTO_INCREMENT,
  laporan_live_id INT NOT NULL,
  produk_id INT NOT NULL,
  qty_terjual INT NOT NULL,
  harga_jual DECIMAL(12,2) NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_detail_produk_live_laporan (laporan_live_id),
  KEY idx_detail_produk_live_produk (produk_id),
  CONSTRAINT fk_detail_produk_live_laporan FOREIGN KEY (laporan_live_id)
    REFERENCES laporan_live(id_laporan) ON DELETE CASCADE,
  CONSTRAINT fk_detail_produk_live_produk FOREIGN KEY (produk_id)
    REFERENCES produk(id_produk) ON DELETE RESTRICT,
  CONSTRAINT chk_detail_produk_live_qty CHECK (qty_terjual > 0),
  CONSTRAINT chk_detail_produk_live_harga CHECK (harga_jual >= 0),
  CONSTRAINT chk_detail_produk_live_subtotal CHECK (subtotal >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
