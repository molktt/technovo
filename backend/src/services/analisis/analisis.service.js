// Analisis Service - Orkestrasi analisis RFM dan Apriori
import { query, queryOne, withTransaction } from '../config/db.js';
import { bersihkanTransaksi } from './preprocessing.js';
import { hitungRFM, ringkasSegmen } from './rfm.js';
import { apriori } from './apriori.js';
import { generateRekomendasi } from './rekomendasi.js';
import { HttpError } from '../utils/httpError.js';
import env from '../config/env.js';

// Konstanta dari environment
const OUTLIER_IQR_K = parseFloat(process.env.OUTLIER_IQR_K) || 3;
const MIN_COUNT_RULE = parseInt(process.env.MIN_COUNT_RULE) || 2;
const MIN_TRX_PER_SEGMEN = parseInt(process.env.MIN_TRX_PER_SEGMEN) || 30;
const RFM_VALID_HOURS = parseInt(process.env.RFM_VALID_HOURS) || 24;
const MIN_SUPPORT_DEFAULT = parseFloat(process.env.MIN_SUPPORT) || 0.02;
const MIN_CONFIDENCE_DEFAULT = parseFloat(process.env.MIN_CONFIDENCE) || 0.5;

/**
 * Ambil transaksi dari database
 * @param {string} periodeMulai
 * @param {string} periodeAkhir
 * @returns {Promise<Object[]>}
 */
async function ambilTransaksi(periodeMulai, periodeAkhir) {
  const transaksi = await query(`
    SELECT
      p.id_pesanan,
      p.id_pelanggan,
      DATE(p.tanggal_pesanan) as tanggal,
      p.total_harga,
      dp.id_produk
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan <= ?
    ORDER BY p.id_pesanan, dp.id_produk
  `, [periodeMulai, periodeAkhir]);

  // Group by pesanan
  const pesananMap = new Map();
  for (const row of transaksi) {
    if (!pesananMap.has(row.id_pesanan)) {
      pesananMap.set(row.id_pesanan, {
        id_pesanan: row.id_pesanan,
        id_pelanggan: row.id_pelanggan,
        tanggal: row.tanggal,
        total_harga: row.total_harga,
        items: [],
      });
    }
    pesananMap.get(row.id_pesanan).items.push(row.id_produk);
  }

  return Array.from(pesananMap.values());
}

/**
 * Cek apakah data RFM dapat dipakai ulang
 * @param {number} idRun
 * @param {string} periodeMulai
 * @param {string} periodeAkhir
 * @param {boolean} paksaHitung
 * @returns {Promise<{pakaiUlang: boolean, idRunLama: number|null}>}
 */
async function cekRfmDapatDipakaiUlang(idRun, periodeMulai, periodeAkhir, paksaHitung) {
  if (paksaHitung) {
    return { pakaiUlang: false, idRunLama: null };
  }

  // Cari run terakhir yang selesai dengan periode sama
  const runLama = await queryOne(`
    SELECT id_run, periode_mulai, periode_akhir, finished_at
    FROM analisis_run
    WHERE status = 'selesai'
      AND periode_mulai = ?
      AND periode_akhir = ?
    ORDER BY finished_at DESC
    LIMIT 1
  `, [periodeMulai, periodeAkhir]);

  if (!runLama) {
    return { pakaiUlang: false, idRunLama: null };
  }

  // Cek apakah finished_at masih dalam RFM_VALID_HOURS
  const finishedAt = new Date(runLama.finished_at);
  const now = new Date();
  const hoursDiff = (now - finishedAt) / (1000 * 60 * 60);

  if (hoursDiff > RFM_VALID_HOURS) {
    return { pakaiUlang: false, idRunLama: runLama.id_run };
  }

  // Cek apakah ada transaksi setelah finished_at
  const [countResult] = await query(`
    SELECT COUNT(*) as count
    FROM pesanan
    WHERE status != 'dibatalkan'
      AND tanggal_pesanan > ?
  `, [runLama.finished_at]);

  if (countResult.count > 0) {
    return { pakaiUlang: false, idRunLama: runLama.id_run };
  }

  return { pakaiUlang: true, idRunLama: runLama.id_run };
}

/**
 * Salin segmentasi dari run lama
 * @param {number} idRunBaru
 * @param {number} idRunLama
 */
async function salinSegmentasi(idRunBaru, idRunLama) {
  await query(`
    INSERT INTO segmentasi_rfm (id_run, id_pelanggan, recency, frequency, monetary, skor_r, skor_f, skor_m, segmen)
    SELECT ?, id_pelanggan, recency, frequency, monetary, skor_r, skor_f, skor_m, segmen
    FROM segmentasi_rfm
    WHERE id_run = ?
  `, [idRunBaru, idRunLama]);
}

/**
 * Jalankan analisis lengkap
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function jalankanAnalisis(options = {}) {
  const {
    periode_mulai,
    periode_akhir,
    min_support = MIN_SUPPORT_DEFAULT,
    min_confidence = MIN_CONFIDENCE_DEFAULT,
    paksa_hitung_rfm = false,
    filter_outlier = true,
  } = options;

  // Hitung periode_akhir default (180 hari lalu)
  const endDate = periode_akhir ? new Date(periode_akhir) : new Date();
  const startDate = periode_mulai
    ? new Date(periode_mulai)
    : new Date(endDate.getTime() - 180 * 24 * 60 * 60 * 1000);

  const startStr = startDate.toISOString().slice(0, 10);
  const endStr = endDate.toISOString().slice(0, 10);

  // Cek apakah ada run yang sedang proses (< 15 menit)
  const [prosesCount] = await query(`
    SELECT COUNT(*) as count
    FROM analisis_run
    WHERE status = 'proses'
      AND started_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)
  `);

  if (prosesCount.count > 0) {
    throw HttpError.conflict('Ada analisis yang sedang berjalan. Silakan tunggu beberapa menit.');
  }

  // Buat run baru
  const [runResult] = await query(`
    INSERT INTO analisis_run (id_user, periode_mulai, periode_akhir, min_support, min_confidence, status)
    VALUES (NULL, ?, ?, ?, ?, 'proses')
  `, [startStr, endStr, min_support, min_confidence]);
  const idRun = runResult.insertId;

  try {
    // 1. Ambil transaksi
    const transaksi = await ambilTransaksi(startStr, endStr);

    // 2. Preprocessing
    const { data: dataBersih, dihapus, batasOutlier } = bersihkanTransaksi(transaksi, {
      filterOutlier,
      k: OUTLIER_IQR_K,
    });

    // 3. Cek apakah pakai ulang RFM
    const { pakaiUlang, idRunLama } = await cekRfmDapatDipakaiUlang(
      idRun, startStr, endStr, paksa_hitung_rfm
    );

    let ringkasanSegmen = {};
    let segmenRules = {};
    let segmenStats = {};

    // 4. RFM
    if (pakaiUlang) {
      // Salin segmentasi dari run lama
      await salinSegmentasi(idRun, idRunLama);

      // Ambil ringkasan dari database
      const segmenData = await query(`
        SELECT segmen,
               COUNT(*) as jumlah_pelanggan,
               AVG(recency) as rata_recency,
               AVG(frequency) as rata_frequency,
               AVG(monetary) as rata_monetary
        FROM segmentasi_rfm
        WHERE id_run = ?
        GROUP BY segmen
      `, [idRun]);

      for (const s of segmenData) {
        ringkasanSegmen[s.segmen] = {
          jumlah_pelanggan: Number(s.jumlah_pelanggan),
          persentase: 0,
          rata_recency: Math.round(s.rata_recency),
          rata_frequency: Math.round(s.rata_frequency * 100) / 100,
          rata_monetary: Math.round(s.rata_monetary),
        };
      }
    } else {
      // Hitung RFM baru
      const rfmResult = hitungRFM(dataBersih, endDate);
      ringkasanSegmen = ringkasSegmen(rfmResult.pelanggan);

      // Simpan segmentasi ke database
      for (const p of rfmResult.pelanggan) {
        await query(`
          INSERT INTO segmentasi_rfm (id_run, id_pelanggan, recency, frequency, monetary, skor_r, skor_f, skor_m, segmen)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [idRun, p.id_pelanggan, p.recency, p.frequency, p.monetary, p.skor_r, p.skor_f, p.skor_m, p.segmen]);
      }
    }

    // 5. Apriori untuk baseline
    const transaksiItems = dataBersih.map(t => ({
      id_pesanan: t.id_pesanan,
      items: t.items,
    }));

    const aprioriOptions = {
      minSupport: min_support,
      minConfidence: min_confidence,
      minCount: MIN_COUNT_RULE,
      maxLen: 3,
      maxConsequent: 1,
    };

    const baselineResult = apriori(transaksiItems, aprioriOptions);
    let semuaRules = [...baselineResult.rules];

    // Simpan rules baseline
    const maxRulesPerSegmen = 200;
    const savedRules = new Set();

    for (let i = 0; i < Math.min(baselineResult.rules.length, maxRulesPerSegmen); i++) {
      const rule = baselineResult.rules[i];
      await query(`
        INSERT INTO aturan_asosiasi (id_run, segmen, antecedent, consequent, support, confidence, lift, jumlah_transaksi)
        VALUES (?, 'Semua', ?, ?, ?, ?, ?, ?)
      `, [idRun, JSON.stringify(rule.antecedent), JSON.stringify(rule.consequent),
          rule.support, rule.confidence, rule.lift, rule.count]);
      savedRules.add(i);
    }

    // 6. Apriori per segmen
    const PRIORITAS_SEGMEN = [
      'Champions', 'Loyal Customers', 'Potential Loyalist', 'New Customers',
      'Need Attention', 'At Risk', 'Lost Customers'
    ];

    // Group transaksi per segmen
    const transaksiPerSegmen = new Map();
    for (const p of dataBersih) {
      // Ambil segmen untuk pelanggan ini
      // Ini perlu dari segmentasi yang sudah disimpan
    }

    // Untuk setiap segmen dengan minimal transaksi
    for (const namaSegmen of PRIORITAS_SEGMEN) {
      // Ambil transaksi untuk segmen ini
      const pelangganSegmen = await query(`
        SELECT DISTINCT p.id_pelanggan
        FROM segmentasi_rfm s
        JOIN pesanan p ON s.id_pelanggan = p.id_pelanggan
        WHERE s.id_run = ? AND s.segmen = ?
          AND p.status != 'dibatalkan'
      `, [idRun, namaSegmen]);

      const idPelangganSet = new Set(pelangganSegmen.map(p => p.id_pelanggan));

      const trxSegmen = dataBersih.filter(t => idPelangganSet.has(t.id_pelanggan));

      if (trxSegmen.length < MIN_TRX_PER_SEGMEN) {
        segmenStats[namaSegmen] = {
          dilewati: true,
          alasan: `Transaksi kurang dari ${MIN_TRX_PER_SEGMEN} (${trxSegmen.length})`,
          jumlah_transaksi: trxSegmen.length,
        };
        continue;
      }

      const trxItems = trxSegmen.map(t => ({ id_pesanan: t.id_pesanan, items: t.items }));
      const segResult = apriori(trxItems, aprioriOptions);

      segmenRules[namaSegmen] = segResult.rules;
      segmenStats[namaSegmen] = {
        dilewati: false,
        jumlah_transaksi: trxSegmen.length,
        jumlah_rules: segResult.rules.length,
      };

      // Simpan rules
      for (let i = 0; i < Math.min(segResult.rules.length, maxRulesPerSegmen); i++) {
        const rule = segResult.rules[i];
        await query(`
          INSERT INTO aturan_asosiasi (id_run, segmen, antecedent, consequent, support, confidence, lift, jumlah_transaksi)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [idRun, namaSegmen, JSON.stringify(rule.antecedent), JSON.stringify(rule.consequent),
            rule.support, rule.confidence, rule.lift, rule.count]);
      }

      semuaRules = semuaRules.concat(segResult.rules);
    }

    // 7. Generate rekomendasi
    const produkNames = new Map();
    // Ambil nama produk untuk display
    const produkList = await query('SELECT id_produk, nama_produk FROM produk');
    for (const p of produkList) {
      produkNames.set(String(p.id_produk), p.nama_produk);
    }

    // Ambil performa live untuk rekomendasi waktu platform
    const performaLive = await query(`
      SELECT DAYNAME(j.tanggal) as hari, HOUR(j.jam_mulai) as jam_mulai,
             p.nama_platform, COUNT(*) as jumlah_sesi,
             AVG(l.total_penjualan) as rata_penjualan
      FROM laporan_live l
      JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
      JOIN platform p ON j.id_platform = p.id_platform
      WHERE j.tanggal >= ? AND j.tanggal <= ?
      GROUP BY DAYNAME(j.tanggal), HOUR(j.jam_mulai), p.nama_platform
    `, [startStr, endStr]);

    // Ambil produk dengan stok rendah
    const stokRendah = await query(`
      SELECT id_produk, nama_produk, stok, stok_minimum
      FROM produk
      WHERE status = 'aktif' AND stok <= stok_minimum
    `);

    const rekomendasi = generateRekomendasi(
      { rules: semuaRules, segmenRules },
      {
        produkNames,
        ringkasanSegmen,
        performaLive,
        stokRendah,
        minCount: MIN_COUNT_RULE,
      }
    );

    // Simpan rekomendasi
    for (const r of rekomendasi) {
      await query(`
        INSERT INTO rekomendasi (id_run, id_aturan, jenis, judul, deskripsi_aksi, segmen_target, prioritas, dasar_data)
        VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
      `, [idRun, r.jenis, r.judul, r.deskripsi_aksi, r.segmen_target || null, r.prioritas, r.dasar_data]);
    }

    // 8. Update status run
    await query(`
      UPDATE analisis_run SET status = 'selesai', finished_at = NOW()
      WHERE id_run = ?
    `, [idRun]);

    return {
      id_run: idRun,
      parameter: {
        periode_mulai: startStr,
        periode_akhir: endStr,
        min_support,
        min_confidence,
        filter_outlier,
      },
      rfm_dipakai_ulang: pakaiUlang,
      id_run_rfm_lama: idRunLama,
      preprocessing: {
        total_input: transaksi.length,
        total_output: dataBersih.length,
        dihapus,
        batas_outlier: batasOutlier,
      },
      ringkasan_segmen: ringkasanSegmen,
      segmen_stats: segmenStats,
      statistik: {
        total_rules: semuaRules.length,
        total_rekomendasi: rekomendasi.length,
        rules_baseline: baselineResult.rules.length,
      },
    };

  } catch (error) {
    // Update status run ke gagal
    await query(`
      UPDATE analisis_run SET status = 'gagal' WHERE id_run = ?
    `, [idRun]);
    throw error;
  }
}

/**
 * Ambil daftar run
 * @param {Object} options
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarRun(options = {}) {
  const { page = 1, limit = 20 } = options;
  const offset = (page - 1) * limit;

  const [countResult] = await query('SELECT COUNT(*) as total FROM analisis_run');
  const total = countResult.total;

  const data = await query(`
    SELECT ar.id_run, ar.periode_mulai, ar.periode_akhir, ar.min_support,
           ar.min_confidence, ar.status, ar.started_at, ar.finished_at,
           u.nama as nama_user
    FROM analisis_run ar
    LEFT JOIN users u ON ar.id_user = u.id_user
    ORDER BY ar.started_at DESC
    LIMIT ? OFFSET ?
  `, [limit, offset]);

  return {
    data,
    meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

/**
 * Ambil detail run
 * @param {number} idRun
 * @returns {Promise<Object>}
 */
export async function getDetailRun(idRun) {
  const run = await queryOne(`
    SELECT ar.*, u.nama as nama_user
    FROM analisis_run ar
    LEFT JOIN users u ON ar.id_user = u.id_user
    WHERE ar.id_run = ?
  `, [idRun]);

  if (!run) return null;

  // Ringkasan segmen
  const segmen = await query(`
    SELECT segmen, COUNT(*) as jumlah_pelanggan,
           AVG(recency) as rata_recency, AVG(frequency) as rata_frequency,
           AVG(monetary) as rata_monetary
    FROM segmentasi_rfm
    WHERE id_run = ?
    GROUP BY segmen
  `, [idRun]);

  // Count aturan
  const [ruleCount] = await query('SELECT COUNT(*) as count FROM aturan_asosiasi WHERE id_run = ?', [idRun]);

  // Count rekomendasi
  const [rekomCount] = await query('SELECT COUNT(*) as count FROM rekomendasi WHERE id_run = ?', [idRun]);

  return {
    ...run,
    ringkasan_segmen: segmen,
    jumlah_aturan: ruleCount.count,
    jumlah_rekomendasi: rekomCount.count,
  };
}

/**
 * Ambil RFM data
 * @param {Object} options
 * @returns {Promise<Object>}
 */
export async function getRFM(options = {}) {
  const { id_run, segmen } = options;

  // Cari run default (terakhir selesai) jika tidak specified
  let runId = id_run;
  if (!runId) {
    const latestRun = await queryOne(`
      SELECT id_run FROM analisis_run WHERE status = 'selesai' ORDER BY finished_at DESC LIMIT 1
    `);
    if (latestRun) runId = latestRun.id_run;
  }

  if (!runId) {
    return { data: [], ringkasan: {} };
  }

  const conditions = ['id_run = ?'];
  const params = [runId];

  if (segmen) {
    conditions.push('segmen = ?');
    params.push(segmen);
  }

  const data = await query(`
    SELECT s.*, p.nama as nama_pelanggan
    FROM segmentasi_rfm s
    JOIN pelanggan p ON s.id_pelanggan = p.id_pelanggan
    WHERE ${conditions.join(' AND ')}
    ORDER BY s.skor_r DESC, s.skor_f DESC, s.skor_m DESC
  `, params);

  // Ringkasan
  const ringkasan = await query(`
    SELECT segmen, COUNT(*) as jumlah,
           AVG(recency) as rata_recency,
           AVG(frequency) as rata_frequency,
           AVG(monetary) as rata_monetary
    FROM segmentasi_rfm WHERE id_run = ?
    GROUP BY segmen
  `, [runId]);

  const ringkasanMap = {};
  for (const r of ringkasan) {
    ringkasanMap[r.segmen] = {
      jumlah: Number(r.jumlah),
      rata_recency: Math.round(r.rata_recency),
      rata_frequency: Math.round(r.rata_frequency * 100) / 100,
      rata_monetary: Math.round(r.rata_monetary),
    };
  }

  return { data, ringkasan: ringkasanMap };
}

/**
 * Ambil aturan asosiasi
 * @param {Object} options
 * @returns {Promise<Object[]>}
 */
export async function getAturan(options = {}) {
  const { id_run, segmen, min_lift } = options;

  const conditions = ['1=1'];
  const params = [];

  if (id_run) {
    conditions.push('a.id_run = ?');
    params.push(id_run);
  }

  if (segmen) {
    conditions.push('a.segmen = ?');
    params.push(segmen);
  }

  if (min_lift) {
    conditions.push('a.lift >= ?');
    params.push(parseFloat(min_lift));
  }

  const rules = await query(`
    SELECT a.*, ar.id_run
    FROM aturan_asosiasi a
    JOIN analisis_run ar ON a.id_run = ar.id_run
    WHERE ${conditions.join(' AND ')}
    ORDER BY a.lift DESC, a.confidence DESC
    LIMIT 500
  `, params);

  // Parse JSON dan tambah nama produk
  const produkMap = new Map();
  const produkList = await query('SELECT id_produk, nama_produk FROM produk');
  for (const p of produkList) {
    produkMap.set(p.id_produk, p.nama_produk);
  }

  return rules.map(r => {
    const antecedent = JSON.parse(r.antecedent || '[]');
    const consequent = JSON.parse(r.consequent || '[]');

    return {
      ...r,
      antecedent,
      consequent,
      antecedent_names: antecedent.map(id => produkMap.get(id) || `Produk ${id}`),
      consequent_names: consequent.map(id => produkMap.get(id) || `Produk ${id}`),
    };
  });
}

/**
 * Ambil rekomendasi
 * @param {Object} options
 * @returns {Promise<Object[]>}
 */
export async function getRekomendasi(options = {}) {
  const { id_run, jenis, prioritas, segmen } = options;

  const conditions = ['1=1'];
  const params = [];

  if (id_run) {
    conditions.push('r.id_run = ?');
    params.push(id_run);
  }

  if (jenis) {
    conditions.push('r.jenis = ?');
    params.push(jenis);
  }

  if (prioritas) {
    conditions.push('r.prioritas = ?');
    params.push(prioritas);
  }

  if (segmen) {
    conditions.push('r.segmen_target = ?');
    params.push(segmen);
  }

  const prioritasOrder = { tinggi: 0, sedang: 1, rendah: 2 };

  const data = await query(`
    SELECT r.*, ar.id_run
    FROM rekomendasi r
    JOIN analisis_run ar ON r.id_run = ar.id_run
    WHERE ${conditions.join(' AND ')}
    ORDER BY FIELD(r.prioritas, 'tinggi', 'sedang', 'rendah'), r.id_rekomendasi
  `, params);

  return data;
}

export default {
  jalankanAnalisis,
  getDaftarRun,
  getDetailRun,
  getRFM,
  getAturan,
  getRekomendasi,
};
