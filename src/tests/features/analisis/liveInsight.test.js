import { describe, expect, it } from 'vitest';

import {
  labelHari,
  labelJam,
  susunInsightLive,
  susunRekomendasiLive,
} from '@/features/analisis/liveInsight';

const DATA = {
  ringkasan: {
    jumlah_sesi: 40,
    jumlah_platform: 3,
    total_penjualan: 954300000,
    total_views: 142850,
    total_orders: 210,
    total_produk_terjual: 320,
    engagement_rate: 4.8,
    rata_penjualan: 23857500,
    rata_views: 3571,
  },
  per_hari: [
    { hari: 'Monday', jumlah_sesi: 6, total_penjualan: 300000000, rata_penjualan: 50000000 },
    { hari: 'Saturday', jumlah_sesi: 8, total_penjualan: 420000000, rata_penjualan: 52500000 },
  ],
  per_jam: [
    { jam_mulai: 15, jumlah_sesi: 5, total_penjualan: 100000000, rata_penjualan: 20000000 },
    { jam_mulai: 19, jumlah_sesi: 9, total_penjualan: 400000000, rata_penjualan: 44444444 },
  ],
  per_platform: [
    {
      id_platform: 1,
      nama_platform: 'Tokopedia Live',
      jumlah_sesi: 20,
      total_penjualan: 500000000,
      rata_penjualan: 25000000,
      total_views: 80000,
      engagement_rate: 6.1,
      persentase: 52.4,
    },
    {
      id_platform: 2,
      nama_platform: 'Shopee Live',
      jumlah_sesi: 12,
      total_penjualan: 300000000,
      rata_penjualan: 25000000,
      total_views: 40000,
      engagement_rate: 3.2,
      persentase: 31.4,
    },
  ],
  slot_terbaik: [
    {
      hari: 'Saturday',
      jam_mulai: 19,
      nama_platform: 'Tokopedia Live',
      jumlah_sesi: 4,
      rata_penjualan: 60000000,
      total_penjualan: 240000000,
      total_views: 50000,
      engagement_rate: 7.5,
    },
  ],
  produk_terlaris: [
    {
      id_produk: 1,
      nama_produk: 'ASUS Vivobook',
      total_terjual: 124,
      total_penjualan: 248000000,
      jumlah_sesi: 9,
    },
  ],
};

describe('labelHari', () => {
  it('menerjemahkan nama hari dari database', () => {
    expect(labelHari('Monday')).toBe('Senin');
    expect(labelHari('Sunday')).toBe('Minggu');
    expect(labelHari('')).toBe('-');
  });
});

describe('labelJam', () => {
  it('format jam mulai dengan dua digit', () => {
    expect(labelJam(9)).toBe('09:00');
    expect(labelJam(19)).toBe('19:00');
    expect(labelJam('abc')).toBe('-');
  });
});

describe('susunInsightLive', () => {
  it('menyusun insight dari angka yang ada pada data', () => {
    const insight = susunInsightLive(DATA);

    expect(insight.length).toBeGreaterThan(0);
    const platform = insight.find((i) => i.key === 'platform');
    expect(platform.deskripsi).toContain('Tokopedia Live');
    expect(platform.deskripsi).toContain('52,4%');

    const jam = insight.find((i) => i.key === 'jam');
    expect(jam.deskripsi).toContain('19:00');

    const produk = insight.find((i) => i.key === 'produk');
    expect(produk.deskripsi).toContain('ASUS Vivobook');
    expect(produk.deskripsi).toContain('124 unit');
  });

  it('tidak menghasilkan insight bila data kosong', () => {
    expect(susunInsightLive({})).toEqual([]);
  });
});

describe('susunRekomendasiLive', () => {
  it('menyusun rekomendasi dari slot, platform, jam, dan produk terlaris', () => {
    const rekomendasi = susunRekomendasiLive(DATA);

    expect(rekomendasi.length).toBeGreaterThan(0);
    expect(rekomendasi[0].judul).toContain('slot terbaik');
    expect(rekomendasi[0].deskripsi).toContain('Sabtu');
    expect(rekomendasi[0].deskripsi).toContain('19:00');
    expect(rekomendasi[0].deskripsi).toContain('Tokopedia Live');

    const jam = rekomendasi.find((r) => r.judul.includes('jam mulai'));
    expect(jam.deskripsi).toContain('19:00');

    const produk = rekomendasi.find((r) => r.judul.includes('produk terlaris'));
    expect(produk.deskripsi).toContain('ASUS Vivobook');
  });

  it('tidak menggabungkan platform dan jam terbaik menjadi satu klaim', () => {
    const rekomendasi = susunRekomendasiLive(DATA);
    const platform = rekomendasi.find((r) => r.judul.includes('platform dengan penjualan terbesar'));

    expect(platform.deskripsi).toContain('Tokopedia Live');
    expect(platform.deskripsi).not.toContain('19:00');
  });

  it('tidak menghasilkan rekomendasi bila data kosong', () => {
    expect(susunRekomendasiLive({})).toEqual([]);
  });
});
