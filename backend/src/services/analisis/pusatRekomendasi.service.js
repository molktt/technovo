// Service Pusat Rekomendasi - menyusun data tampilan Pusat Rekomendasi.
//
// Modul ini melakukan akses database dan pengumpulan data. Penyusunan kartu
// rekomendasi ada di pusatRekomendasi.js supaya bisa diuji tanpa database.
//
// Data diambil untuk periode run analisis yang dipilih, sehingga angka pada
// tampilan selalu sesuai periode tersebut.
import { query } from '../../config/db.js';
import {
  ambilDataLaptopTerlaris,
  ambilDataStokAksesoris,
  ambilDataTrenKategori,
  ambilDataSlotLive,
  ambilDataRepeatLaptop,
} from './dataRekomendasi.js';
import { jenisProduk, jenisDariNama } from './jenisProduk.js';
import { namaSegmen } from './namaSegmen.js';
import { merekDariNama, susunTrenKategori } from './rekomendasiBisnis.js';
import { STRATEGI_SEGMEN } from './rekomendasi.js';
import {
  kartuCrossSell,
  kartuPersonalisasi,
  kartuLaptopTerlaris,
  kartuStokPersediaan,
  kartuTrenKategori,
  kartuTargetingSegmen,
  kartuRepeatLaptop,
  kartuSlotLive,
  ringkasanRekomendasi,
} from './pusatRekomendasi.js';
import { ambilStatus } from './statusRekomendasi.service.js';
import { ringkasanPelanggan } from './penjualan.service.js';

/**
 * Ambil data run analisis. Tanpa id_run memakai run selesai terbaru.
 * @param {number} [idRun]
 * @returns {Promise<Object|null>}
 */
async function ambilRun(idRun) {
  if (idRun) {
    const [row] = await query(
      `SELECT id_run, periode_mulai, periode_akhir, min_support, min_confidence, finished_at
       FROM analisis_run WHERE id_run = ?`,
      [idRun],
    );
    return row || null;
  }

  const [row] = await query(
    `SELECT id_run, periode_mulai, periode_akhir, min_support, min_confidence, finished_at
     FROM analisis_run
     WHERE status = 'selesai'
     ORDER BY id_run DESC
     LIMIT 1`,
  );
  return row || null;
}

/**
 * Level analisis sebuah run. Kolom level belum tersedia, jadi dibaca dari
 * isi aturan yang tersimpan.
 * @param {number} idRun
 * @returns {Promise<string>}
 */
async function levelRun(idRun) {
  const [row] = await query(
    'SELECT antecedent FROM aturan_asosiasi WHERE id_run = ? LIMIT 1',
    [idRun],
  );
  if (!row) return 'jenis';
  const items = JSON.parse(row.antecedent || '[]');
  return items.some(x => typeof x === 'string') ? 'jenis' : 'produk';
}

/**
 * Master produk beserta merek, kategori, jenis, dan stok.
 * @returns {Promise<{produkMap: Map<number, Object>, petaJenis: Map<number, string>}>}
 */
async function ambilMasterProduk() {
  const baris = await query(`
    SELECT pr.id_produk, pr.nama_produk, pr.kode_sku, pr.stok, k.nama_kategori
    FROM produk pr
    LEFT JOIN kategori_produk k ON k.id_kategori = pr.id_kategori
  `);

  const produkMap = new Map();
  const petaJenis = new Map();
  for (const p of baris) {
    const id = Number(p.id_produk);
    const jenis = jenisProduk(p.kode_sku) || jenisDariNama(p.nama_produk);
    if (jenis) petaJenis.set(id, jenis);
    produkMap.set(id, {
      id_produk: id,
      nama_produk: p.nama_produk,
      merek: merekDariNama(p.nama_produk),
      nama_kategori: p.nama_kategori || '-',
      stok: Number(p.stok || 0),
    });
  }

  return { produkMap, petaJenis };
}

/**
 * Aturan asosiasi sebuah run beserta nama itemnya.
 * @param {number} idRun
 * @param {string} level - 'produk' atau 'jenis'
 * @param {Map<number, Object>} produkMap
 * @returns {Promise<Object[]>} Baris { segmen, antecedent, consequent, support, confidence, lift, jumlah_transaksi }
 */
async function ambilAturan(idRun, level, produkMap) {
  const baris = await query(
    `SELECT segmen, antecedent, consequent, support, confidence, lift, jumlah_transaksi
     FROM aturan_asosiasi WHERE id_run = ?`,
    [idRun],
  );

  const namaItem = (item) => {
    if (level === 'jenis') return String(item);
    return produkMap.get(Number(item))?.nama_produk || `Produk ${item}`;
  };

  return baris.map(b => ({
    segmen: b.segmen,
    antecedent: JSON.parse(b.antecedent || '[]'),
    consequent: JSON.parse(b.consequent || '[]'),
    support: Number(b.support || 0),
    confidence: Number(b.confidence || 0),
    lift: Number(b.lift || 0),
    jumlah_transaksi: Number(b.jumlah_transaksi || 0),
    namaBeli: JSON.parse(b.antecedent || '[]').map(namaItem),
    namaTawarkan: JSON.parse(b.consequent || '[]').map(namaItem),
  }));
}

/**
 * Ringkasan segmen RFM run, dilengkapi judul dan aksi strategi.
 * @param {number} idRun
 * @returns {Promise<Object[]>}
 */
async function ambilSegmenPelanggan(idRun) {
  const { data } = await ringkasanPelanggan({ id_run: idRun });
  return data.map(s => {
    const strategi = STRATEGI_SEGMEN[s.segmen];
    return {
      segmen: s.segmen,
      nama_segmen: namaSegmen(s.segmen),
      judul: strategi?.judul || `Strategi untuk segmen ${namaSegmen(s.segmen)}`,
      aksi: strategi?.aksi || 'Sesuaikan penawaran dengan riwayat pembelian segmen ini.',
      jumlah_pelanggan: Number(s.jumlah_pelanggan || 0),
      total_transaksi: Number(s.total_transaksi || 0),
      rata_monetary: Number(s.rata_monetary || 0),
      prioritas: s.segmen === 'Champions' || s.segmen === 'At Risk' ? 'tinggi' : 'sedang',
    };
  });
}

/**
 * Susun seluruh data Pusat Rekomendasi untuk sebuah run.
 * @param {Object} options - { id_run, batas }
 * @returns {Promise<Object>}
 */
export async function getPusatRekomendasi({ id_run, batas = {} } = {}) {
  const run = await ambilRun(id_run);
  if (!run) return null;

  const level = await levelRun(run.id_run);
  const { produkMap, petaJenis } = await ambilMasterProduk();

  const periodeMulai = String(run.periode_mulai).slice(0, 10);
  const periodeAkhir = String(run.periode_akhir).slice(0, 10);

  const idProdukLaptop = [...produkMap.keys()].filter(id => petaJenis.get(id) === 'Laptop');

  // Item aturan yang mewakili produk laptop
  const itemLaptop = new Set();
  if (level === 'jenis') {
    itemLaptop.add('Laptop');
  } else {
    for (const id of idProdukLaptop) itemLaptop.add(Number(id));
  }

  const [repeatLaptop, laptopTerlaris, stokAksesoris, trenMentah, slotLive, aturan, segmen] =
    await Promise.all([
      ambilDataRepeatLaptop({
        periodeMulai,
        periodeAkhir,
        idProdukLaptop,
        segmenPelanggan: new Map(),
      }),
      ambilDataLaptopTerlaris({
        periodeMulai,
        periodeAkhir,
        idProdukLaptop,
        produk: produkMap,
      }),
      ambilDataStokAksesoris({
        periodeMulai,
        periodeAkhir,
        windowHari: batas.stokWindowHari ?? 90,
        produk: produkMap,
        jenisProduk: petaJenis,
      }),
      ambilDataTrenKategori({ periodeMulai, periodeAkhir }),
      ambilDataSlotLive({ periodeMulai, periodeAkhir }),
      ambilAturan(run.id_run, level, produkMap),
      ambilSegmenPelanggan(run.id_run),
    ]);

  const trenKategori = susunTrenKategori(trenMentah, periodeMulai, periodeAkhir);

  const kartu = [
    ...kartuTrenKategori(trenKategori, { minTurun: batas.trenTurunMin ?? 0.15 }),
    ...kartuCrossSell(aturan, itemLaptop),
    ...kartuLaptopTerlaris(laptopTerlaris, { top: batas.laptopRankTop ?? 5 }),
    ...kartuStokPersediaan(stokAksesoris, { maksHari: batas.stokHariMaks ?? 90 }),
    ...kartuPersonalisasi(aturan),
    ...kartuTargetingSegmen(segmen),
    ...kartuRepeatLaptop(repeatLaptop, { minPersen: batas.laptopRepeatMin ?? 0.1 }),
    ...kartuSlotLive(slotLive, { minSesi: batas.slotMinSesi ?? 5, top: batas.slotTop ?? 3 }),
  ];

  // Penanda "sudah dijalankan" diambil berdasarkan kunci tiap kartu
  const status = await ambilStatus(kartu.map(k => k.kunci));
  for (const k of kartu) {
    const s = status.get(k.kunci);
    k.sudah_dijalankan = Boolean(s?.sudah_dijalankan);
    k.ditandai_pada = s?.ditandai_pada || null;
  }

  return {
    id_run: run.id_run,
    level,
    periode: { mulai: periodeMulai, selesai: periodeAkhir },
    diperbarui: run.finished_at ? String(run.finished_at) : null,
    parameter: {
      min_support: Number(run.min_support || 0),
      min_confidence: Number(run.min_confidence || 0),
    },
    ringkasan: ringkasanRekomendasi(kartu),
    rekomendasi: kartu,
  };
}

export default {
  getPusatRekomendasi,
};
