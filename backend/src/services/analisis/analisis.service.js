// Analisis Service - Orkestrasi analisis RFM dan Apriori
import { query, queryOne, execute, withTransaction, queryOn, executeOn } from '../../config/db.js';
import env from '../../config/env.js';
import { bersihkanTransaksi } from './preprocessing.js';
import {
  hitungRFM,
  ringkasSegmen,
  ringkasSegmenDariBaris,
  formatTanggal,
  parseTanggal,
  DAFTAR_SEGMEN,
} from './rfm.js';
import {
  apriori,
  filterRulesBySegment,
  buildTidLists,
  flattenFrequentItemsets,
  MIN_SUPPORT_BAWAAN,
  MIN_CONFIDENCE_BAWAAN,
} from './apriori.js';
import { generateRekomendasi } from './rekomendasi.js';
import {
  ambilDataRepeatLaptop,
  ambilDataLaptopTerlaris,
  ambilDataStokAksesoris,
  ambilDataTrenKategori,
  ambilDataSlotLive,
} from './dataRekomendasi.js';
import { merekDariNama, bulanLengkapTerakhir, susunTrenKategori } from './rekomendasiBisnis.js';
import { HttpError } from '../../utils/httpError.js';
import {
  DAFTAR_LEVEL,
  daftarJenis,
  keLevelJenis,
  petaJenisProduk,
} from './jenisProduk.js';

// Konstanta dari environment
const OUTLIER_IQR_K = parseInt(env.OUTLIER_IQR_K, 10) || 3;
const MIN_COUNT_RULE = parseInt(env.MIN_COUNT_RULE, 10) || 2;
const MIN_TRX_PER_SEGMEN = parseInt(env.MIN_TRX_PER_SEGMEN, 10) || 30;
const RFM_VALID_HOURS = parseInt(env.RFM_VALID_HOURS, 10) || 24;
const MIN_SUPPORT_DEFAULT = parseFloat(env.MIN_SUPPORT) || MIN_SUPPORT_BAWAAN;
const MIN_CONFIDENCE_DEFAULT = parseFloat(env.MIN_CONFIDENCE) || MIN_CONFIDENCE_BAWAAN;
// Level analisis bawaan: per jenis produk (bukan per SKU)
const LEVEL_BAWAAN = 'jenis';

// Batas angka untuk rekomendasi berbasis aturan.
// Semua batas bisa diubah lewat environment tanpa menyentuh kode.
const BATAS_REKOMENDASI = {
  laptopRepeatMin: env.REK_LAPTOP_REPEAT_MIN,
  laptopRankTop: env.REK_LAPTOP_RANK_TOP,
  stokHariMaks: env.REK_STOK_HARI_MAKS,
  stokWindowHari: env.REK_STOK_WINDOW_HARI,
  trenTurunMin: env.REK_TREN_TURUN_MIN,
  slotMinSesi: env.REK_SLOT_MIN_SESI,
  slotTop: env.REK_SLOT_TOP,
};

/**
 * Ambil transaksi dari database
 * Batas periode dibuat setengah terbuka (< hari akhir + 1 hari) agar transaksi
 * pada tanggal terakhir periode ikut terhitung
 * @param {string} periodeMulai
 * @param {string} periodeAkhir
 * @returns {Promise<Object[]>}
 */
async function ambilTransaksi(periodeMulai, periodeAkhir) {
  const akhirExclusive = formatTanggal(new Date(parseTanggal(periodeAkhir).getTime() + 24 * 60 * 60 * 1000));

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
      AND p.tanggal_pesanan < ?
    ORDER BY p.id_pesanan, dp.id_produk
  `, [periodeMulai, akhirExclusive]);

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
 * Peta id produk ke jenis produk.
 * Dipakai untuk level analisis "jenis".
 * @returns {Promise<Map<number, string>>}
 */
let cachePetaJenis = null;
async function ambilPetaJenis() {
  if (cachePetaJenis) return cachePetaJenis;
  const daftar = await query('SELECT id_produk, kode_sku, nama_produk FROM produk');
  cachePetaJenis = petaJenisProduk(daftar);
  return cachePetaJenis;
}

/**
 * Ubah transaksi ke level item yang diminta.
 * Level "produk" memakai id produk, level "jenis" memakai nama jenis produk.
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, id_pelanggan, items}
 * @param {string} level - 'produk' atau 'jenis'
 * @param {Map<number, string>} petaJenis
 * @returns {Object[]}
 */
function keLevel(transaksi, level, petaJenis) {
  if (level !== 'jenis') {
    return transaksi.map(t => ({
      id_pesanan: t.id_pesanan,
      id_pelanggan: t.id_pelanggan,
      items: t.items,
    }));
  }
  return keLevelJenis(transaksi, petaJenis);
}

/**
 * Level analisis dari isi item aturan.
 * Item berupa angka berarti level produk, item berupa teks berarti level jenis.
 * @param {Array} items
 * @returns {string}
 */
export function levelDariItems(items) {
  return (items || []).some(x => typeof x === 'string') ? 'jenis' : 'produk';
}

/**
 * Level analisis sebuah run, disimpulkan dari isi item aturan yang tersimpan.
 * Item berupa angka berarti level produk, teks berarti level jenis.
 *
 * Kolom level belum tersedia pada tabel analisis_run, sehingga level dibaca
 * dari aturan hasil run. Run tanpa aturan sama sekali dianggap level jenis.
 * @param {number} idRun
 * @returns {Promise<string>}
 */
async function levelDariRun(idRun) {
  const [row] = await query(
    'SELECT antecedent FROM aturan_asosiasi WHERE id_run = ? LIMIT 1',
    [idRun],
  );
  if (!row) return 'jenis';
  return levelDariItems(JSON.parse(row.antecedent || '[]'));
}

/**
 * Cek apakah data RFM dapat dipakai ulang
 * @param {string} periodeMulai
 * @param {string} periodeAkhir
 * @param {boolean} paksaHitung
 * @returns {Promise<{pakaiUlang: boolean, idRunLama: number|null}>}
 */
async function cekRfmDapatDipakaiUlang(periodeMulai, periodeAkhir, paksaHitung) {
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
 * Aturan asosiasi yang menyebut tiap jenis produk.
 *
 * Dipakai untuk saran bundling pada rekomendasi stok aksesoris. Item aturan
 * diubah ke nama jenis produk, sehingga bundle tetap sama baik run-nya
 * level jenis maupun level produk.
 * @param {Object[]} rules - Aturan asosiasi
 * @param {string} level - Level analisis run
 * @param {Map<number, string>} petaJenis - Peta id produk ke jenis produk
 * @returns {Map<string, string>} Peta jenis produk ke uraian aturan
 */
function bundlePerJenisProduk(rules, level, petaJenis) {
  const peta = new Map();
  const namaItem = (item) => {
    if (level === 'jenis') return String(item);
    return petaJenis.get(Number(item)) || null;
  };

  for (const rule of rules || []) {
    const antecedent = (rule.antecedent || []).map(namaItem).filter(Boolean);
    const consequent = (rule.consequent || []).map(namaItem).filter(Boolean);
    if (!antecedent.length || !consequent.length) continue;

    const uraian = `${antecedent.join(' + ')} → ${consequent.join(' + ')} `
      + `(lift ${Number(rule.lift).toFixed(2)}, confidence ${(Number(rule.confidence) * 100).toFixed(1)}%)`;

    for (const item of [...antecedent, ...consequent]) {
      if (!peta.has(item)) peta.set(item, uraian);
    }
  }

  return peta;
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
    min_count = MIN_COUNT_RULE,
    paksa_hitung_rfm = false,
    filter_outlier = true,
    level = LEVEL_BAWAAN,
    id_user = null,
  } = options;

  // Periode default: 180 hari terakhir sampai hari ini
  const endDate = periode_akhir ? parseTanggal(periode_akhir) : parseTanggal(new Date());
  const startDate = periode_mulai
    ? parseTanggal(periode_mulai)
    : new Date(endDate.getTime() - 180 * 24 * 60 * 60 * 1000);

  const startStr = formatTanggal(startDate);
  const endStr = formatTanggal(endDate);

  if (startStr > endStr) {
    throw HttpError.badRequest('Periode mulai harus lebih awal dari periode akhir');
  }

  // Validasi parameter analisis yang dikirim pemanggil
  if (!(min_support >= 0 && min_support <= 1)) {
    throw HttpError.badRequest('Minimal dukungan harus antara 0 dan 1');
  }
  if (!(min_confidence >= 0 && min_confidence <= 1)) {
    throw HttpError.badRequest('Minimal keyakinan harus antara 0 dan 1');
  }
  if (!(Number(min_count) >= 1)) {
    throw HttpError.badRequest('Minimal jumlah transaksi harus minimal 1');
  }
  if (!DAFTAR_LEVEL.includes(level)) {
    throw HttpError.badRequest('Level analisis harus produk atau jenis');
  }

  // Tandai run yang ditinggalkan sebagai gagal.
  // Run dengan status 'proses' yang sudah lama biasanya berasal dari server
  // yang mati di tengah analisis, sehingga tidak pernah masuk blok catch.
  await query(`
    UPDATE analisis_run SET status = 'gagal'
    WHERE status = 'proses'
      AND started_at < DATE_SUB(NOW(), INTERVAL 15 MINUTE)
  `);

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
  const runResult = await execute(`
    INSERT INTO analisis_run (id_user, periode_mulai, periode_akhir, min_support, min_confidence, status)
    VALUES (?, ?, ?, ?, ?, 'proses')
  `, [id_user, startStr, endStr, min_support, min_confidence]);
  const idRun = runResult.insertId;

  try {
    // 1. Ambil transaksi
    const transaksi = await ambilTransaksi(startStr, endStr);

    // 2. Preprocessing
    const { data: dataBersih, dihapus, batasOutlier } = bersihkanTransaksi(transaksi, {
      filterOutlier: filter_outlier,
      k: OUTLIER_IQR_K,
    });

    // 3. Cek apakah pakai ulang RFM
    const { pakaiUlang, idRunLama } = await cekRfmDapatDipakaiUlang(
      startStr, endStr, paksa_hitung_rfm
    );

    let ringkasanSegmen = {};
    let segmenRules = {};
    let segmenStats = {};

    // 4. RFM - hasil segmentasi disimpan di memori dulu agar penulisan
    //    seluruh tabel hasil analisis berjalan dalam satu transaksi
    let segmentasiRows = [];
    if (pakaiUlang) {
      // Ambil segmentasi dari run lama untuk disalin ke run ini
      const segmenData = await query(`
        SELECT id_pelanggan, recency, frequency, monetary,
               skor_r, skor_f, skor_m, segmen
        FROM segmentasi_rfm
        WHERE id_run = ?
      `, [idRunLama]);

      segmentasiRows = segmenData.map(s => ({
        id_pelanggan: s.id_pelanggan,
        recency: s.recency,
        frequency: s.frequency,
        monetary: Number(s.monetary),
        skor_r: s.skor_r,
        skor_f: s.skor_f,
        skor_m: s.skor_m,
        segmen: s.segmen,
      }));
    } else {
      // Hitung RFM baru
      const rfmResult = hitungRFM(dataBersih, endStr);

      segmentasiRows = rfmResult.pelanggan.map(p => ({
        id_pelanggan: p.id_pelanggan,
        recency: p.recency,
        frequency: p.frequency,
        monetary: p.monetary,
        skor_r: p.skor_r,
        skor_f: p.skor_f,
        skor_m: p.skor_m,
        segmen: p.segmen,
      }));
    }

    ringkasanSegmen = ringkasSegmen(segmentasiRows);

    // Peta pelanggan ke segmen untuk pengelompokan transaksi per segmen
    const segmenPelanggan = new Map(
      segmentasiRows.map(r => [r.id_pelanggan, r.segmen])
    );

    // 5. Apriori untuk baseline
    // Transaksi diubah ke level item yang diminta: produk atau jenis produk
    const petaJenis = level === 'jenis' ? await ambilPetaJenis() : null;
    const transaksiLevel = keLevel(dataBersih, level, petaJenis);
    const transaksiItems = transaksiLevel.map(t => ({
      id_pesanan: t.id_pesanan,
      items: t.items,
    }));

    const aprioriOptions = {
      minSupport: min_support,
      minConfidence: min_confidence,
      minCount: Number(min_count),
      maxLen: 3,
      maxConsequent: 1,
    };

    const baselineResult = apriori(transaksiItems, aprioriOptions);
    let semuaRules = [...baselineResult.rules];

    // Aturan dikumpulkan di memori lalu ditulis sekaligus dalam transaksi
    const maxRulesPerSegmen = 200;
    const aturanRows = [];

    for (let i = 0; i < Math.min(baselineResult.rules.length, maxRulesPerSegmen); i++) {
      const rule = baselineResult.rules[i];
      aturanRows.push({
        segmen: 'Semua',
        antecedent: JSON.stringify(rule.antecedent),
        consequent: JSON.stringify(rule.consequent),
        support: rule.support,
        confidence: rule.confidence,
        lift: rule.lift,
        jumlah_transaksi: rule.count,
      });
    }

    // 6. Apriori per segmen
    // Transaksi tiap pelanggan dikelompokkan berdasarkan segmen RFM-nya
    const transaksiPerSegmen = new Map();
    for (const namaSegmen of DAFTAR_SEGMEN) {
      transaksiPerSegmen.set(namaSegmen, []);
    }
    for (const t of transaksiLevel) {
      const namaSegmen = segmenPelanggan.get(t.id_pelanggan);
      if (namaSegmen && transaksiPerSegmen.has(namaSegmen)) {
        transaksiPerSegmen.get(namaSegmen).push(t);
      }
    }

    // Untuk setiap segmen dengan minimal transaksi
    for (const namaSegmen of DAFTAR_SEGMEN) {
      const trxSegmen = transaksiPerSegmen.get(namaSegmen);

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

      // Metrik aturan dihitung ulang dari transaksi segmen ini:
      // jumlah transaksi A∪B, support, confidence, dan lift
      const rulesSegmen = filterRulesBySegment(segResult.rules, buildTidLists(trxItems), {
        minSupport: min_support,
        minConfidence: min_confidence,
        minCount: Number(min_count),
      });

      segmenRules[namaSegmen] = rulesSegmen;
      segmenStats[namaSegmen] = {
        dilewati: false,
        jumlah_transaksi: trxSegmen.length,
        jumlah_rules: rulesSegmen.length,
      };

      // Simpan rules
      for (let i = 0; i < Math.min(rulesSegmen.length, maxRulesPerSegmen); i++) {
        const rule = rulesSegmen[i];
        aturanRows.push({
          segmen: namaSegmen,
          antecedent: JSON.stringify(rule.antecedent),
          consequent: JSON.stringify(rule.consequent),
          support: rule.support,
          confidence: rule.confidence,
          lift: rule.lift,
          jumlah_transaksi: rule.count,
        });
      }

      semuaRules = semuaRules.concat(rulesSegmen);
    }

    // 7. Generate rekomendasi
    const produkNames = new Map();
    if (level === 'jenis') {
      // Pada level jenis, item aturan adalah nama jenis produk
      for (const jenis of daftarJenis()) produkNames.set(jenis, jenis);
    } else {
      // Ambil nama produk untuk display
      const produkList = await query('SELECT id_produk, nama_produk FROM produk');
      for (const p of produkList) {
        produkNames.set(String(p.id_produk), p.nama_produk);
      }
    }

    // Master produk untuk rekomendasi berbasis aturan:
    // nama produk (termasuk merek), kategori, stok, dan pemetaan ke jenis.
    const masterProduk = await query(`
      SELECT pr.id_produk, pr.nama_produk, pr.stok, pr.stok_minimum,
             k.nama_kategori
      FROM produk pr
      LEFT JOIN kategori_produk k ON k.id_kategori = pr.id_kategori
    `);
    // Peta jenis produk dari master produk. Dipakai oleh seluruh
    // rekomendasi berbasis aturan dan tidak bergantung pada level analisis.
    const petaJenisMaster = await ambilPetaJenis();
    const produkMap = new Map();
    for (const p of masterProduk) {
      produkMap.set(Number(p.id_produk), {
        id_produk: Number(p.id_produk),
        nama_produk: p.nama_produk,
        merek: merekDariNama(p.nama_produk),
        nama_kategori: p.nama_kategori || '-',
        stok: Number(p.stok || 0),
        stok_minimum: Number(p.stok_minimum || 0),
      });
    }

    // Id produk laptop (jenis "Laptop"), dipakai seluruh rekomendasi berbasis aturan
    const idProdukLaptop = Array.from(produkMap.keys())
      .filter(id => petaJenisMaster.get(id) === 'Laptop');

    // Ambil produk dengan stok rendah
    // Rekomendasi stok memakai id produk, jadi hanya tersedia pada level produk
    const stokRendah = level === 'jenis' ? [] : await query(`
      SELECT id_produk, nama_produk, stok, stok_minimum
      FROM produk
      WHERE status = 'aktif' AND stok <= stok_minimum
    `);

    // Data untuk rekomendasi berbasis aturan, semuanya memakai periode terpilih
    const dataRepeatLaptop = await ambilDataRepeatLaptop({
      periodeMulai: startStr,
      periodeAkhir: endStr,
      idProdukLaptop,
      segmenPelanggan: segmenPelanggan,
    });

    const dataLaptopTerlaris = await ambilDataLaptopTerlaris({
      periodeMulai: startStr,
      periodeAkhir: endStr,
      idProdukLaptop,
      produk: produkMap,
    });

    const dataStokAksesoris = await ambilDataStokAksesoris({
      periodeMulai: startStr,
      periodeAkhir: endStr,
      windowHari: BATAS_REKOMENDASI.stokWindowHari,
      produk: produkMap,
      jenisProduk: petaJenisMaster,
    });

    const dataTren = await ambilDataTrenKategori({
      periodeMulai: startStr,
      periodeAkhir: endStr,
    });
    const dataTrenKategori = susunTrenKategori(dataTren, startStr, endStr);

    const dataSlotLive = await ambilDataSlotLive({
      periodeMulai: startStr,
      periodeAkhir: endStr,
    });

    // Aturan asosiasi yang menyebut tiap jenis produk, untuk saran bundling
    const bundlePerJenis = bundlePerJenisProduk(baselineResult.rules, level, petaJenisMaster);
    const bundleLaptop = bundlePerJenis.get('Laptop') || null;

    // Item aturan yang mewakili produk laptop. Pada level jenis item berupa
    // nama jenis, pada level produk item berupa id produk.
    const itemLaptop = new Set();
    if (level === 'jenis') {
      itemLaptop.add('Laptop');
    } else {
      for (const id of idProdukLaptop) itemLaptop.add(Number(id));
    }

    const rekomendasi = generateRekomendasi(
      { rules: baselineResult.rules, segmenRules },
      {
        rules: baselineResult.rules,
        produkNames,
        ringkasanSegmen,
        slotLive: dataSlotLive,
        stokRendah,
        laptopRepeat: { ...dataRepeatLaptop, bundleLaptop },
        laptopTerlaris: dataLaptopTerlaris,
        stokAksesoris: { aksesoris: dataStokAksesoris, bundle: bundlePerJenis },
        trenKategori: dataTrenKategori,
        itemLaptop,
        batas: BATAS_REKOMENDASI,
        // Minimal jumlah transaksi per aturan. Dipakai untuk menandai aturan
        // dengan data terbatas dan menentukan prioritas.
        minCount: Number(min_count),
      }
    );

    // 8. Simpan seluruh hasil analisis dalam satu transaksi
    await withTransaction(async (connection) => {
      // Segmentasi RFM
      for (const s of segmentasiRows) {
        await executeOn(connection, `
          INSERT INTO segmentasi_rfm (id_run, id_pelanggan, recency, frequency, monetary, skor_r, skor_f, skor_m, segmen)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [idRun, s.id_pelanggan, s.recency, s.frequency, s.monetary, s.skor_r, s.skor_f, s.skor_m, s.segmen]);
      }

      // Aturan asosiasi
      for (const a of aturanRows) {
        await executeOn(connection, `
          INSERT INTO aturan_asosiasi (id_run, segmen, antecedent, consequent, support, confidence, lift, jumlah_transaksi)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [idRun, a.segmen, a.antecedent, a.consequent,
            a.support, a.confidence, a.lift, a.jumlah_transaksi]);
      }

      // Rekomendasi
      for (const r of rekomendasi) {
        await executeOn(connection, `
          INSERT INTO rekomendasi (id_run, id_aturan, jenis, judul, deskripsi_aksi, segmen_target, prioritas, dasar_data)
          VALUES (?, NULL, ?, ?, ?, ?, ?, ?)
        `, [idRun, r.jenis, r.judul, r.deskripsi_aksi, r.segmen_target || null, r.prioritas, r.dasar_data]);
      }

      // Tandai run selesai
      await queryOn(connection, `
        UPDATE analisis_run SET status = 'selesai', finished_at = NOW()
        WHERE id_run = ?
      `, [idRun]);
    });

    return {
      id_run: idRun,
      parameter: {
        periode_mulai: startStr,
        periode_akhir: endStr,
        min_support,
        min_confidence,
        min_count: Number(min_count),
        filter_outlier,
        level,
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
        itemset_baseline: baselineResult.stats.totalFrequentItemsets,
        transaksi_dianalisis: baselineResult.stats.totalTransactions,
        // Minimal jumlah transaksi yang dipakai menghitung support
        min_count_abs: baselineResult.stats.minSupportAbs,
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

  // Level analisis tiap run disimpulkan dari aturan yang tersimpan,
  // karena tabel analisis_run belum memiliki kolom level.
  // Satu aturan pertama per run yang diambil, sehingga run di urutan akhir
  // tidak terpotong oleh batas jumlah baris query.
  const aturanRun = data.length
    ? await query(
      `SELECT a.id_run, a.antecedent
       FROM aturan_asosiasi a
       JOIN (
         SELECT id_run, MIN(id_aturan) AS id_aturan
         FROM aturan_asosiasi
         WHERE id_run IN (${data.map(() => '?').join(',')})
         GROUP BY id_run
       ) m ON m.id_aturan = a.id_aturan`,
      data.map(r => r.id_run),
    )
    : [];
  const levelPerRun = new Map();
  for (const row of aturanRun) {
    if (!levelPerRun.has(row.id_run)) {
      levelPerRun.set(row.id_run, levelDariItems(JSON.parse(row.antecedent || '[]')));
    }
  }

  return {
    data: data.map(r => ({ ...r, level: levelPerRun.get(r.id_run) || 'jenis' })),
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

  // Count aturan: aturan global ('Semua') dan aturan per segmen
  const [ruleCount] = await query(
    "SELECT COUNT(*) as count FROM aturan_asosiasi WHERE id_run = ? AND segmen = 'Semua'",
    [idRun]
  );
  const [segRuleCount] = await query(
    "SELECT COUNT(*) as count FROM aturan_asosiasi WHERE id_run = ? AND segmen <> 'Semua'",
    [idRun]
  );

  // Count rekomendasi
  const [rekomCount] = await query('SELECT COUNT(*) as count FROM rekomendasi WHERE id_run = ?', [idRun]);

  // Level analisis disimpulkan dari isi item aturan:
  // item berupa angka berarti level produk, teks berarti level jenis
  const [sampleRule] = await query(
    'SELECT antecedent FROM aturan_asosiasi WHERE id_run = ? LIMIT 1',
    [idRun]
  );
  const level = sampleRule
    ? levelDariItems(JSON.parse(sampleRule.antecedent || '[]'))
    : LEVEL_BAWAAN;

  return {
    ...run,
    level,
    ringkasan_segmen: segmen,
    jumlah_aturan: ruleCount.count,
    jumlah_aturan_per_segmen: segRuleCount.count,
    jumlah_rekomendasi: rekomCount.count,
  };
}

/**
 * Ambil RFM data
 * @param {Object} options
 * @param {number|null} options.id_run - ID run analisis (default: run selesai terakhir)
 * @param {string|null} options.segmen - Filter segmen
 * @param {string|null} options.search - Pencarian nama pelanggan
 * @param {number} options.page - Halaman
 * @param {number} options.limit - Jumlah baris per halaman
 * @returns {Promise<{data: Array, ringkasan: Object, meta: Object}>}
 */
export async function getRFM(options = {}) {
  const {
    id_run,
    segmen,
    search,
    page = 1,
    limit = 20,
  } = options;

  // Cari run default (terakhir selesai) jika tidak specified
  let runId = id_run;
  if (!runId) {
    const latestRun = await queryOne(`
      SELECT id_run FROM analisis_run WHERE status = 'selesai' ORDER BY finished_at DESC LIMIT 1
    `);
    if (latestRun) runId = latestRun.id_run;
  }

  if (!runId) {
    return {
      data: [],
      ringkasan: ringkasSegmenDariBaris([]),
      meta: { page, limit, total: 0, total_pages: 0 },
    };
  }

  const conditions = ['s.id_run = ?'];
  const params = [runId];

  if (segmen) {
    conditions.push('s.segmen = ?');
    params.push(segmen);
  }

  if (search) {
    conditions.push('p.nama LIKE ?');
    params.push(`%${search}%`);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  const [countResult] = await query(`
    SELECT COUNT(*) as total
    FROM segmentasi_rfm s
    JOIN pelanggan p ON s.id_pelanggan = p.id_pelanggan
    WHERE ${whereClause}
  `, params);
  const total = Number(countResult.total);

  const data = await query(`
    SELECT s.*, p.nama as nama_pelanggan, p.kota,
           lo.tanggal_pesanan as order_terakhir,
           pl.nama_platform
    FROM segmentasi_rfm s
    JOIN pelanggan p ON s.id_pelanggan = p.id_pelanggan
    LEFT JOIN pesanan lo ON lo.id_pesanan = (
      SELECT x.id_pesanan
      FROM pesanan x
      WHERE x.id_pelanggan = s.id_pelanggan
        AND x.status != 'dibatalkan'
      ORDER BY x.tanggal_pesanan DESC, x.id_pesanan DESC
      LIMIT 1
    )
    LEFT JOIN platform pl ON pl.id_platform = lo.id_platform
    WHERE ${whereClause}
    ORDER BY s.skor_r DESC, s.skor_f DESC, s.skor_m DESC, s.monetary DESC
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  // Ringkasan dihitung untuk seluruh run, bukan hanya hasil filter,
  // agar kartu segmen tetap menampilkan distribusi lengkap
  const ringkasan = await query(`
    SELECT s.segmen,
           COUNT(*) as jumlah_pelanggan,
           AVG(s.recency) as rata_recency,
           AVG(s.frequency) as rata_frequency,
           AVG(s.monetary) as rata_monetary,
           SUM(s.frequency) as total_transaksi,
           SUM(s.monetary) as total_monetary
    FROM segmentasi_rfm s
    WHERE s.id_run = ?
    GROUP BY s.segmen
  `, [runId]);

  return {
    data,
    ringkasan: ringkasSegmenDariBaris(ringkasan),
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  };
}

/**
 * Cache dataset analisis per run.
 * Hasil sebuah run bersifat final begitu statusnya 'selesai', sehingga transaksi
 * dan preprocessing-nya bisa dipakai ulang untuk perhitungan metrik tambahan.
 */
const cacheDataset = new Map();
const MAKS_CACHE_DATASET = 3;

/**
 * Cache daftar frequent itemset per run dan level
 */
const cacheItemset = new Map();

/**
 * Cache dataset yang sudah diubah ke level jenis
 */
const cacheDatasetLevel = new Map();

/**
 * Ambil transaksi bersih untuk sebuah run
 * @param {number} idRun
 * @returns {Promise<{run: Object, data: Object[]}|null>}
 */
async function ambilDatasetRun(idRun) {
  if (!idRun) return null;
  if (cacheDataset.has(idRun)) return cacheDataset.get(idRun);

  const run = await queryOne(
    'SELECT id_run, periode_mulai, periode_akhir, min_support, min_confidence FROM analisis_run WHERE id_run = ?',
    [idRun]
  );
  if (!run) return null;

  const transaksi = await ambilTransaksi(run.periode_mulai, run.periode_akhir);
  // Paket ini memakai dataset yang sama seperti saat analisis dijalankan
  const { data: dataBersih } = bersihkanTransaksi(transaksi, {
    filterOutlier: true,
    k: OUTLIER_IQR_K,
  });

  const dataset = { run, data: dataBersih };
  cacheDataset.set(idRun, dataset);
  while (cacheDataset.size > MAKS_CACHE_DATASET) {
    cacheDataset.delete(cacheDataset.keys().next().value);
  }
  return dataset;
}

/**
 * Transaksi bersih sebuah run pada level item yang diminta.
 * Level "produk" memakai id produk, level "jenis" memakai nama jenis produk.
 * @param {Object} dataset - Hasil ambilDatasetRun
 * @param {string} level - 'produk' atau 'jenis'
 * @returns {Promise<Object[]>}
 */
async function datasetLevel(dataset, level) {
  if (level !== 'jenis') return dataset.data;
  const kunci = `${dataset.run.id_run}:jenis`;
  if (cacheDatasetLevel.has(kunci)) return cacheDatasetLevel.get(kunci);
  const petaJenis = await ambilPetaJenis();
  const hasil = keLevel(dataset.data, 'jenis', petaJenis);
  cacheDatasetLevel.set(kunci, hasil);
  return hasil;
}

/**
 * Peta id produk ke nama produk
 * @returns {Promise<Map<number, string>>}
 */
let cacheNamaProduk = null;
async function ambilNamaProduk() {
  if (cacheNamaProduk) return cacheNamaProduk;

  const map = new Map();
  const list = await query('SELECT id_produk, nama_produk FROM produk');
  for (const p of list) {
    map.set(Number(p.id_produk), p.nama_produk);
  }
  cacheNamaProduk = map;
  return map;
}

/**
 * Label item aturan asosiasi.
 * Item berupa angka adalah id produk, item berupa teks adalah nama jenis produk.
 * @param {number|string} item
 * @param {Map<number, string>} produkMap
 * @returns {string}
 */
function labelItem(item, produkMap) {
  if (typeof item === 'string') return item;
  return produkMap.get(Number(item)) || `Produk ${item}`;
}

/**
 * Hitung metrik tambahan tiap aturan asosiasi:
 * conviction, jumlah transaksi paket, dan revenue paket.
 *
 * Conviction = (1 - support(consequent)) / (1 - confidence).
 * Paket adalah gabungan produk antecedent dan consequent; transaksi yang memuat
 * seluruh produk paket dihitung satu kali (produk dalam satu transaksi tidak
 * dihitung sebagai transaksi berbeda).
 * @param {number|null} idRun
 * @param {Array} aturan - Aturan hasil query dengan antecedent/consequent berupa array id produk
 * @returns {Promise<Map<number, Object>>}
 */
async function hitungMetrikAturan(idRun, aturan) {
  const metrik = new Map();
  if (!idRun || !aturan.length) return metrik;

  const dataset = await ambilDatasetRun(idRun);
  if (!dataset) return metrik;

  // Level mengikuti isi item aturan: teks berarti level jenis
  const level = levelDariItems(aturan.flatMap(r => [...(r.antecedent || []), ...(r.consequent || [])]));
  const dataLevel = await datasetLevel(dataset, level);
  const dataBersih = dataLevel;
  const totalTransaksi = dataBersih.length;
  if (!totalTransaksi) return metrik;

  // Cache per himpunan produk agar tidak dihitung berulang
  const cache = new Map();
  const hitungHimpunan = (ids) => {
    const kunci = ids.slice().sort((a, b) => a - b).join(',');
    if (cache.has(kunci)) return cache.get(kunci);

    let jumlah = 0;
    let revenue = 0;
    for (const t of dataBersih) {
      const items = t.items instanceof Set ? t.items : new Set(t.items);
      if (ids.every(id => items.has(id))) {
        jumlah++;
        revenue += Number(t.total_harga || 0);
      }
    }

    const hasil = { jumlah, revenue };
    cache.set(kunci, hasil);
    return hasil;
  };

  for (const rule of aturan) {
    const antecedent = rule.antecedent || [];
    const consequent = rule.consequent || [];

    const consequentStats = hitungHimpunan(consequent);
    const supportConsequent = consequentStats.jumlah / totalTransaksi;
    const confidence = Number(rule.confidence || 0);

    // Conviction tidak terdefinisi bila confidence = 1
    const conviction = confidence >= 1
      ? null
      : (1 - supportConsequent) / (1 - confidence);

    const paket = [...new Set([...antecedent, ...consequent])];
    const paketStats = hitungHimpunan(paket);

    metrik.set(rule.id_aturan, {
      conviction,
      support_consequent: supportConsequent,
      bundle_transaksi: paketStats.jumlah,
      bundle_revenue: Math.round(paketStats.revenue),
      bundle_produk: paket,
    });
  }

  return metrik;
}

/**
 * Bangun kondisi SQL untuk filter aturan
 * @param {Object} filter
 * @returns {{where: string, params: Array}}
 */
function kondisiAturan({ id_run, segmen, min_lift }) {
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

  // min_lift = 0 tetap berarti "lift minimal 0", jadi tidak boleh diabaikan
  if (min_lift !== null && min_lift !== undefined && min_lift !== '' && !Number.isNaN(Number(min_lift))) {
    conditions.push('a.lift >= ?');
    params.push(Number(min_lift));
  }

  return { where: conditions.join(' AND '), params };
}

/**
 * Segmen efektif untuk query aturan asosiasi
 *
 * Tanpa segmen yang diminta, yang dipakai adalah aturan global ('Semua')
 * dari periode run. Aturan per segmen hanya diambil bila segmennya diminta
 * secara eksplisit, karena metriknya dihitung dari transaksi segmen sehingga
 * tidak bisa dibandingkan dengan aturan global.
 * @param {string|null|undefined} segmen
 * @returns {string}
 */
export function segmenEfektifAturan(segmen) {
  return segmen ? String(segmen) : 'Semua';
}

/**
 * Ambil aturan asosiasi
 *
 * Tanpa `segmen`, yang dikembalikan adalah aturan global ('Semua') dari
 * periode run tersebut. Aturan per segmen hanya diambil bila segmennya
 * diminta secara eksplisit, karena metriknya dihitung dari transaksi
 * segmen dan tidak bisa dibandingkan dengan aturan global.
 * @param {Object} options
 * @param {number|null} options.id_run
 * @param {string|null} options.segmen - Default: 'Semua' (aturan global)
 * @param {number|null} options.min_lift
 * @param {number} options.page
 * @param {number} options.limit
 * @returns {Promise<{data: Object[], meta: Object, ringkasan: Object}>}
 */
export async function getAturan(options = {}) {
  const {
    id_run,
    segmen,
    min_lift,
    page = 1,
    limit = 20,
  } = options;

  // Default: aturan global dari periode run
  const segmenEfektif = segmenEfektifAturan(segmen);

  const { where, params } = kondisiAturan({ id_run, segmen: segmenEfektif, min_lift });

  const [agregat] = await query(`
    SELECT COUNT(*) as total,
           MAX(a.lift) as max_lift,
           MAX(a.confidence) as max_confidence,
           MAX(a.support) as max_support
    FROM aturan_asosiasi a
    WHERE ${where}
  `, params);

  const total = Number(agregat.total);
  const offset = (page - 1) * limit;

  const rules = await query(`
    SELECT a.*
    FROM aturan_asosiasi a
    WHERE ${where}
    ORDER BY a.lift DESC, a.confidence DESC, a.id_aturan
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  // Aturan dengan lift tertinggi untuk ringkasan "Metrik Utama"
  const [topRule] = await query(`
    SELECT a.*
    FROM aturan_asosiasi a
    WHERE ${where}
    ORDER BY a.lift DESC, a.confidence DESC, a.id_aturan
    LIMIT 1
  `, params);

  // Parse JSON dan tambah nama produk
  const produkMap = await ambilNamaProduk();
  const decorate = (r) => {
    const antecedent = JSON.parse(r.antecedent || '[]');
    const consequent = JSON.parse(r.consequent || '[]');
    return {
      ...r,
      antecedent,
      consequent,
      antecedent_names: antecedent.map(item => labelItem(item, produkMap)),
      consequent_names: consequent.map(item => labelItem(item, produkMap)),
    };
  };

  const aturan = rules.map(decorate);

  // Metrik tambahan: conviction dan statistik paket untuk rekomendasi bundling
  const metrik = await hitungMetrikAturan(id_run, aturan);

  const data = aturan.map(r => {
    const extra = metrik.get(r.id_aturan) || {};
    return {
      ...r,
      conviction: extra.conviction ?? null,
      support_consequent: extra.support_consequent ?? null,
      bundle_transaksi: extra.bundle_transaksi ?? 0,
      bundle_revenue: extra.bundle_revenue ?? 0,
      bundle_produk: (extra.bundle_produk || []).map(item => labelItem(item, produkMap)),
    };
  });

  const top = topRule ? decorate(topRule) : null;

  // Periode analisis dan jumlah transaksi yang dipakai run tersebut,
  // supaya tabel aturan bisa dibaca sebagai bagian dari periode yang sama.
  // Jumlah transaksi mengikuti level run: pada level jenis, transaksi tanpa
  // pemetaan jenis produk tidak ikut dihitung.
  const runInfo = id_run ? await ambilDatasetRun(id_run) : null;
  const level = id_run ? await levelDariRun(id_run) : 'jenis';
  const dataLevel = runInfo ? await datasetLevel(runInfo, level) : null;
  const totalTransaksiDipakai = dataLevel ? dataLevel.length : null;

  return {
    data,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
    ringkasan: {
      total_rules: total,
      max_lift: Number(agregat.max_lift || 0),
      max_confidence: Number(agregat.max_confidence || 0),
      max_support: Number(agregat.max_support || 0),
      segmen: segmenEfektif,
      level,
      periode_mulai: runInfo ? runInfo.run.periode_mulai : null,
      periode_akhir: runInfo ? runInfo.run.periode_akhir : null,
      total_transaksi: totalTransaksiDipakai,
      // Parameter analisis yang dipakai run ini
      min_support: runInfo ? Number(runInfo.run.min_support) : null,
      min_confidence: runInfo ? Number(runInfo.run.min_confidence) : null,
      rule_lift_tertinggi: top
        ? {
          antecedent_names: top.antecedent_names,
          consequent_names: top.consequent_names,
          lift: Number(top.lift),
          confidence: Number(top.confidence),
          support: Number(top.support),
        }
        : null,
    },
  };
}

/**
 * Frequent itemset (himpunan produk yang sering muncul bersama).
 *
 * Itemset dihitung dari transaksi run dengan parameter `min_support` run
 * tersebut, minimal dua produk per himpunan. Filter confidence dan lift tidak
 * dipakai, karena itemset frequent menyatakan himpunan produk yang sering
 * muncul bersama, bukan aturan asosiasi.
 * @param {Object} options
 * @param {number} options.id_run
 * @param {number} options.limit - Jumlah itemset teratas yang dikembalikan
 * @param {number} options.minimal_item - Ukuran itemset minimum (default 2)
 * @returns {Promise<{data: Object[], meta: Object}>}
 */
export async function getFrequentItemsets(options = {}) {
  const {
    id_run,
    limit = 10,
    minimal_item = 2,
    level = null,
  } = options;

  const kosong = {
    data: [],
    meta: { total: 0, limit, total_transaksi: 0, min_support: 0 },
  };

  if (!id_run) return kosong;

  const run = await queryOne(
    'SELECT min_support, min_confidence FROM analisis_run WHERE id_run = ?',
    [id_run]
  );
  if (!run) return kosong;

  // Tanpa level yang diminta, level mengikuti run yang sedang dibaca,
  // supaya itemset selalu sejajar dengan aturan asosiasi run tersebut.
  const levelDipakai = level || await levelDariRun(id_run);
  if (!DAFTAR_LEVEL.includes(levelDipakai)) {
    throw HttpError.badRequest('Level analisis harus produk atau jenis');
  }

  // Itemset bergantung pada run dan level, sehingga hasil perhitungan bisa disimpan
  const kunciCache = `${id_run}:${levelDipakai}`;
  const cached = cacheItemset.get(kunciCache);
  if (cached) {
    return {
      data: cached.list.slice(0, limit),
      meta: {
        total: cached.list.length,
        limit,
        total_transaksi: cached.totalTransaksi,
        min_support: cached.minSupport,
        batas_efektif: cached.batasEfektif,
        periode_mulai: cached.periodeMulai,
        periode_akhir: cached.periodeAkhir,
        level: levelDipakai,
      },
    };
  }

  const dataset = await ambilDatasetRun(id_run);
  if (!dataset) return kosong;

  // Frequent itemset dihitung ulang dari transaksi run dengan parameter run.
  // Filter confidence dan lift sengaja tidak dipakai: itemset frequent adalah
  // himpunan produk yang sering muncul bersama, bukan aturan asosiasi.
  const minSupport = Number(run.min_support);
  const dataLevel = await datasetLevel(dataset, levelDipakai);
  const totalTransaksi = dataLevel.length;
  const transaksiItems = dataLevel.map(t => ({
    id_pesanan: t.id_pesanan,
    items: t.items,
  }));

  const { frequentItemsets, stats } = apriori(transaksiItems, {
    minSupport,
    minConfidence: 0,
    minCount: MIN_COUNT_RULE,
    maxLen: 3,
    maxConsequent: 1,
  });

  const produkMap = await ambilNamaProduk();

  const list = flattenFrequentItemsets(frequentItemsets, minimal_item)
    .map(x => ({
      level: x.level,
      items: x.itemset,
      item_names: x.itemset.map(item => labelItem(item, produkMap)),
      support: x.support,
      jumlah_transaksi: x.count,
    }))
    .sort((a, b) => b.jumlah_transaksi - a.jumlah_transaksi || b.support - a.support);

  cacheItemset.set(kunciCache, {
    list,
    totalTransaksi,
    minSupport,
    batasEfektif: stats.minSupportAbs,
    periodeMulai: dataset.run.periode_mulai,
    periodeAkhir: dataset.run.periode_akhir,
  });
  while (cacheItemset.size > MAKS_CACHE_DATASET) {
    cacheItemset.delete(cacheItemset.keys().next().value);
  }

  return {
    data: list.slice(0, limit),
    meta: {
      total: list.length,
      limit,
      total_transaksi: totalTransaksi,
      min_support: minSupport,
      batas_efektif: stats.minSupportAbs,
      periode_mulai: dataset.run.periode_mulai,
      periode_akhir: dataset.run.periode_akhir,
      level: levelDipakai,
    },
  };
}

/**
 * Ambil informasi periode dan jumlah transaksi yang dipakai sebuah run
 *
 * Jumlah transaksi dihitung dari dataset bersih yang sama dengan saat
 * analisis dijalankan, sehingga angka ini bisa dibandingkan langsung dengan
 * support dan confidence aturan asosiasi.
 * @param {number|null} idRun
 * @returns {Promise<Object|null>}
 */
export async function getInfoRun(idRun) {
  if (!idRun) return null;

  const dataset = await ambilDatasetRun(idRun);
  if (!dataset) return null;

  return {
    id_run: Number(idRun),
    periode_mulai: dataset.run.periode_mulai,
    periode_akhir: dataset.run.periode_akhir,
    total_transaksi: dataset.data.length,
    min_support: Number(dataset.run.min_support),
    min_confidence: Number(dataset.run.min_confidence),
  };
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
  getFrequentItemsets,
  getInfoRun,
  getRekomendasi,
  segmenEfektifAturan,
};
