import { bulanSingkat } from '@/lib/format';

export const DASHBOARD_ENDPOINTS = {
  leader: '/dashboard/leader',
  admin_operasional: '/dashboard/admin',
  host: '/dashboard/host',
};

export function getDashboardEndpoint(role) {
  return DASHBOARD_ENDPOINTS[role] || null;
}

function numeric(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function mapDashboardTrend(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    const period = row.bulan || row.label || row.minggu || (row.minggu_ke ? `Minggu ${row.minggu_ke}` : '');
    const marketplace = numeric(row.marketplace?.total ?? row.marketplace);
    const live = numeric(row.live?.total ?? row.live);
    return {
      bulan: String(period).startsWith('Minggu ') ? period : bulanSingkat(period),
      marketplace,
      live,
      total: numeric(row.total ?? marketplace + live),
    };
  });
}

export function mapTopProducts(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, 5).map((row) => ({
    label: row.nama_produk || 'Produk',
    value: numeric(row.total_terjual ?? row.qty_terjual),
    omzet: numeric(row.total_penjualan ?? row.omzet),
  }));
}

export function mapDashboardData(role, payload = {}) {
  const data = payload && typeof payload === 'object' ? payload : {};
  if (role === 'leader') {
    const summary = data.ringkasan || {};
    const marketplace = summary.marketplace || {};
    const live = summary.live || {};
    const detail = data.performa_live || {};
    const best = detail.sesi_terbaik ? [detail.sesi_terbaik] : [];
    return {
      summary: {
        totalSales: numeric(summary.total_penjualan ?? numeric(marketplace.total_penjualan) + numeric(live.total_penjualan)),
        marketplaceSales: numeric(marketplace.total_penjualan),
        liveSales: numeric(live.total_penjualan),
        transactions: numeric(marketplace.jumlah_transaksi) + numeric(live.jumlah_sesi),
        marketplaceTransactions: numeric(marketplace.jumlah_transaksi),
        liveSessions: numeric(live.jumlah_sesi),
        products: numeric(marketplace.total_produk) + numeric(live.total_produk),
        bonus: numeric(summary.estimasi_bonus?.total ?? summary.estimasi_bonus),
      },
      trend: mapDashboardTrend(data.grafik_penjualan || data.grafik_7_bulan),
      productsTop: mapTopProducts(data.produk_terlaris),
      platforms: Array.isArray(data.penjualan_per_platform) ? data.penjualan_per_platform.map((item) => ({
        name: item.nama_platform || item.platform || 'Platform',
        value: numeric(item.total_penjualan ?? item.total),
      })) : [],
      salesByHour: Array.isArray(data.penjualan_per_jam) ? data.penjualan_per_jam.map((item) => ({
        label: item.jam || item.label || `${item.jam_mulai || ''}`,
        value: numeric(item.total_penjualan ?? item.total ?? item.jumlah),
      })) : [],
      customerGrowth: Array.isArray(data.pertumbuhan_pelanggan) ? data.pertumbuhan_pelanggan.map((item) => ({
        label: bulanSingkat(item.bulan || item.label),
        value: numeric(item.total_pelanggan ?? item.jumlah ?? item.total),
      })) : [],
      categories: Array.isArray(data.kategori_teratas) ? data.kategori_teratas.map((item) => ({
        label: item.nama_kategori || item.label || 'Kategori',
        value: numeric(item.total_terjual ?? item.jumlah ?? item.total),
      })) : [],
      insights: Array.isArray(data.ai_insight) ? data.ai_insight : [],
      recommendations: Array.isArray(data.rekomendasi) ? data.rekomendasi : [],
      performance: {
        views: numeric(detail.views),
        likes: numeric(detail.likes),
        comments: numeric(detail.comments),
        shares: numeric(detail.shares),
        sessions: best.map((item) => ({
          judul: item.judul || [item.hari, item.jam_mulai].filter(Boolean).join(' '),
          host: item.nama_host || item.host || '—',
          platform: item.nama_platform || '—',
          penjualan: numeric(item.total_penjualan ?? item.rata_penjualan),
        })),
      },
      notifications: Array.isArray(data.notifikasi_terbaru) ? data.notifikasi_terbaru : [],
    };
  }

  if (role === 'admin_operasional') {
    const marketplace = data.marketplace || {};
    const stock = data.stok || {};
    return {
      summary: {
        sales: numeric(marketplace.total_penjualan),
        orders: numeric(marketplace.jumlah_pesanan),
      },
      statuses: { baru: 0, diproses: 0, dikirim: 0, selesai: 0, dibatalkan: 0, ...data.pesanan_per_status },
      stock: {
        total: numeric(stock.total_produk),
        empty: numeric(stock.habis),
        low: numeric(stock.menipis),
      },
      trend: mapDashboardTrend(data.grafik_penjualan_bulanan || data.grafik_marketplace_bulanan || data.grafik_marketplace)
        .map((row) => ({ ...row, live: 0, total: row.marketplace })),
      productsTop: mapTopProducts(data.produk_terlaris),
      notifications: Array.isArray(data.notifikasi_terbaru) ? data.notifikasi_terbaru : [],
    };
  }

  if (role === 'host') {
    const live = data.live || {};
    const bonus = data.bonus || {};
    return {
      summary: {
        sales: numeric(live.total_penjualan),
        products: numeric(live.produk_terjual),
        sessions: numeric(live.jumlah_sesi),
        bonusPeriod: (bonus.periode_pilihan?.total ?? bonus.semua_periode?.total) == null
          ? null
          : numeric(bonus.periode_pilihan?.total ?? bonus.semua_periode?.total),
        bonusMonth: numeric(bonus.bulan_ini?.total),
      },
      performance: {
        views: numeric(live.views),
        likes: numeric(live.likes),
        comments: numeric(live.comments),
        shares: numeric(live.shares),
      },
      upcoming: Array.isArray(data.jadwal_mendatang) ? data.jadwal_mendatang.slice(0, 3) : [],
      unreported: Array.isArray(data.sesi_belum_dilaporkan)
        ? data.sesi_belum_dilaporkan.length
        : numeric(data.sesi_belum_dilaporkan),
      trend: mapDashboardTrend(data.grafik_live_bulanan || data.grafik_penjualan_bulanan || data.grafik_live)
        .map((row) => ({ ...row, marketplace: 0, total: row.live })),
      notifications: Array.isArray(data.notifikasi_terbaru) ? data.notifikasi_terbaru : [],
    };
  }

  return null;
}
