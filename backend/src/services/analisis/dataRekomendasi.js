// Pengumpulan data untuk rekomendasi berbasis aturan.
//
// Modul ini hanya melakukan akses database. Perhitungan dan penyusunan teks
// rekomendasi ada di rekomendasiBisnis.js supaya bisa diuji tanpa database.
import { query } from '../../config/db.js';

/**
 * Tambahkan satu hari ke tanggal (YYYY-MM-DD)
 * @param {string} tanggal
 * @param {number} hari
 * @returns {string}
 */
function tambahHari(tanggal, hari) {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

/**
 * Tanggal akhir periode menjadi batas atas eksklusif, agar transaksi pada
 * tanggal terakhir periode ikut terhitung.
 * @param {string} periodeAkhir
 * @returns {string}
 */
function akhirExclusive(periodeAkhir) {
  return tambahHari(periodeAkhir, 1);
}

/**
 * Pembeli laptop dan segmentasi RFM-nya pada sebuah periode.
 *
 * Dihitung dari pesanan yang memuat produk laptop. Pembeli yang disebut
 * repeat adalah pembeli yang punya lebih dari satu pesanan laptop.
 * @param {Object} opsi - {periodeMulai, periodeAkhir, idProdukLaptop, segmenPelanggan}
 * @returns {Promise<Object>} {totalPembeli, repeatPembeli, segmenPembeli}
 */
export async function ambilDataRepeatLaptop({
  periodeMulai,
  periodeAkhir,
  idProdukLaptop = [],
  segmenPelanggan = new Map(),
} = {}) {
  const kosong = { totalPembeli: 0, repeatPembeli: 0, segmenPembeli: [] };
  if (!idProdukLaptop.length) return kosong;

  const placeholders = idProdukLaptop.map(() => '?').join(',');
  const baris = await query(`
    SELECT p.id_pelanggan, COUNT(DISTINCT p.id_pesanan) AS jumlah_pesanan
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan < ?
      AND dp.id_produk IN (${placeholders})
    GROUP BY p.id_pelanggan
  `, [periodeMulai, akhirExclusive(periodeAkhir), ...idProdukLaptop]);

  const totalPembeli = baris.length;
  const repeatPembeli = baris.filter(r => Number(r.jumlah_pesanan) > 1).length;

  // Sebar per segmen RFM pembeli laptop
  const perSegmen = new Map();
  for (const b of baris) {
    const segmen = segmenPelanggan.get(b.id_pelanggan) || 'Tanpa Segmen';
    perSegmen.set(segmen, (perSegmen.get(segmen) || 0) + 1);
  }

  return {
    totalPembeli,
    repeatPembeli,
    segmenPembeli: Array.from(perSegmen.entries()).map(([segmen, jumlah]) => ({ segmen, jumlah })),
  };
}

/**
 * Penjualan laptop per produk, merek, dan kategori pada sebuah periode.
 * @param {Object} opsi - {periodeMulai, periodeAkhir, idProdukLaptop, produk, jenisProduk}
 * @returns {Promise<Object>} {perProduk, perMerek, perKategori}
 */
export async function ambilDataLaptopTerlaris({
  periodeMulai,
  periodeAkhir,
  idProdukLaptop = [],
  produk = new Map(),
} = {}) {
  const kosong = { perProduk: [], perMerek: [], perKategori: [] };
  if (!idProdukLaptop.length) return kosong;

  const placeholders = idProdukLaptop.map(() => '?').join(',');
  const baris = await query(`
    SELECT dp.id_produk, SUM(dp.qty) AS unit, SUM(dp.subtotal) AS omzet
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan < ?
      AND dp.id_produk IN (${placeholders})
    GROUP BY dp.id_produk
  `, [periodeMulai, akhirExclusive(periodeAkhir), ...idProdukLaptop]);

  const perProduk = [];
  const perMerek = new Map();
  const perKategori = new Map();

  for (const b of baris) {
    const p = produk.get(Number(b.id_produk));
    if (!p) continue;

    const unit = Number(b.unit || 0);
    const omzet = Number(b.omzet || 0);
    perProduk.push({ nama: p.nama_produk, unit, omzet });

    const merek = p.merek;
    const m = perMerek.get(merek) || { nama: merek, unit: 0, omzet: 0 };
    m.unit += unit;
    m.omzet += omzet;
    perMerek.set(merek, m);

    const kategori = p.nama_kategori;
    const k = perKategori.get(kategori) || { nama: kategori, unit: 0, omzet: 0 };
    k.unit += unit;
    k.omzet += omzet;
    perKategori.set(kategori, k);
  }

  return {
    perProduk,
    perMerek: Array.from(perMerek.values()),
    perKategori: Array.from(perKategori.values()),
  };
}

/**
 * Stok dan penjualan aksesoris pada jendela waktu terakhir.
 *
 * Unit terjual dijumlahkan per jenis produk, lalu dirata-rata per hari.
 * @param {Object} opsi - {periodeMulai, periodeAkhir, windowHari, produk, jenisProduk}
 * @returns {Promise<Object[]>} Array {jenis, stok, unitTerjual, perHari, windowHari}
 */
export async function ambilDataStokAksesoris({
  periodeMulai,
  periodeAkhir,
  windowHari = 90,
  produk = new Map(),
  jenisProduk = new Map(),
} = {}) {
  // Jendela dihitung dari akhir periode, tidak melewati periode awal
  const mulaiJendela = tambahHari(periodeAkhir, -(Number(windowHari) - 1));
  const mulai = mulaiJendela < periodeMulai ? periodeMulai : mulaiJendela;
  const akhir = akhirExclusive(periodeAkhir);

  const baris = await query(`
    SELECT dp.id_produk, SUM(dp.qty) AS unit
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan < ?
    GROUP BY dp.id_produk
  `, [mulai, akhir]);

  const terjual = new Map();
  for (const b of baris) terjual.set(Number(b.id_produk), Number(b.unit || 0));

  // Jumlahkan per jenis produk
  const perJenis = new Map();
  for (const [id, p] of produk.entries()) {
    const jenis = jenisProduk.get(Number(id));
    if (!jenis) continue;
    if (jenis === 'Laptop' || jenis === 'Chromebook') continue;

    const g = perJenis.get(jenis) || { jenis, stok: 0, unitTerjual: 0 };
    g.stok += Number(p.stok || 0);
    g.unitTerjual += terjual.get(Number(id)) || 0;
    perJenis.set(jenis, g);
  }

  const hariEfektif = Math.max(
    1,
    Math.round((new Date(`${akhir}T00:00:00Z`) - new Date(`${mulai}T00:00:00Z`)) / 86400000),
  );

  return Array.from(perJenis.values()).map(g => ({
    jenis: g.jenis,
    stok: g.stok,
    unitTerjual: g.unitTerjual,
    perHari: g.unitTerjual / hariEfektif,
    windowHari: hariEfektif,
  }));
}

/**
 * Omzet dan unit per kategori per bulan dalam sebuah periode.
 * @param {Object} opsi - {periodeMulai, periodeAkhir}
 * @returns {Promise<Object[]>} Array {bulan, kategori, omzet, unit}
 */
export async function ambilDataTrenKategori({ periodeMulai, periodeAkhir } = {}) {
  return query(`
    SELECT DATE_FORMAT(p.tanggal_pesanan, '%Y-%m') AS bulan,
           k.nama_kategori AS kategori,
           SUM(dp.subtotal) AS omzet,
           SUM(dp.qty) AS unit
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    JOIN produk pr ON pr.id_produk = dp.id_produk
    JOIN kategori_produk k ON k.id_kategori = pr.id_kategori
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan < ?
    GROUP BY bulan, k.nama_kategori
    ORDER BY bulan
  `, [periodeMulai, akhirExclusive(periodeAkhir)]);
}

/**
 * Performa live per hari dan jam, beserta platform terbaik pada tiap slot.
 * @param {Object} opsi - {periodeMulai, periodeAkhir}
 * @returns {Promise<Object[]>} Array {hari, jam_mulai, jumlah_sesi, rata_penjualan, platform}
 */
export async function ambilDataSlotLive({ periodeMulai, periodeAkhir } = {}) {
  const slot = await query(`
    SELECT DAYNAME(j.tanggal) AS hari,
           HOUR(j.jam_mulai) AS jam_mulai,
           COUNT(*) AS jumlah_sesi,
           AVG(l.total_penjualan) AS rata_penjualan
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    WHERE j.tanggal >= ?
      AND j.tanggal <= ?
    GROUP BY DAYNAME(j.tanggal), HOUR(j.jam_mulai)
  `, [periodeMulai, periodeAkhir]);

  const perPlatform = await query(`
    SELECT DAYNAME(j.tanggal) AS hari,
           HOUR(j.jam_mulai) AS jam_mulai,
           pl.nama_platform,
           COUNT(*) AS jumlah_sesi,
           AVG(l.total_penjualan) AS rata_penjualan
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform pl ON pl.id_platform = j.id_platform
    WHERE j.tanggal >= ?
      AND j.tanggal <= ?
    GROUP BY DAYNAME(j.tanggal), HOUR(j.jam_mulai), pl.nama_platform
  `, [periodeMulai, periodeAkhir]);

  // Platform terbaik pada tiap slot: rata-rata penjualan tertinggi
  const platformPerSlot = new Map();
  for (const p of perPlatform) {
    const kunci = `${p.hari}|${p.jam_mulai}`;
    const sekarang = platformPerSlot.get(kunci);
    if (!sekarang || Number(p.rata_penjualan || 0) > Number(sekarang.rata_penjualan || 0)) {
      platformPerSlot.set(kunci, p);
    }
  }

  return slot.map(s => ({
    hari: s.hari,
    jam_mulai: Number(s.jam_mulai),
    jumlah_sesi: Number(s.jumlah_sesi || 0),
    rata_penjualan: Number(s.rata_penjualan || 0),
    platform: platformPerSlot.get(`${s.hari}|${s.jam_mulai}`) || null,
  }));
}

export default {
  ambilDataRepeatLaptop,
  ambilDataLaptopTerlaris,
  ambilDataStokAksesoris,
  ambilDataTrenKategori,
  ambilDataSlotLive,
};
