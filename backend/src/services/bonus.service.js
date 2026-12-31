// Service bonus - pengelolaan bonus host
import { query, queryOne, withTransaction } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Konstanta periode format
 */
export const PERIODE_FORMAT = 'YYYY-MM';

/**
 * Konfigurasi bonus yang sudah difetch dari database
 * @typedef {Object} KonfigurasiBonus
 * @property {number} id_konfigurasi
 * @property {string} nama_konfigurasi
 * @property {string} tipe_bonus - 'persentase' atau 'nominal'
 * @property {number} nilai
 * @property {number} min_penjualan
 * @property {string} berlaku_mulai
 * @property {string|null} berlaku_sampai
 * @property {string} status
 */

/**
 * Hasil pemilihan konfigurasi bonus
 * @typedef {Object} KonfigurasiTerpilih
 * @property {number} id_konfigurasi
 * @property {string} nama_konfigurasi
 * @property {string} tipe_bonus
 * @property {number} nilai
 * @property {number} min_penjualan
 */

/**
 * Ambil periode dari tanggal (YYYY-MM)
 * @param {string|Date} tanggal
 * @returns {string}
 */
export function getPeriode(tanggal) {
  const d = typeof tanggal === 'string' ? new Date(tanggal) : tanggal;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Filter konfigurasi yang berlaku pada tanggal tertentu
 * @param {KonfigurasiBonus[]} konfigurasi
 * @param {string} tanggal - Format YYYY-MM-DD
 * @returns {KonfigurasiBonus[]}
 */
export function filterKonfigurasiBerlaku(konfigurasi, tanggal) {
  return konfigurasi.filter(config => {
    if (config.status !== 'aktif') return false;

    const berlakuMulai = config.berlaku_mulai;
    const berlakuSampai = config.berlaku_sampai;

    // Cek berlaku_mulai
    if (tanggal < berlakuMulai) return false;

    // Cek berlaku_sampai (jika ada)
    if (berlakuSampai && tanggal > berlakuSampai) return false;

    return true;
  });
}

/**
 * Filter konfigurasi berdasarkan minimum penjualan
 * @param {KonfigurasiBonus[]} konfigurasi
 * @param {number} totalPenjualan
 * @returns {KonfigurasiBonus[]}
 */
export function filterKonfigurasiMinPenjualan(konfigurasi, totalPenjualan) {
  return konfigurasi.filter(config => totalPenjualan >= config.min_penjualan);
}

/**
 * Pilih konfigurasi terbaik dari daftar
 * Aturan:
 * - Pakai yang min_penjualan tertinggi
 * - Jika tie, pakai yang berlaku_mulai terbaru
 * @param {KonfigurasiBonus[]} konfigurasi
 * @returns {KonfigurasiTerpilih|null}
 */
export function pilihKonfigurasi(konfigurasi) {
  if (konfigurasi.length === 0) return null;

  // Urutkan: min_penjualan DESC, berlaku_mulai DESC
  const sorted = [...konfigurasi].sort((a, b) => {
    // Prioritas 1: min_penjualan tertinggi
    if (b.min_penjualan !== a.min_penjualan) {
      return b.min_penjualan - a.min_penjualan;
    }
    // Prioritas 2: berlaku_mulai terbaru
    return new Date(b.berlaku_mulai) - new Date(a.berlaku_mulai);
  });

  const terbaik = sorted[0];
  return {
    id_konfigurasi: terbaik.id_konfigurasi,
    nama_konfigurasi: terbaik.nama_konfigurasi,
    tipe_bonus: terbaik.tipe_bonus,
    nilai: Number(terbaik.nilai),
    min_penjualan: Number(terbaik.min_penjualan),
  };
}

/**
 * Hitung jumlah bonus berdasarkan konfigurasi dan total penjualan
 * @param {KonfigurasiTerpilih} konfigurasi
 * @param {number} totalPenjualan
 * @returns {number}
 */
export function hitungJumlahBonus(konfigurasi, totalPenjualan) {
  if (!konfigurasi) return 0;

  if (konfigurasi.tipe_bonus === 'persentase') {
    // persentase: total x nilai / 100
    return Math.round(totalPenjualan * konfigurasi.nilai / 100);
  } else {
    // nominal: nilai langsung
    return konfigurasi.nilai;
  }
}

/**
 * Pilih konfigurasi bonus dan hitung bonus (fungsi utama)
 * Gabungkan filter + pilih + hitung
 * @param {KonfigurasiBonus[]} semuaKonfigurasi
 * @param {number} totalPenjualan
 * @param {string} tanggalSesi
 * @returns {{konfigurasi: KonfigurasiTerpilih|null, jumlah_bonus: number}}
 */
export function prosesBonus(semuaKonfigurasi, totalPenjualan, tanggalSesi) {
  // 1. Filter yang berlaku pada tanggal
  const berlaku = filterKonfigurasiBerlaku(semuaKonfigurasi, tanggalSesi);

  // 2. Filter yang memenuhi min_penjualan
  const memenuhi = filterKonfigurasiMinPenjualan(berlaku, totalPenjualan);

  // 3. Pilih yang terbaik
  const konfigurasi = pilihKonfigurasi(memenuhi);

  // 4. Hitung bonus
  const jumlah_bonus = hitungJumlahBonus(konfigurasi, totalPenjualan);

  return { konfigurasi, jumlah_bonus };
}

/**
 * Ambil konfigurasi bonus aktif dari database
 * @returns {Promise<KonfigurasiBonus[]>}
 */
async function getKonfigurasiAktif() {
  return await query(
    `SELECT id_konfigurasi, nama_konfigurasi, tipe_bonus, nilai, min_penjualan,
            berlaku_mulai, berlaku_sampai, status
     FROM konfigurasi_bonus
     WHERE status = 'aktif'`
  );
}

/**
 * Hitung dan simpan bonus untuk satu laporan
 * @param {number} idLaporan - ID laporan live
 * @param {Object} connection - Koneksi transaksi (optional)
 * @returns {Promise<Object|null>}
 */
export async function hitungDanSimpanBonus(idLaporan, connection = null) {
  const execQuery = async (sql, params) => {
    if (connection) {
      return connection.execute(sql, params);
    }
    return [await query(sql, params)];
  };

  // 1. Ambil data laporan dengan jadwal
  const [laporanRows] = await execQuery(
    `SELECT l.id_laporan, l.id_jadwal, l.total_penjualan, j.tanggal,
            COALESCE((SELECT SUM(p.total_harga) FROM pesanan p
                      WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS penjualan_marketplace
     FROM laporan_live l
     JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
     WHERE l.id_laporan = ?`,
    [idLaporan]
  );

  if (laporanRows.length === 0) {
    throw HttpError.notFound('Laporan');
  }

  const laporan = laporanRows[0];
  const periode = getPeriode(laporan.tanggal);

  // 2. Ambil konfigurasi aktif
  const semuaKonfigurasi = await getKonfigurasiAktif();

  // 3. Proses bonus
  const penjualanLive = Number(laporan.total_penjualan) || 0;
  const penjualanMarketplace = Number(laporan.penjualan_marketplace) || 0;
  const dasarPenjualan = penjualanLive + penjualanMarketplace;
  const { konfigurasi, jumlah_bonus } = prosesBonus(
    semuaKonfigurasi,
    dasarPenjualan,
    laporan.tanggal
  );

  // 4. Upsert ke bonus_host
  if (konfigurasi) {
    // Cek apakah sudah ada
    const [existing] = await execQuery(
      'SELECT id_bonus FROM bonus_host WHERE id_laporan = ?',
      [idLaporan]
    );

    if (existing.length > 0) {
      // Update
      await execQuery(
        `UPDATE bonus_host
         SET id_konfigurasi = ?, jumlah_bonus = ?, periode = ?
         WHERE id_laporan = ?`,
        [konfigurasi.id_konfigurasi, jumlah_bonus, periode, idLaporan]
      );
    } else {
      // Insert
      const [jadwalRows] = await execQuery(
        'SELECT id_host FROM jadwal_live WHERE id_jadwal = ?',
        [laporan.id_jadwal]
      );
      const idHost = jadwalRows[0]?.id_host;

      await execQuery(
        `INSERT INTO bonus_host (id_host, id_laporan, id_konfigurasi, jumlah_bonus, periode, status)
         VALUES (?, ?, ?, ?, ?, 'estimasi')`,
        [idHost, idLaporan, konfigurasi.id_konfigurasi, jumlah_bonus, periode]
      );
    }

    return {
      konfigurasi,
      jumlah_bonus,
      periode,
      penjualan_live: penjualanLive,
      penjualan_marketplace: penjualanMarketplace,
      dasar_penjualan: dasarPenjualan,
    };
  } else {
    // Tidak ada konfigurasi yang memenuhi - hapus bonus jika ada
    await execQuery(
      'DELETE FROM bonus_host WHERE id_laporan = ?',
      [idLaporan]
    );

    return null;
  }
}

async function refreshBonusDariPesananTertaut(idHost) {
  const params = [];
  let hostFilter = '';
  if (idHost) {
    hostFilter = ' AND j.id_host = ?';
    params.push(idHost);
  }
  const reports = await query(
    `SELECT DISTINCT l.id_laporan
     FROM laporan_live l
     JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
     WHERE (
       NOT EXISTS (SELECT 1 FROM bonus_host bh WHERE bh.id_laporan = l.id_laporan)
       OR EXISTS (SELECT 1 FROM pesanan px WHERE px.id_laporan_live = l.id_laporan)
     ) AND (${[
       'EXISTS (SELECT 1 FROM pesanan p WHERE p.id_laporan_live = l.id_laporan)',
       `EXISTS (
          SELECT 1 FROM konfigurasi_bonus kb
          WHERE kb.status = 'aktif'
            AND j.tanggal >= kb.berlaku_mulai
            AND (kb.berlaku_sampai IS NULL OR j.tanggal <= kb.berlaku_sampai)
            AND COALESCE(l.total_penjualan, 0) + COALESCE((
              SELECT SUM(pm.total_harga) FROM pesanan pm
              WHERE pm.id_laporan_live = l.id_laporan AND pm.status = 'selesai'
            ), 0) >= kb.min_penjualan
        )`,
     ].join(' OR ')})${hostFilter}`,
    params
  );
  for (const report of reports) await hitungDanSimpanBonus(report.id_laporan);
}

/**
 * Ambil daftar bonus dengan filter
 * @param {Object} options
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarBonus(options = {}) {
  const {
    page = 1,
    limit = 20,
    id_host,
    periode,
  } = options;

  await refreshBonusDariPesananTertaut(id_host);

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  if (id_host) {
    conditions.push('b.id_host = ?');
    params.push(id_host);
  }

  if (periode) {
    conditions.push('b.periode = ?');
    params.push(periode);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM bonus_host b ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data
  const data = await query(
    `SELECT b.id_bonus, b.id_host, u.nama as nama_host, b.id_laporan, b.id_konfigurasi,
            kb.nama_konfigurasi, b.jumlah_bonus, b.periode, b.status, b.created_at,
            l.total_penjualan AS penjualan_live,
            COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS penjualan_marketplace,
            l.total_penjualan + COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS dasar_penjualan
     FROM bonus_host b
     JOIN users u ON b.id_host = u.id_user
     LEFT JOIN laporan_live l ON l.id_laporan = b.id_laporan
     LEFT JOIN konfigurasi_bonus kb ON b.id_konfigurasi = kb.id_konfigurasi
     ${whereClause}
     ORDER BY b.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    data,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Ambil bonus untuk satu host
 * @param {number} idHost
 * @param {Object} options
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getBonusHost(idHost, options = {}) {
  const { page = 1, limit = 20, periode } = options;
  await refreshBonusDariPesananTertaut(idHost);
  const offset = (page - 1) * limit;

  const conditions = ['b.id_host = ?'];
  const params = [idHost];

  if (periode) {
    conditions.push('b.periode = ?');
    params.push(periode);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM bonus_host b ${whereClause}`,
    params
  );
  const total = countResult.total;

  const data = await query(
    `SELECT b.id_bonus, b.id_laporan, b.id_konfigurasi, kb.nama_konfigurasi,
            b.jumlah_bonus, b.periode, b.status, b.created_at,
            l.total_penjualan AS penjualan_live,
            COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS penjualan_marketplace,
            l.total_penjualan + COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS dasar_penjualan
     FROM bonus_host b
     LEFT JOIN laporan_live l ON l.id_laporan = b.id_laporan
     LEFT JOIN konfigurasi_bonus kb ON b.id_konfigurasi = kb.id_konfigurasi
     ${whereClause}
     ORDER BY b.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    data,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Ambil detail bonus
 * @param {number} idBonus
 * @returns {Promise<Object|null>}
 */
export async function getDetailBonus(idBonus) {
  const bonus = await queryOne(
    `SELECT b.id_bonus, b.id_host, u.nama as nama_host, b.id_laporan, b.id_konfigurasi,
            kb.nama_konfigurasi, kb.tipe_bonus, kb.nilai as nilai_bonus, kb.min_penjualan,
            b.jumlah_bonus, b.periode, b.status, b.created_at,
            l.total_penjualan AS penjualan_live,
            COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS penjualan_marketplace,
            l.total_penjualan + COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS total_penjualan
     FROM bonus_host b
     JOIN users u ON b.id_host = u.id_user
     LEFT JOIN laporan_live l ON l.id_laporan = b.id_laporan
     LEFT JOIN konfigurasi_bonus kb ON b.id_konfigurasi = kb.id_konfigurasi
     WHERE b.id_bonus = ?`,
    [idBonus]
  );

  if (!bonus) return null;

  // Ambil sesi pada periode yang sama yang memenuhi syarat min_penjualan
  const laporanSamaPeriode = await query(
    `SELECT l.id_laporan, l.id_jadwal,
            l.total_penjualan AS penjualan_live,
            COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS penjualan_marketplace,
            l.total_penjualan + COALESCE((SELECT SUM(p.total_harga) FROM pesanan p WHERE p.id_laporan_live = l.id_laporan AND p.status = 'selesai'), 0) AS total_penjualan,
            l.produk_terjual, l.created_at
     FROM laporan_live l
     JOIN bonus_host bh ON l.id_laporan = bh.id_laporan
     WHERE bh.id_host = ? AND bh.periode = ?
     ORDER BY l.created_at DESC`,
    [bonus.id_host, bonus.periode]
  );

  return {
    ...bonus,
    sesi_periode: laporanSamaPeriode,
  };
}

/**
 * Ambil ringkasan bonus
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getRingkasanBonus(options = {}) {
  const { id_host, periode } = options;
  await refreshBonusDariPesananTertaut(id_host);

  let whereClause = '1=1';
  const params = [];

  if (id_host) {
    whereClause += ' AND b.id_host = ?';
    params.push(id_host);
  }

  if (periode) {
    whereClause += ' AND b.periode = ?';
    params.push(periode);
  }

  // Total per host
  const perHost = await query(
    `SELECT b.id_host, u.nama as nama_host,
            SUM(b.jumlah_bonus) as total_bonus,
            COUNT(*) as jumlah_laporan
     FROM bonus_host b
     JOIN users u ON b.id_host = u.id_user
     WHERE ${whereClause}
     GROUP BY b.id_host, u.nama
     ORDER BY total_bonus DESC`,
    params
  );

  // Total per periode
  const perPeriode = await query(
    `SELECT b.periode,
            SUM(b.jumlah_bonus) as total_bonus,
            COUNT(*) as jumlah_laporan
     FROM bonus_host b
     WHERE ${whereClause}
     GROUP BY b.periode
     ORDER BY b.periode DESC`,
    params
  );

  // Grand total
  const [grandTotal] = await query(
    `SELECT SUM(jumlah_bonus) as total, COUNT(*) as jumlah
     FROM bonus_host b
     WHERE ${whereClause}`,
    params
  );

  return {
    grand_total: grandTotal.total || 0,
    jumlah_bonus: grandTotal.jumlah || 0,
    per_host: perHost,
    per_periode: perPeriode,
  };
}

export default {
  PERIODE_FORMAT,
  getPeriode,
  filterKonfigurasiBerlaku,
  filterKonfigurasiMinPenjualan,
  pilihKonfigurasi,
  hitungJumlahBonus,
  prosesBonus,
  hitungDanSimpanBonus,
  getDaftarBonus,
  getBonusHost,
  getDetailBonus,
  getRingkasanBonus,
};
