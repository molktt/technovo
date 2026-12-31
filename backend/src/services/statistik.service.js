// Service statistik - fungsi untuk statistik dan analisis
import { query, queryOne } from '../config/db.js';
import env from '../config/env.js';
import { daftarBulanRentang, daftarMingguRentang } from './analisis/penjualan.helpers.js';

/**
 * Generate array bulan terakhir
 * @param {number} n - Jumlah bulan
 * @returns {string[]} Array bulan format YYYY-MM
 */
function generateBulanArray(n) {
  const result = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    result.push(`${year}-${month}`);
  }
  return result;
}

/**
 * Hitung pertumbuhan month-over-month
 * @param {number} current - Nilai bulan ini
 * @param {number} previous - Nilai bulan sebelumnya
 * @returns {number|null} Persentase pertumbuhan
 */
function hitungMoM(current, previous) {
  if (previous === 0) return null;
  return Math.round((current - previous) / previous * 100 * 100) / 100;
}

/**
 * Hitung tingkat engagement live dari tayangan dan interaksi.
 * Engagement dihitung dari like, komentar, dan share dibanding tayangan.
 * @param {number} views - Jumlah tayangan
 * @param {number} likes - Jumlah like
 * @param {number} comments - Jumlah komentar
 * @param {number} shares - Jumlah share
 * @returns {number} Persentase engagement, 0 bila tidak ada tayangan
 */
export function hitungEngagement(views, likes, comments, shares) {
  const tayangan = Number(views) || 0;
  if (!tayangan) return 0;
  const interaksi = (Number(likes) || 0) + (Number(comments) || 0) + (Number(shares) || 0);
  return Math.round((interaksi / tayangan) * 10000) / 100;
}

/**
 * Ambil tren penjualan bulanan.
 * Bila `dari` dan `sampai` diisi, tren mengikuti periode tersebut dan hanya
 * menghitung transaksi yang berada di dalam rentang itu.
 * @param {number} n - Jumlah bulan (dipakai bila tidak ada rentang tanggal)
 * @param {Object} options - Opsi filter
 * @param {string} [options.dari] - Tanggal mulai (YYYY-MM-DD)
 * @param {string} [options.sampai] - Tanggal akhir (YYYY-MM-DD)
 * @param {number} [options.hostId] - Batasi ke satu host
 * @returns {Promise<Object>}
 */
export async function trenBulanan(n = 7, options = {}) {
  const { hostId, dari, sampai } = options;
  const pakaiRentang = Boolean(dari && sampai);
  const bulanArray = pakaiRentang ? daftarBulanRentang(dari, sampai) : generateBulanArray(n);
  if (!bulanArray.length) return [];

  // Query marketplace (pesanan)
  let mpQuery = `
    SELECT DATE_FORMAT(p.tanggal_pesanan, '%Y-%m') as bulan,
           SUM(p.total_harga) as total
    FROM pesanan p
    WHERE p.status != 'dibatalkan'
      AND DATE_FORMAT(p.tanggal_pesanan, '%Y-%m') IN (${bulanArray.map(() => '?').join(',')})
  `;
  const mpParams = [...bulanArray];

  if (pakaiRentang) {
    mpQuery += ' AND DATE(p.tanggal_pesanan) >= ? AND DATE(p.tanggal_pesanan) <= ?';
    mpParams.push(dari, sampai);
  }

  if (hostId) {
    mpQuery += ' AND p.id_user = ?';
    mpParams.push(hostId);
  }

  mpQuery += ' GROUP BY DATE_FORMAT(p.tanggal_pesanan, \'%Y-%m\')';

  const mpResults = await query(mpQuery, mpParams);
  const mpMap = {};
  mpResults.forEach(r => { mpMap[r.bulan] = Number(r.total) || 0; });

  // Query live
  let liveQuery = `
    SELECT DATE_FORMAT(j.tanggal, '%Y-%m') as bulan,
           SUM(l.total_penjualan) as total
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE DATE_FORMAT(j.tanggal, '%Y-%m') IN (${bulanArray.map(() => '?').join(',')})
  `;
  const liveParams = [...bulanArray];

  if (pakaiRentang) {
    liveQuery += ' AND j.tanggal >= ? AND j.tanggal <= ?';
    liveParams.push(dari, sampai);
  }

  if (hostId) {
    liveQuery += ' AND j.id_host = ?';
    liveParams.push(hostId);
  }

  liveQuery += ' GROUP BY DATE_FORMAT(j.tanggal, \'%Y-%m\')';

  const liveResults = await query(liveQuery, liveParams);
  const liveMap = {};
  liveResults.forEach(r => { liveMap[r.bulan] = Number(r.total) || 0; });

  // Build response
  const data = bulanArray.map((bulan, idx) => {
    const mpCurrent = mpMap[bulan] || 0;
    const liveCurrent = liveMap[bulan] || 0;
    const mpPrevious = idx > 0 ? (mpMap[bulanArray[idx - 1]] || 0) : 0;
    const livePrevious = idx > 0 ? (liveMap[bulanArray[idx - 1]] || 0) : 0;

    return {
      bulan,
      marketplace: {
        total: mpCurrent,
        pertumbuhan: hitungMoM(mpCurrent, mpPrevious)
      },
      live: {
        total: liveCurrent,
        pertumbuhan: hitungMoM(liveCurrent, livePrevious)
      }
    };
  });

  return data;
}

/**
 * Ambil perbandingan 4 minggu terakhir
 * @param {Object} options
 * @param {string} [options.dari] - Tanggal mulai (YYYY-MM-DD)
 * @param {string} [options.sampai] - Tanggal akhir (YYYY-MM-DD)
 * @param {number} [options.hostId] - Batasi ke satu host
 * @returns {Promise<Object>}
 */
export async function perbandinganMingguan(options = {}) {
  const { hostId, dari, sampai } = options;

  // Bila rentang tanggal diisi, minggu mengikuti periode tersebut
  if (dari && sampai) {
    return perbandinganMingguanRentang({ dari, sampai, hostId });
  }

  const today = new Date();
  const weeks = [];

  // Generate 4 minggu terakhir
  for (let i = 3; i >= 0; i--) {
    const weekEnd = new Date(today);
    weekEnd.setDate(today.getDate() - (i * 7));
    const weekStart = new Date(weekEnd);
    weekStart.setDate(weekEnd.getDate() - 6);

    const startStr = weekStart.toISOString().slice(0, 10);
    const endStr = weekEnd.toISOString().slice(0, 10);

    // Marketplace
    const [mpResult] = await query(`
      SELECT COALESCE(SUM(total_harga), 0) as total,
             COUNT(*) as jumlah
      FROM pesanan
      WHERE status != 'dibatalkan'
        AND DATE(tanggal_pesanan) >= ?
        AND DATE(tanggal_pesanan) <= ?
        ${hostId ? 'AND id_user = ?' : ''}
    `, hostId ? [startStr, endStr, hostId] : [startStr, endStr]);

    // Live
    const [liveResult] = await query(`
      SELECT COALESCE(SUM(l.total_penjualan), 0) as total,
             COUNT(*) as jumlah
      FROM laporan_live l
      JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
      WHERE j.tanggal >= ?
        AND j.tanggal <= ?
        ${hostId ? 'AND j.id_host = ?' : ''}
    `, hostId ? [startStr, endStr, hostId] : [startStr, endStr]);

    weeks.push({
      minggu_ke: 4 - i,
      tanggal_mulai: startStr,
      tanggal_selesai: endStr,
      marketplace: {
        total: Number(mpResult.total),
        jumlah_transaksi: Number(mpResult.jumlah)
      },
      live: {
        total: Number(liveResult.total),
        jumlah_sesi: Number(liveResult.jumlah)
      }
    });
  }

  return weeks;
}

/**
 * Perbandingan mingguan untuk satu rentang tanggal.
 * Weeks dimulai dari tanggal `dari` dan dibagi per 7 hari.
 * @param {Object} options
 * @param {string} options.dari - Tanggal mulai (YYYY-MM-DD)
 * @param {string} options.sampai - Tanggal akhir (YYYY-MM-DD)
 * @param {number} [options.hostId] - Batasi ke satu host
 * @returns {Promise<Array>}
 */
async function perbandinganMingguanRentang({ dari, sampai, hostId }) {
  const minggu = daftarMingguRentang(dari, sampai);
  if (!minggu.length) return [];

  // Nomor minggu dihitung dari jarak hari terhadap tanggal mulai periode
  const mpParams = [dari, dari, sampai];
  let mpQuery = `
    SELECT FLOOR(DATEDIFF(DATE(p.tanggal_pesanan), ?) / 7) + 1 as minggu,
           COALESCE(SUM(p.total_harga), 0) as total,
           COUNT(*) as jumlah
    FROM pesanan p
    WHERE p.status != 'dibatalkan'
      AND DATE(p.tanggal_pesanan) >= ?
      AND DATE(p.tanggal_pesanan) <= ?
  `;
  if (hostId) {
    mpQuery += ' AND p.id_user = ?';
    mpParams.push(hostId);
  }
  mpQuery += ' GROUP BY minggu';
  const mpResults = await query(mpQuery, mpParams);

  const liveParams = [dari, dari, sampai];
  let liveQuery = `
    SELECT FLOOR(DATEDIFF(j.tanggal, ?) / 7) + 1 as minggu,
           COALESCE(SUM(l.total_penjualan), 0) as total,
           COUNT(*) as jumlah
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE j.tanggal >= ?
      AND j.tanggal <= ?
  `;
  if (hostId) {
    liveQuery += ' AND j.id_host = ?';
    liveParams.push(hostId);
  }
  liveQuery += ' GROUP BY minggu';
  const liveResults = await query(liveQuery, liveParams);

  const mpMap = new Map(mpResults.map((r) => [Number(r.minggu), r]));
  const liveMap = new Map(liveResults.map((r) => [Number(r.minggu), r]));

  return minggu.map((w) => {
    const mp = mpMap.get(w.minggu_ke);
    const live = liveMap.get(w.minggu_ke);
    return {
      minggu_ke: w.minggu_ke,
      tanggal_mulai: w.tanggal_mulai,
      tanggal_selesai: w.tanggal_selesai,
      marketplace: {
        total: Number(mp?.total) || 0,
        jumlah_transaksi: Number(mp?.jumlah) || 0
      },
      live: {
        total: Number(live?.total) || 0,
        jumlah_sesi: Number(live?.jumlah) || 0
      }
    };
  });
}

/**
 * Ambil produk terlaris
 * @param {Object} options
 * @returns {Promise<Array>}
 */
export async function produkTerlaris(options = {}) {
  const {
    dari,
    sampai,
    limit = 10,
    includeLive = false,
    hostId,
  } = options;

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
  if (hostId) {
    conditions.push('p.id_user = ?');
    params.push(hostId);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const marketplaceRows = await query(`
    SELECT pr.id_produk, pr.kode_sku, pr.nama_produk,
           SUM(dp.qty) as total_terjual,
           SUM(dp.subtotal) as total_penjualan,
           COUNT(DISTINCT p.id_pesanan) as jumlah_pesanan
    FROM detail_pesanan dp
    JOIN pesanan p ON dp.id_pesanan = p.id_pesanan
    JOIN produk pr ON dp.id_produk = pr.id_produk
    ${whereClause}
    GROUP BY pr.id_produk, pr.kode_sku, pr.nama_produk
    ORDER BY total_terjual DESC
    ${includeLive ? '' : 'LIMIT ?'}
  `, includeLive ? params : [...params, limit]);

  if (!includeLive) return marketplaceRows;

  const liveConditions = [];
  const liveParams = [];
  if (dari) { liveConditions.push('j.tanggal >= ?'); liveParams.push(dari); }
  if (sampai) { liveConditions.push('j.tanggal <= ?'); liveParams.push(sampai); }
  if (hostId) { liveConditions.push('j.id_host = ?'); liveParams.push(hostId); }
  const liveWhere = liveConditions.length ? `WHERE ${liveConditions.join(' AND ')}` : '';
  const liveRows = await query(`
    SELECT pr.id_produk, pr.kode_sku, pr.nama_produk,
           SUM(dpl.qty_terjual) as total_terjual,
           SUM(dpl.subtotal) as total_penjualan,
           COUNT(DISTINCT l.id_laporan) as jumlah_pesanan
    FROM detail_produk_live dpl
    JOIN laporan_live l ON dpl.laporan_live_id = l.id_laporan
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN produk pr ON dpl.produk_id = pr.id_produk
    ${liveWhere}
    GROUP BY pr.id_produk, pr.kode_sku, pr.nama_produk
  `, liveParams);
  const combined = new Map();
  for (const row of [...marketplaceRows, ...liveRows]) {
    const current = combined.get(row.id_produk) || { ...row, total_terjual: 0, total_penjualan: 0, jumlah_pesanan: 0 };
    current.total_terjual += Number(row.total_terjual) || 0;
    current.total_penjualan += Number(row.total_penjualan) || 0;
    current.jumlah_pesanan += Number(row.jumlah_pesanan) || 0;
    combined.set(row.id_produk, current);
  }
  return [...combined.values()]
    .sort((a, b) => b.total_terjual - a.total_terjual || b.total_penjualan - a.total_penjualan)
    .slice(0, limit);
}

/**
 * Ambil performa live
 *
 * Menghasilkan ringkasan, agregasi per hari, per jam, per platform, per
 * kombinasi hari dan platform, slot terbaik, serta produk terlaris selama
 * live. Semua angka mengikuti rentang tanggal dan platform yang diminta.
 * @param {Object} options
 * @param {string} [options.dari] - Tanggal mulai (YYYY-MM-DD)
 * @param {string} [options.sampai] - Tanggal akhir (YYYY-MM-DD)
 * @param {number} [options.idPlatform] - Batasi ke satu platform
 * @returns {Promise<Object>}
 */
export async function performaLive(options = {}) {
  const { dari, sampai, idPlatform } = options;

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

  if (idPlatform) {
    conditions.push('j.id_platform = ?');
    params.push(idPlatform);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Agregasi per hari
  const perHari = await query(`
    SELECT DAYNAME(j.tanggal) as hari,
           COUNT(*) as jumlah_sesi,
           SUM(l.total_penjualan) as total_penjualan,
           AVG(l.total_penjualan) as rata_penjualan,
           SUM(l.views) as total_views,
           SUM(l.likes) as total_likes,
           SUM(l.comments) as total_comments,
           SUM(l.shares) as total_shares,
           SUM(l.total_orders) as total_orders,
           SUM(l.produk_terjual) as total_produk_terjual
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    ${whereClause}
    GROUP BY DAYNAME(j.tanggal)
    ORDER BY FIELD(DAYNAME(j.tanggal), 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
  `, params);

  // Agregasi per jam mulai
  const perJam = await query(`
    SELECT HOUR(j.jam_mulai) as jam_mulai,
           COUNT(*) as jumlah_sesi,
           SUM(l.total_penjualan) as total_penjualan,
           AVG(l.total_penjualan) as rata_penjualan,
           SUM(l.views) as total_views,
           SUM(l.likes) as total_likes,
           SUM(l.comments) as total_comments,
           SUM(l.shares) as total_shares
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    ${whereClause}
    GROUP BY HOUR(j.jam_mulai)
    ORDER BY jam_mulai
  `, params);

  // Agregasi per platform
  const perPlatform = await query(`
    SELECT pl.id_platform, pl.nama_platform,
           COUNT(*) as jumlah_sesi,
           SUM(l.total_penjualan) as total_penjualan,
           AVG(l.total_penjualan) as rata_penjualan,
           SUM(l.views) as total_views,
           SUM(l.likes) as total_likes,
           SUM(l.comments) as total_comments,
           SUM(l.shares) as total_shares,
           SUM(l.total_orders) as total_orders,
           SUM(l.produk_terjual) as total_produk_terjual
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON j.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY pl.id_platform, pl.nama_platform
    ORDER BY total_penjualan DESC
  `, params);

  // Penjualan per hari dan platform untuk grafik batang bertumpuk
  const perHariPlatform = await query(`
    SELECT DAYNAME(j.tanggal) as hari,
           pl.id_platform, pl.nama_platform,
           COUNT(*) as jumlah_sesi,
           SUM(l.total_penjualan) as total_penjualan,
           SUM(l.views) as total_views
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON j.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY DAYNAME(j.tanggal), pl.id_platform, pl.nama_platform
    ORDER BY FIELD(DAYNAME(j.tanggal), 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')
  `, params);

  // Slot terbaik (hari + jam + platform dengan rata-rata tertinggi, minimal sesuai ambang)
  const minSesiSlot = env.REK_SLOT_MIN_SESI;
  const slotTerbaik = await query(`
    SELECT DAYNAME(j.tanggal) as hari,
           HOUR(j.jam_mulai) as jam_mulai,
           pl.nama_platform,
           COUNT(*) as jumlah_sesi,
           AVG(l.total_penjualan) as rata_penjualan,
           SUM(l.total_penjualan) as total_penjualan,
           SUM(l.views) as total_views,
           SUM(l.likes) as total_likes,
           SUM(l.comments) as total_comments,
           SUM(l.shares) as total_shares,
           SUM(l.total_orders) as total_orders
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON j.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY DAYNAME(j.tanggal), HOUR(j.jam_mulai), pl.id_platform
    HAVING COUNT(*) >= ?
    ORDER BY rata_penjualan DESC
    LIMIT 10
  `, [...params, minSesiSlot]);

  // Produk terlaris selama live streaming
  const produkTerlarisLive = await query(`
    SELECT pr.id_produk, pr.kode_sku, pr.nama_produk,
           SUM(dpl.qty_terjual) as total_terjual,
           SUM(dpl.subtotal) as total_penjualan,
           COUNT(DISTINCT l.id_laporan) as jumlah_sesi
    FROM detail_produk_live dpl
    JOIN laporan_live l ON dpl.laporan_live_id = l.id_laporan
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN produk pr ON dpl.produk_id = pr.id_produk
    ${whereClause}
    GROUP BY pr.id_produk, pr.kode_sku, pr.nama_produk
    ORDER BY total_terjual DESC, total_penjualan DESC
    LIMIT 10
  `, params);

  // Ringkasan seluruh sesi live pada rentang yang diminta
  const ringkasanBaris = await queryOne(`
    SELECT COUNT(*) as jumlah_sesi,
           COUNT(DISTINCT j.id_platform) as jumlah_platform,
           SUM(l.total_penjualan) as total_penjualan,
           SUM(l.views) as total_views,
           SUM(l.likes) as total_likes,
           SUM(l.comments) as total_comments,
           SUM(l.shares) as total_shares,
           SUM(l.total_orders) as total_orders,
           SUM(l.produk_terjual) as total_produk_terjual
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    ${whereClause}
  `, params) || {};

  const totalPenjualan = Number(ringkasanBaris.total_penjualan) || 0;
  const totalViews = Number(ringkasanBaris.total_views) || 0;
  const jumlahSesi = Number(ringkasanBaris.jumlah_sesi) || 0;

  return {
    ringkasan: {
      jumlah_sesi: jumlahSesi,
      jumlah_platform: Number(ringkasanBaris.jumlah_platform) || 0,
      total_penjualan: totalPenjualan,
      total_views: totalViews,
      total_orders: Number(ringkasanBaris.total_orders) || 0,
      total_produk_terjual: Number(ringkasanBaris.total_produk_terjual) || 0,
      engagement_rate: hitungEngagement(
        totalViews,
        Number(ringkasanBaris.total_likes) || 0,
        Number(ringkasanBaris.total_comments) || 0,
        Number(ringkasanBaris.total_shares) || 0,
      ),
      rata_penjualan: jumlahSesi ? totalPenjualan / jumlahSesi : 0,
      rata_views: jumlahSesi ? totalViews / jumlahSesi : 0,
    },
    per_hari: perHari.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0,
      engagement_rate: hitungEngagement(
        Number(p.total_views) || 0,
        Number(p.total_likes) || 0,
        Number(p.total_comments) || 0,
        Number(p.total_shares) || 0,
      ),
    })),
    per_jam: perJam.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0,
      engagement_rate: hitungEngagement(
        Number(p.total_views) || 0,
        Number(p.total_likes) || 0,
        Number(p.total_comments) || 0,
        Number(p.total_shares) || 0,
      ),
    })),
    per_platform: perPlatform.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0,
      engagement_rate: hitungEngagement(
        Number(p.total_views) || 0,
        Number(p.total_likes) || 0,
        Number(p.total_comments) || 0,
        Number(p.total_shares) || 0,
      ),
      persentase: totalPenjualan
        ? ((Number(p.total_penjualan) || 0) / totalPenjualan) * 100
        : 0,
    })),
    per_hari_platform: perHariPlatform.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      total_views: Number(p.total_views) || 0,
    })),
    slot_terbaik: slotTerbaik.map(p => ({
      ...p,
      rata_penjualan: Number(p.rata_penjualan) || 0,
      total_penjualan: Number(p.total_penjualan) || 0,
      engagement_rate: hitungEngagement(
        Number(p.total_views) || 0,
        Number(p.total_likes) || 0,
        Number(p.total_comments) || 0,
        Number(p.total_shares) || 0,
      ),
    })),
    produk_terlaris: produkTerlarisLive.map(p => ({
      ...p,
      total_terjual: Number(p.total_terjual) || 0,
      total_penjualan: Number(p.total_penjualan) || 0,
      jumlah_sesi: Number(p.jumlah_sesi) || 0,
    })),
  };
}

/**
 * Ringkasan statistik lengkap
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getRingkasanStatistik(options = {}) {
  const { dari, sampai, hostId } = options;

  // Marketplace
  const mpConditions = ['status != ?'];
  const mpParams = ['dibatalkan'];

  if (dari) {
    mpConditions.push('DATE(tanggal_pesanan) >= ?');
    mpParams.push(dari);
  }
  if (sampai) {
    mpConditions.push('DATE(tanggal_pesanan) <= ?');
    mpParams.push(sampai);
  }
  if (hostId) {
    mpConditions.push('id_user = ?');
    mpParams.push(hostId);
  }

  const [mpResult] = await query(`
    SELECT COALESCE(SUM(total_harga), 0) as total,
           COUNT(*) as jumlah_transaksi,
           COALESCE(SUM(total_item), 0) as total_produk
    FROM pesanan
    WHERE ${mpConditions.join(' AND ')}
  `, mpParams);

  // Live
  const liveConditions = ['1=1'];
  const liveParams = [];

  if (dari) {
    liveConditions.push('j.tanggal >= ?');
    liveParams.push(dari);
  }
  if (sampai) {
    liveConditions.push('j.tanggal <= ?');
    liveParams.push(sampai);
  }
  if (hostId) {
    liveConditions.push('j.id_host = ?');
    liveParams.push(hostId);
  }

  const [liveResult] = await query(`
    SELECT COALESCE(SUM(l.total_penjualan), 0) as total,
           COUNT(*) as jumlah_sesi,
           COALESCE(SUM(l.produk_terjual), 0) as total_produk,
           COALESCE(SUM(l.views), 0) as total_views,
           COALESCE(SUM(l.likes), 0) as total_likes,
           COALESCE(SUM(l.comments), 0) as total_comments,
           COALESCE(SUM(l.shares), 0) as total_shares
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE ${liveConditions.join(' AND ')}
  `, liveParams);

  // Estimasi bonus host
  const bonusConditions = ["b.status = 'estimasi'"];
  const bonusParams = [];

  if (dari) {
    bonusConditions.push('j.tanggal >= ?');
    bonusParams.push(dari);
  }
  if (sampai) {
    bonusConditions.push('j.tanggal <= ?');
    bonusParams.push(sampai);
  }
  if (hostId) {
    bonusConditions.push('j.id_host = ?');
    bonusParams.push(hostId);
  }

  const [bonusResult] = await query(`
    SELECT COALESCE(SUM(b.jumlah_bonus), 0) as total_bonus,
           COUNT(DISTINCT b.id_host) as jumlah_host
    FROM bonus_host b
    JOIN laporan_live l ON b.id_laporan = l.id_laporan
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE ${bonusConditions.join(' AND ')}
  `, bonusParams);

  return {
    marketplace: {
      total_penjualan: Number(mpResult.total),
      jumlah_transaksi: Number(mpResult.jumlah_transaksi),
      total_produk: Number(mpResult.total_produk)
    },
    live: {
      total_penjualan: Number(liveResult.total),
      jumlah_sesi: Number(liveResult.jumlah_sesi),
      total_produk: Number(liveResult.total_produk),
      views: Number(liveResult.total_views),
      likes: Number(liveResult.total_likes),
      comments: Number(liveResult.total_comments),
      shares: Number(liveResult.total_shares)
    },
    estimasi_bonus: {
      total: Number(bonusResult.total_bonus),
      jumlah_host: Number(bonusResult.jumlah_host)
    }
  };
}

export default {
  trenBulanan,
  perbandinganMingguan,
  produkTerlaris,
  performaLive,
  getRingkasanStatistik,
};
