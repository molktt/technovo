// Service laporan - query untuk laporan leader
import { query } from '../config/db.js';

/**
 * Ambil laporan live untuk leader
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getLaporanLive(options = {}) {
  const { dari, sampai, id_platform, page = 1, limit = 20 } = options;
  const offset = (page - 1) * limit;

  const conditions = ['1=1'];
  const params = [];

  if (dari) {
    conditions.push('j.tanggal >= ?');
    params.push(dari);
  }

  if (sampai) {
    conditions.push('j.tanggal <= ?');
    params.push(sampai);
  }

  if (id_platform) {
    conditions.push('j.id_platform = ?');
    params.push(id_platform);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Ringkasan
  const [ringkasan] = await query(`
    SELECT COUNT(*) as jumlah_sesi,
           COALESCE(SUM(l.total_penjualan), 0) as total_penjualan,
           COALESCE(SUM(l.produk_terjual), 0) as total_produk,
           COALESCE(SUM(l.views), 0) as total_views,
           COALESCE(SUM(l.likes), 0) as total_likes,
           COALESCE(SUM(l.comments), 0) as total_comments,
           COALESCE(SUM(l.shares), 0) as total_shares,
           COALESCE(AVG(l.total_penjualan), 0) as rata_penjualan
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    ${whereClause}
  `, params);

  // Rekap per platform
  const rekapPerPlatform = await query(`
    SELECT p.id_platform, p.nama_platform,
           COUNT(*) as jumlah_sesi,
           COALESCE(SUM(l.total_penjualan), 0) as total_penjualan,
           COALESCE(AVG(l.total_penjualan), 0) as rata_penjualan,
           COALESCE(SUM(l.views), 0) as total_views
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform p ON j.id_platform = p.id_platform
    ${whereClause}
    GROUP BY p.id_platform, p.nama_platform
    ORDER BY total_penjualan DESC
  `, params);

  // Count untuk paginasi
  const [countResult] = await query(`
    SELECT COUNT(*) as total
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    ${whereClause}
  `, params);

  const total = countResult.total;

  // Daftar detail
  const daftar = await query(`
    SELECT l.id_laporan, l.id_jadwal, j.judul, j.tanggal, j.jam_mulai, j.jam_selesai,
           p.id_platform, p.nama_platform as platform,
           u.id_user as id_host, u.nama as nama_host,
           l.views, l.likes, l.comments, l.shares,
           l.produk_terjual, l.total_penjualan, l.created_at
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform p ON j.id_platform = p.id_platform
    JOIN users u ON j.id_host = u.id_user
    ${whereClause}
    ORDER BY j.tanggal DESC, j.jam_mulai DESC
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  return {
    ringkasan: {
      jumlah_sesi: Number(ringkasan.jumlah_sesi),
      total_penjualan: Number(ringkasan.total_penjualan),
      total_produk: Number(ringkasan.total_produk),
      total_views: Number(ringkasan.total_views),
      total_likes: Number(ringkasan.total_likes),
      total_comments: Number(ringkasan.total_comments),
      total_shares: Number(ringkasan.total_shares),
      rata_penjualan: Number(ringkasan.rata_penjualan),
    },
    rekap_per_platform: rekapPerPlatform.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan),
      rata_penjualan: Number(p.rata_penjualan),
      total_views: Number(p.total_views),
    })),
    daftar,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Ambil laporan marketplace untuk leader
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getLaporanMarketplace(options = {}) {
  const { dari, sampai, id_platform, page = 1, limit = 20 } = options;
  const offset = (page - 1) * limit;

  const conditions = ['p.status != ?'];
  const params = ['dibatalkan'];

  if (dari) {
    conditions.push('DATE(p.tanggal_pesanan) >= ?');
    params.push(dari);
  }

  if (sampai) {
    conditions.push('DATE(p.tanggal_pesanan) <= ?');
    params.push(sampai);
  }

  if (id_platform) {
    conditions.push('p.id_platform = ?');
    params.push(id_platform);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Ringkasan
  const [ringkasan] = await query(`
    SELECT COUNT(*) as jumlah_pesanan,
           COALESCE(SUM(p.total_harga), 0) as total_penjualan,
           COALESCE(SUM(p.total_item), 0) as total_item,
           COALESCE(AVG(p.total_harga), 0) as rata_penjualan
    FROM pesanan p
    ${whereClause}
  `, params);

  // Per status
  const perStatus = await query(`
    SELECT p.status, COUNT(*) as jumlah
    FROM pesanan p
    ${whereClause}
    GROUP BY p.status
  `, params);

  // Rekap per platform
  const rekapPerPlatform = await query(`
    SELECT p.id_platform, pl.nama_platform,
           COUNT(*) as jumlah_pesanan,
           COALESCE(SUM(p.total_harga), 0) as total_penjualan,
           COALESCE(AVG(p.total_harga), 0) as rata_penjualan
    FROM pesanan p
    JOIN platform pl ON p.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY p.id_platform, pl.nama_platform
    ORDER BY total_penjualan DESC
  `, params);

  // Count untuk paginasi
  const [countResult] = await query(`
    SELECT COUNT(*) as total
    FROM pesanan p
    ${whereClause}
  `, params);

  const total = countResult.total;

  // Daftar detail
  const daftar = await query(`
    SELECT p.id_pesanan, p.no_pesanan, p.tanggal_pesanan, p.id_platform,
           pl.nama_platform,
           pel.id_pelanggan, pel.nama as nama_pelanggan,
           u.id_user as id_admin, u.nama as nama_admin,
           p.total_item, p.total_harga, p.status, p.created_at
    FROM pesanan p
    JOIN platform pl ON p.id_platform = pl.id_platform
    JOIN pelanggan pel ON p.id_pelanggan = pel.id_pelanggan
    JOIN users u ON p.id_user = u.id_user
    ${whereClause}
    ORDER BY p.tanggal_pesanan DESC
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  return {
    ringkasan: {
      jumlah_pesanan: Number(ringkasan.jumlah_pesanan),
      total_penjualan: Number(ringkasan.total_penjualan),
      total_item: Number(ringkasan.total_item),
      rata_penjualan: Number(ringkasan.rata_penjualan),
    },
    per_status: perStatus.reduce((acc, s) => {
      acc[s.status] = Number(s.jumlah);
      return acc;
    }, {}),
    rekap_per_platform: rekapPerPlatform.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan),
      rata_penjualan: Number(p.rata_penjualan),
    })),
    daftar,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
}

export default {
  getLaporanLive,
  getLaporanMarketplace,
};
