import { describe, it, expect } from 'vitest';
import {
  rupiah,
  juta,
  jutaSimple,
  angka,
  persen,
  pertumbuhan,
  tanggalIndonesia,
  formatTanggal,
  durasiMenit,
  truncate,
  labelFormatterKolom,
  // Fungsi pemetaan data untuk grafik
  mapTrendData,
  mapGrowthData,
  mapTrenTransaksi,
  mapPlatformData,
  mapKategoriData,
  mapProdukData,
  bulanSingkat,
} from '@/lib/format';

// ==================== Format Tests ====================

describe('rupiah', () => {
  it('format number ke rupiah', () => {
    // Format actual menggunakan Intl.NumberFormat
    const result = rupiah(1500000);
    expect(result).toMatch(/Rp\s*1\.500\.000/);
    expect(rupiah(1000000)).toMatch(/Rp\s*1\.000\.000/);
    expect(rupiah(500)).toMatch(/Rp\s*500/);
    expect(rupiah(0)).toMatch(/Rp\s*0/);
  });

  it('handle null/undefined', () => {
    expect(rupiah(null)).toBe('-');
    expect(rupiah(undefined)).toBe('-');
  });
});

describe('juta', () => {
  it('format ke juta dengan suffix', () => {
    // juta menggunakan toFixed(0) yang menghasilkan integer
    expect(juta(1500000)).toMatch(/Rp\s*2/); // pembulatan ke atas
    expect(juta(500000000)).toMatch(/Rp\s*500/);
    // nilai >= 1000jt menghasilkan format M dengan toFixed(1)
    expect(juta(1000000000)).toMatch(/Rp\s*1\.0?M/); // 1M atau 1.0M
    expect(juta(1500000000)).toMatch(/Rp\s*1\.5M/); // 1.5M dengan titik desimal
  });

  it('handle null/undefined', () => {
    expect(juta(null)).toBe('-');
    expect(juta(undefined)).toBe('-');
  });
});

describe('format grafik analisis penjualan', () => {
  it('membulatkan nilai rupiah ke juta tanpa desimal', () => {
    expect(jutaSimple(64500000)).toBe('Rp 65');
    expect(jutaSimple(129500000)).toBe('Rp 130');
  });

  it('memetakan kode bulan ke nama bulan singkat Indonesia', () => {
    expect(bulanSingkat('2026-01')).toBe('Jan');
    expect(bulanSingkat('2026-07')).toBe('Jul');
    expect(bulanSingkat('2026-12')).toBe('Des');
  });

  it('memetakan struktur tren API dan melewati pertumbuhan null', () => {
    const trend = [
      { bulan: '2026-01', marketplace: { total: 260000000, pertumbuhan: null }, live: { total: 105000000 } },
      { bulan: '2026-02', marketplace: { total: 270000000, pertumbuhan: 3.8 }, live: { total: 110000000 } },
    ];
    expect(mapTrendData(trend)[0]).toEqual({ bulan: 'Jan', marketplace: 260000000, live: 105000000 });
    expect(mapGrowthData(trend)).toEqual([{ bulan: 'Feb', pertumbuhan: 3.8 }]);
  });

  it('memetakan jumlah transaksi per minggu dari struktur API', () => {
    expect(mapTrenTransaksi([
      { minggu_ke: 1, marketplace: { jumlah_transaksi: 138 }, live: { jumlah_sesi: 15 } },
    ])).toEqual([{ label: 'Minggu 1', marketplace: 138, live: 15 }]);
  });
});

describe('jutaSimple', () => {
  it('format ke juta tanpa suffix', () => {
    expect(jutaSimple(1000000)).toBe('Rp 1');
    expect(jutaSimple(1500000)).toBe('Rp 2');
    expect(jutaSimple(500000000)).toBe('Rp 500');
  });

  it('handle null/undefined', () => {
    expect(jutaSimple(null)).toBe('-');
    expect(jutaSimple(undefined)).toBe('-');
  });
});

describe('angka', () => {
  it('format number dengan separator', () => {
    expect(angka(1500)).toBe('1.500');
    expect(angka(1000000)).toBe('1.000.000');
    expect(angka(100)).toBe('100');
  });

  it('handle null/undefined', () => {
    expect(angka(null)).toBe('-');
    expect(angka(undefined)).toBe('-');
  });
});

describe('persen', () => {
  it('format ke persen dengan desimal', () => {
    expect(persen(50)).toBe('50.0%');
    expect(persen(33.333)).toBe('33.3%');
    expect(persen(100, 0)).toBe('100%');
    expect(persen(12.5, 2)).toBe('12.50%');
  });

  it('handle null/undefined', () => {
    expect(persen(null)).toBe('-');
    expect(persen(undefined)).toBe('-');
  });
});

describe('pertumbuhan', () => {
  it('format pertumbuhan dengan tanda', () => {
    expect(pertumbuhan(12.5)).toBe('+12.5%');
    expect(pertumbuhan(-5.3)).toBe('-5.3%');
    expect(pertumbuhan(0)).toBe('-');
  });

  it('handle null/undefined/zero', () => {
    expect(pertumbuhan(null)).toBe('-');
    expect(pertumbuhan(undefined)).toBe('-');
    expect(pertumbuhan(0)).toBe('-');
  });
});

describe('tanggalIndonesia', () => {
  it('format tanggal ke format Indonesia', () => {
    const result = tanggalIndonesia('2024-01-17');
    expect(result).toMatch(/17 Jan 2024/);
  });

  it('handle null/undefined', () => {
    expect(tanggalIndonesia(null)).toBe('-');
    expect(tanggalIndonesia(undefined)).toBe('-');
    expect(tanggalIndonesia('')).toBe('-');
  });
});

describe('formatTanggal', () => {
  it('format tanggal ke format dd-mm-yyyy', () => {
    expect(formatTanggal('2024-01-17')).toBe('17-01-2024');
  });

  it('handle null/undefined', () => {
    expect(formatTanggal(null)).toBe('-');
    expect(formatTanggal(undefined)).toBe('-');
    expect(formatTanggal('')).toBe('-');
  });
});

describe('durasiMenit', () => {
  it('format durasi dengan jam dan menit', () => {
    expect(durasiMenit(90)).toBe('1j 30m');
    expect(durasiMenit(45)).toBe('45m');
    expect(durasiMenit(120)).toBe('2j 0m');
  });

  it('handle null/undefined', () => {
    expect(durasiMenit(null)).toBe('-');
    expect(durasiMenit(undefined)).toBe('-');
    expect(durasiMenit(0)).toBe('-');
  });
});

describe('truncate', () => {
  it('truncate string panjang', () => {
    expect(truncate('Lorem ipsum dolor sit amet', 10)).toBe('Lorem ipsu...');
    expect(truncate('Short', 10)).toBe('Short');
  });

  it('handle null/undefined', () => {
    expect(truncate(null, 10)).toBe('');
    expect(truncate(undefined, 10)).toBe('');
  });
});

describe('labelFormatterKolom', () => {
  it('memotong label panjang dengan elipsis sesuai lebar kolom', () => {
    const format = labelFormatterKolom(240);
    const label = 'Generic Mouse pad karakter + Logitech Pebble M350 → VortexSeries VX7';

    const hasil = format(label);

    expect(hasil.length).toBeLessThan(label.length);
    expect(hasil.endsWith('…')).toBe(true);
  });

  it('tidak mengubah label yang sudah muat', () => {
    const format = labelFormatterKolom(240);

    expect(format('Logitech B100 → JBL C100SI')).toBe('Logitech B100 → JBL C100SI');
  });

  it('menangani nilai kosong', () => {
    const format = labelFormatterKolom(240);

    expect(format(null)).toBe('');
    expect(format(undefined)).toBe('');
  });
});

// ==================== Chart Data Mapping Tests ====================

describe('mapTrendData', () => {
  it('mapping data tren bulanan untuk AreaTrendChart', () => {
    const input = [
      { bulan: 'Jan', marketplace: 1000000, live: 500000, total: 1500000 },
      { bulan: 'Feb', marketplace: 1200000, live: 600000, total: 1800000 },
    ];

    const result = mapTrendData(input);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      bulan: 'Jan',
      marketplace: 1000000,
      live: 500000,
    });
    expect(result[1]).toEqual({
      bulan: 'Feb',
      marketplace: 1200000,
      live: 600000,
    });
  });

  it('handle empty array', () => {
    expect(mapTrendData([])).toEqual([]);
  });

  it('handle null/undefined input', () => {
    expect(mapTrendData(null)).toEqual([]);
    expect(mapTrendData(undefined)).toEqual([]);
  });
});

describe('mapGrowthData', () => {
  it('filter pertumbuhan null dan mapping', () => {
    const input = [
      { bulan: 'Jan', pertumbuhan: 10.5 },
      { bulan: 'Feb', pertumbuhan: null },
      { bulan: 'Mar', pertumbuhan: -5.2 },
    ];

    const result = mapGrowthData(input);

    expect(result).toHaveLength(2);
    expect(result[0].bulan).toBe('Jan');
    expect(result[0].pertumbuhan).toBe(10.5);
    expect(result[1].bulan).toBe('Mar');
    expect(result[1].pertumbuhan).toBe(-5.2);
  });

  it('handle empty array', () => {
    expect(mapGrowthData([])).toEqual([]);
  });
});

describe('mapTrenTransaksi', () => {
  it('mapping jumlah transaksi mingguan', () => {
    const input = [
      { minggu: 'Minggu 1', marketplace: { jumlah_transaksi: 100 }, live: { jumlah_sesi: 5 } },
      { minggu: 'Minggu 2', marketplace: { jumlah_transaksi: 120 }, live: { jumlah_sesi: 6 } },
    ];

    const result = mapTrenTransaksi(input);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      label: 'Minggu 1',
      marketplace: 100,
      live: 5,
    });
  });

  it('handle empty array', () => {
    expect(mapTrenTransaksi([])).toEqual([]);
  });
});

describe('mapPlatformData', () => {
  it('memetakan respons API dengan seri marketplace dan live', () => {
    const result = mapPlatformData([
      { id_platform: 3, nama_platform: 'Shopee', marketplace: 8000000, live: 0, total: 8000000 },
    ]);
    expect(result.chart[0]).toEqual({ label: 'Shopee', marketplace: 8000000, live: 0 });
    expect(result.table[0].total).toBe(8000000);
  });

  it('mapping data platform untuk grafik dan tabel', () => {
    const input = [
      { id_platform: 1, nama_platform: 'Shopee', marketplace: 5000000, live: 2000000, total: 7000000 },
      { id_platform: 2, nama_platform: 'Tokopedia', marketplace: 3000000, live: 1000000 },
    ];

    const result = mapPlatformData(input);

    expect(result.chart).toHaveLength(2);
    expect(result.chart[0]).toEqual({
      label: 'Shopee',
      marketplace: 5000000,
      live: 2000000,
    });

    expect(result.table).toHaveLength(2);
    expect(result.table[0]).toEqual({
      id_platform: 1,
      nama_platform: 'Shopee',
      marketplace: 5000000,
      live: 2000000,
      total: 7000000,
    });
  });

  it('handle empty array', () => {
    const result = mapPlatformData([]);
    expect(result.chart).toEqual([]);
    expect(result.table).toEqual([]);
  });
});

describe('mapKategoriData', () => {
  it('memetakan qty terjual dan omzet dari respons API', () => {
    const result = mapKategoriData([
      { id_kategori: 1, nama_kategori: 'Laptop', total_terjual: 12, total_penjualan: 24000000 },
    ]);
    expect(result.table[0]).toMatchObject({ qty: 12, omzet: 24000000, share: '100.0%' });
    expect(result.chart[0]).toEqual({ name: 'Laptop', value: 24000000 });
  });

  it('mapping data kategori untuk donut chart dan tabel', () => {
    const input = [
      { id_kategori: 1, nama_kategori: 'Laptop', omzet: 10000000, qty: 50 },
      { id_kategori: 2, nama_kategori: 'Aksesoris', omzet: 5000000, qty: 100 },
    ];

    const result = mapKategoriData(input);

    expect(result.chart).toHaveLength(2);
    expect(result.chart[0]).toEqual({
      name: 'Laptop',
      value: 10000000,
    });

    expect(result.table).toHaveLength(2);
    expect(result.table[0]).toEqual({
      id_kategori: 1,
      nama_kategori: 'Laptop',
      omzet: 10000000,
      qty: 50,
      share: '66.7%',
    });
  });

  it('calculate share percentage correctly', () => {
    const input = [
      { id_kategori: 1, nama_kategori: 'A', omzet: 7500, qty: 10 },
      { id_kategori: 2, nama_kategori: 'B', omzet: 2500, qty: 5 },
    ];

    const result = mapKategoriData(input);

    expect(result.table[0].share).toBe('75.0%');
    expect(result.table[1].share).toBe('25.0%');
  });

  it('handle empty array', () => {
    const result = mapKategoriData([]);
    expect(result.chart).toEqual([]);
    expect(result.table).toEqual([]);
    expect(result.total).toBe(0);
  });
});

describe('mapProdukData', () => {
  it('mapping data produk untuk horizontal bar chart', () => {
    const input = [
      { id_produk: 1, nama_produk: 'MacBook Pro 14 inch M3', kode_sku: 'MBP-M3-14', qty_terjual: 150, omzet: 450000000 },
      { id_produk: 2, nama_produk: 'Dell XPS 15', kode_sku: 'DXPS15', qty_terjual: 80, omzet: 200000000 },
    ];

    const result = mapProdukData(input, 10);

    expect(result.top10).toHaveLength(2);
    expect(result.top10[0]).toEqual({
      label: 'MacBook Pro 14 inch M3',
      fullLabel: 'MacBook Pro 14 inch M3',
      value: 150,
      rank: 1,
    });
    expect(result.all).toHaveLength(2);
  });

  it('truncate long product names', () => {
    const input = [
      { id_produk: 1, nama_produk: 'MacBook Pro 14 inch M3 Pro Max Space Black Titanium 2024 Edition', kode_sku: 'SKU001', qty_terjual: 10, omzet: 50000000 },
    ];

    const result = mapProdukData(input, 10);

    expect(result.top10[0].label.length).toBeLessThanOrEqual(28); // 25 chars + '...'
    expect(result.top10[0].fullLabel).toBe('MacBook Pro 14 inch M3 Pro Max Space Black Titanium 2024 Edition');
  });

  it('respect topN parameter', () => {
    const input = [
      { id_produk: 1, nama_produk: 'Produk A', kode_sku: 'A', qty_terjual: 100, omzet: 1000000 },
      { id_produk: 2, nama_produk: 'Produk B', kode_sku: 'B', qty_terjual: 80, omzet: 800000 },
      { id_produk: 3, nama_produk: 'Produk C', kode_sku: 'C', qty_terjual: 60, omzet: 600000 },
    ];

    const result = mapProdukData(input, 2);

    expect(result.top10).toHaveLength(2);
    expect(result.all).toHaveLength(3);
  });

  it('handle empty array', () => {
    const result = mapProdukData([], 10);
    expect(result.top10).toEqual([]);
    expect(result.all).toEqual([]);
  });
});
