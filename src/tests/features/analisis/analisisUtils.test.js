import { describe, expect, it } from 'vitest';
import { classifyLift, mapRecommendationType, mapSegmentSummary, persen, SEGMENT_COLORS, batasEfektif } from '@/features/analisis/analisisUtils';

describe('pemetaan analisis', () => {
  it('memformat persentase support dan confidence', () => {
    expect(persen(0.26)).toBe('26%');
    expect(persen(0.5)).toBe('50%');
    expect(persen(0.00113)).toBe('0,11%');
    expect(persen(0.001, 0)).toBe('0%');
    expect(persen(null)).toBe('0%');
  });

  it('mempertahankan warna yang konsisten untuk setiap segmen', () => {
    expect(SEGMENT_COLORS).toMatchObject({
      Champions: '#16A34A',
      'Loyal Customers': '#2563EB',
      'Potential Loyalist': '#F59E0B',
      'New Customers': '#06B6D4',
      'Need Attention': '#F97316',
      'At Risk': '#EF4444',
      'Lost Customers': '#9CA3AF',
    });
  });

  it('memetakan tipe rekomendasi ke label Bahasa Indonesia', () => {
    expect(mapRecommendationType('cross_sell')).toBe('Bundling Produk');
    expect(mapRecommendationType('personalisasi')).toBe('Personalisasi Segmen');
    expect(mapRecommendationType('waktu_platform')).toBe('Waktu dan Platform');
    expect(mapRecommendationType('repeat_laptop')).toBe('Pembelian Ulang Laptop');
    expect(mapRecommendationType('laptop_terlaris')).toBe('Laptop Terlaris');
    expect(mapRecommendationType('stok_persediaan')).toBe('Stok Aksesori');
    expect(mapRecommendationType('tren_kategori')).toBe('Tren Penjualan');
  });

  it('mengklasifikasikan lift menjadi lemah, sedang, dan kuat', () => {
    expect(classifyLift(0.99)).toBe('lemah');
    expect(classifyLift(1)).toBe('sedang');
    expect(classifyLift(2)).toBe('sedang');
    expect(classifyLift(2.01)).toBe('kuat');
  });

  it('menghitung jumlah dan persentase segmen dari ringkasan run', () => {
    const summary = mapSegmentSummary({ Champions: { jumlah: 3, rata_monetary: 1000 }, 'New Customers': { jumlah: 1 } });
    expect(summary.find(x => x.name === 'Champions')).toMatchObject({ jumlah: 3, persen: 75, monetary: 1000 });
  });
});

describe('batasEfektif', () => {
  it('memakai minimal jumlah transaksi bila support kecil', () => {
    // min_count 2, ceil(0,001 x 3.904) = 4 -> 4
    expect(batasEfektif(0.001, 2, 3904)).toBe(4);
  });

  it('memakai support bila ambangnya lebih besar', () => {
    // min_count 2, ceil(0,05 x 3.904) = 196 -> 196
    expect(batasEfektif(0.05, 2, 3904)).toBe(196);
  });

  it('memakai minimal jumlah transaksi bila support lebih besar', () => {
    expect(batasEfektif(0.001, 10, 3904)).toBe(10);
  });

  it('menangani nilai kosong', () => {
    expect(batasEfektif(null, null, null)).toBe(1);
    expect(batasEfektif(0.001, 2, 0)).toBe(2);
  });
});
