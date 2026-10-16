// Service statistik - fungsi untuk statistik dan analisis
import { query, queryOne } from '../config/db.js';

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
 * Ambil tren penjualan bulanan
 * @param {number} n - Jumlah bulan
 * @param {Object} options - Opsi filter
 * @returns {Promise<Object>}
 */
export async function trenBulanan(n = 7, options = {}) {
  const { hostId } = options;
  const bulanArray = generateBulanArray(n);

  // Query marketplace (pesanan)
  let mpQuery = `
    SELECT DATE_FORMAT(p.tanggal_pesanan, '%Y-%m') as bulan,
           SUM(p.total_harga) as total
    FROM pesanan p
    WHERE p.status != 'dibatalkan'
      AND DATE_FORMAT(p.tanggal_pesanan, '%Y-%m') IN (${bulanArray.map(() => '?').join(',')})
  `;
  const mpParams = [...bulanArray];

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
 * @returns {Promise<Object>}
 */
export async function perbandinganMingguan() {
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
    `, [startStr, endStr]);

    // Live
    const [liveResult] = await query(`
      SELECT COALESCE(SUM(l.total_penjualan), 0) as total,
             COUNT(*) as jumlah
      FROM laporan_live l
      JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
      WHERE j.tanggal >= ?
        AND j.tanggal <= ?
    `, [startStr, endStr]);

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
 * Ambil produk terlaris
 * @param {Object} options
 * @returns {Promise<Array>}
 */
export async function produkTerlaris(options = {}) {
  const {
    dari,
    sampai,
    limit = 10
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

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  return await query(`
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
    LIMIT ?
  `, [...params, limit]);
}

/**
 * Ambil performa live
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function performaLive(options = {}) {
  const { dari, sampai } = options;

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
           SUM(l.shares) as total_shares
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
           AVG(l.total_penjualan) as rata_penjualan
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
           SUM(l.shares) as total_shares
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON j.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY pl.id_platform, pl.nama_platform
    ORDER BY total_penjualan DESC
  `, params);

  // Slot terbaik (hari + jam + platform dengan rata-rata tertinggi, minimal 2 sesi)
  const slotTerbaik = await query(`
    SELECT DAYNAME(j.tanggal) as hari,
           HOUR(j.jam_mulai) as jam_mulai,
           pl.nama_platform,
           COUNT(*) as jumlah_sesi,
           AVG(l.total_penjualan) as rata_penjualan
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON j.id_platform = pl.id_platform
    ${whereClause}
    GROUP BY DAYNAME(j.tanggal), HOUR(j.jam_mulai), pl.id_platform
    HAVING COUNT(*) >= 2
    ORDER BY rata_penjualan DESC
    LIMIT 5
  `, params);

  return {
    per_hari: perHari.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0
    })),
    per_jam: perJam.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0
    })),
    per_platform: perPlatform.map(p => ({
      ...p,
      total_penjualan: Number(p.total_penjualan) || 0,
      rata_penjualan: Number(p.rata_penjualan) || 0
    })),
    slot_terbaik: slotTerbaik.map(p => ({
      ...p,
      rata_penjualan: Number(p.rata_penjualan) || 0
    }))
  };
}

/**
 * Ringkasan statistik lengkap
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getRingkasanStatistik(options = {}) {
  const { dari, sampai, hostId } = options;

  const dateConditions = [];
  const dateParams = [];

  if (dari) {
    dateConditions.push('tanggal >= ?');
    dateParams.push(dari);
  }

  if (sampai) {
    dateConditions.push('tanggal <= ?');
    dateParams.push(sampai);
  }

  const whereClause = dateConditions.length > 0 ? `WHERE ${dateConditions.join(' AND ')}` : '';

  // Marketplace
  let mpConditions = ['status != ?'];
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
  let liveConditions = ['1=1'];
  const liveParams = [...dateParams];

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
  let bonusQuery = `
    SELECT COALESCE(SUM(b.jumlah_bonus), 0) as total_bonus,
           COUNT(DISTINCT b.id_host) as jumlah_host
    FROM bonus_host b
    JOIN laporan_live l ON b.id_laporan = l.id_laporan
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE b.status = 'estimasi'
  `;
  const bonusParams = [...dateParams];

  if (hostId) {
    bonusQuery += ' AND j.id_host = ?';
    bonusParams.push(hostId);
  }

  const [bonusResult] = await query(bonusQuery, bonusParams);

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
