import { describe, expect, it } from 'vitest';

import {
  formatPersen,
  jamTerbaik,
  rataRentangJam,
  susunInsight,
} from '@/features/analisis/insight';

describe('Insight analisis penjualan', () => {
  describe('formatPersen', () => {
    it('memakai koma sebagai pemisah desimal', () => {
      expect(formatPersen(18.85)).toBe('18,9%');
    });

    it('mengembalikan tanda hubung untuk nilai tidak valid', () => {
      expect(formatPersen(null)).toBe('-');
    });
  });

  describe('jamTerbaik', () => {
    it('memilih jam dengan nilai terbesar', () => {
      expect(jamTerbaik([{ jam: 9, total: 10 }, { jam: 19, total: 90 }])).toEqual({ jam: 19, total: 90 });
    });

    it('mengembalikan null saat data kosong', () => {
      expect(jamTerbaik([])).toBeNull();
    });
  });

  describe('rataRentangJam', () => {
    it('menghitung rata-rata pada rentang jam', () => {
      const data = [{ jam: 9, total: 10 }, { jam: 10, total: 20 }, { jam: 19, total: 100 }];
      expect(rataRentangJam(data, 9, 15)).toBe(15);
    });

    it('mengembalikan nol saat tidak ada data di rentang itu', () => {
      expect(rataRentangJam([{ jam: 19, total: 100 }], 9, 15)).toBe(0);
    });
  });

  describe('susunInsight', () => {
    it('menyusun empat kartu insight dari data lengkap', () => {
      const hasil = susunInsight({
        produk: [{ nama_produk: 'Laptop X', qty: 12, pertumbuhan: 18 }],
        kategori: [{ nama_kategori: 'Audio', pertumbuhan: 22 }],
        platform: [
          { nama_platform: 'Shopee', persentase: 45, pertumbuhan: 3 },
          { nama_platform: 'TikTok Shop', persentase: 20, pertumbuhan: 17 },
        ],
        jam: [
          { jam: 9, total: 10 },
          { jam: 19, total: 60 },
        ],
      });

      expect(hasil).toHaveLength(4);
      expect(hasil.map((h) => h.key)).toEqual(['produk', 'kategori', 'platform', 'waktu']);
      expect(hasil[0].deskripsi).toContain('Laptop X meningkat 18%');
      expect(hasil[1].deskripsi).toContain('Audio');
      expect(hasil[2].deskripsi).toContain('Shopee mendominasi 45%');
      expect(hasil[2].deskripsi).toContain('TikTok Shop tumbuh paling cepat');
      expect(hasil[3].deskripsi).toContain('jam 19:00');
    });

    it('melewati kartu yang datanya tidak tersedia', () => {
      const hasil = susunInsight({ produk: [], kategori: [], platform: [], jam: [] });
      expect(hasil).toEqual([]);
    });

    it('tidak menghitung insight platform tanpa data', () => {
      const hasil = susunInsight({
        produk: [{ nama_produk: 'Laptop X', qty: 12, pertumbuhan: 18 }],
      });
      expect(hasil).toHaveLength(1);
      expect(hasil[0].key).toBe('produk');
    });
  });
});
