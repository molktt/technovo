import { describe, expect, it } from 'vitest';
import { getDashboardEndpoint, mapDashboardData, mapDashboardTrend, mapTopProducts } from '@/lib/dashboard';

describe('pemilihan dashboard per role', () => {
  it.each([
    ['leader', '/dashboard/leader'],
    ['admin_operasional', '/dashboard/admin'],
    ['host', '/dashboard/host'],
  ])('role %s memakai endpoint yang benar', (role, endpoint) => {
    expect(getDashboardEndpoint(role)).toBe(endpoint);
  });

  it('role yang tidak dikenal tidak memilih endpoint', () => {
    expect(getDashboardEndpoint('guest')).toBeNull();
  });
});

describe('pemetaan data dashboard', () => {
  it('memetakan ringkasan leader termasuk nilai nol', () => {
    const result = mapDashboardData('leader', {
      ringkasan: {
        marketplace: { total_penjualan: 0, jumlah_transaksi: 0, total_produk: 0 },
        live: { total_penjualan: 0, jumlah_sesi: 0, total_produk: 0 },
        estimasi_bonus: { total: 0 },
      },
      grafik_7_bulan: [{ bulan: '2026-01', marketplace: { total: 1000000 }, live: { total: 500000 } }],
      produk_terlaris: [{ nama_produk: 'Produk A', total_terjual: 4, total_penjualan: 5000 }],
    });
    expect(result.summary).toEqual({
      totalSales: 0, marketplaceSales: 0, liveSales: 0, transactions: 0,
      marketplaceTransactions: 0, liveSessions: 0, products: 0, bonus: 0,
    });
    expect(result.trend).toEqual([{ bulan: 'Jan', marketplace: 1000000, live: 500000, total: 1500000 }]);
    expect(result.productsTop[0]).toMatchObject({ label: 'Produk A', value: 4, omzet: 5000 });
  });

  it('memetakan status dan stok admin serta menjaga status nol', () => {
    const result = mapDashboardData('admin_operasional', {
      marketplace: { total_penjualan: 12000, jumlah_pesanan: 3 },
      pesanan_per_status: { diproses: 2 },
      stok: { total_produk: 5, habis: 1, menipis: 2 },
      grafik_penjualan_bulanan: [{ bulan: '2026-02', marketplace: 12000 }],
    });
    expect(result.summary).toEqual({ sales: 12000, orders: 3 });
    expect(result.statuses.diproses).toBe(2);
    expect(result.statuses.baru).toBe(0);
    expect(result.stock).toEqual({ total: 5, empty: 1, low: 2 });
    expect(result.trend[0]).toMatchObject({ bulan: 'Feb', marketplace: 12000 });
  });

  it('memetakan jadwal dan sesi belum dilaporkan untuk host', () => {
    const result = mapDashboardData('host', {
      live: { total_penjualan: 100, produk_terjual: 2, jumlah_sesi: 1, views: 3 },
      bonus: { bulan_ini: { total: 50 }, periode_pilihan: { total: 25 } },
      jadwal_mendatang: [{ judul: 'A' }, { judul: 'B' }, { judul: 'C' }, { judul: 'D' }],
      sesi_belum_dilaporkan: [{ id_jadwal: 1 }],
    });
    expect(result.summary).toMatchObject({ sales: 100, products: 2, sessions: 1, bonusMonth: 50, bonusPeriod: 25 });
    expect(result.upcoming).toHaveLength(3);
    expect(result.unreported).toBe(1);
    expect(mapDashboardData('unknown', {})).toBeNull();
  });

  it('memetakan grafik mingguan API untuk admin dan host', () => {
    const weekly = [{ minggu_ke: 1, marketplace: { total: 12000 }, live: { total: 5000 } }];
    const admin = mapDashboardData('admin_operasional', { grafik_marketplace: weekly });
    const host = mapDashboardData('host', { grafik_live: weekly, bonus: { semua_periode: { total: 25 } } });
    expect(admin.trend[0]).toMatchObject({ bulan: 'Minggu 1', marketplace: 12000, live: 0, total: 12000 });
    expect(host.trend[0]).toMatchObject({ bulan: 'Minggu 1', marketplace: 0, live: 5000, total: 5000 });
    expect(host.summary.bonusPeriod).toBe(25);
  });

  it('menangani daftar tren dan produk kosong', () => {
    expect(mapDashboardTrend(null)).toEqual([]);
    expect(mapTopProducts(undefined)).toEqual([]);
  });
});
