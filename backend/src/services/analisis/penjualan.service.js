// Service analisis penjualan - query untuk tab Ringkasan, Produk, Platform, Kategori, dan Pelanggan
import { query } from '../../config/db.js';
import { getRingkasanStatistik, trenBulanan, perbandinganMingguan } from '../statistik.service.js';
import {
  ambilTeratas,
  bagianPersen,
  hariSejak,
  hitungGrowth,
  keTanggal,
  labelPerlamatan,
  rentangSebelumnya,
} from './penjualan.helpers.js';

/**
 * Bangun potongan kondisi rentang tanggal.
 * @param {string} kolom - Nama kolom tanggal
 * @param {string|null} dari
 * @param {string|null} sampai
 * @returns {{sql: string, params: Array}}
 */
function filterRentang(kolom, dari, sampai) {
  const sql = [];
  const params = [];
  if (dari) {
    sql.push(`DATE(${kolom}) >= ?`);
    params.push(dari);
  }
  if (sampai) {
    sql.push(`DATE(${kolom}) <= ?`);
    params.push(sampai);
  }
  return { sql, params };
}

/**
 * Penjualan marketplace per produk
 * @returns {Promise<Array>}
 */
async function marketplacePerProduk(dari, sampai) {
  const { sql, params } = filterRentang('p.tanggal_pesanan', dari, sampai);
  const where = ["p.status != 'dibatalkan'", ...sql].join(' AND ');
  return query(
    `SELECT dp.id_produk, SUM(dp.qty) as qty, SUM(dp.subtotal) as revenue
     FROM detail_pesanan dp
     JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
     WHERE ${where}
     GROUP BY dp.id_produk`,
    params,
  );
}

/**
 * Penjualan live per produk
 * @returns {Promise<Array>}
 */
async function livePerProduk(dari, sampai) {
  const { sql, params } = filterRentang('j.tanggal', dari, sampai);
  const where = sql.length ? sql.join(' AND ') : '1 = 1';
  return query(
    `SELECT dpl.produk_id as id_produk, SUM(dpl.qty_terjual) as qty, SUM(dpl.subtotal) as revenue
     FROM detail_produk_live dpl
     JOIN laporan_live l ON l.id_laporan = dpl.laporan_live_id
     JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
     WHERE ${where}
     GROUP BY dpl.produk_id`,
    params,
  );
}

/**
 * Gabungkan penjualan marketplace dan live per produk
 * @returns {Promise<Map<number, {qty: number, revenue: number}>>}
 */
async function gabunganPerProduk(dari, sampai) {
  const [marketplace, live] = await Promise.all([
    marketplacePerProduk(dari, sampai),
    livePerProduk(dari, sampai),
  ]);
  const hasil = new Map();
  const gabung = (baris, key) => {
    for (const b of baris) {
      const id = Number(b[key]);
      const sekarang = hasil.get(id) || { qty: 0, revenue: 0 };
      sekarang.qty += Number(b.qty) || 0;
      sekarang.revenue += Number(b.revenue) || 0;
      hasil.set(id, sekarang);
    }
  };
  gabung(marketplace, 'id_produk');
  gabung(live, 'id_produk');
  return hasil;
}

/**
 * Penjualan marketplace per kategori
 * @returns {Promise<Array>}
 */
async function marketplacePerKategori(dari, sampai) {
  const { sql, params } = filterRentang('p.tanggal_pesanan', dari, sampai);
  const where = ["p.status != 'dibatalkan'", ...sql].join(' AND ');
  return query(
    `SELECT pr.id_kategori, SUM(dp.qty) as qty, SUM(dp.subtotal) as revenue
     FROM detail_pesanan dp
     JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
     JOIN produk pr ON pr.id_produk = dp.id_produk
     WHERE ${where}
     GROUP BY pr.id_kategori`,
    params,
  );
}

/**
 * Penjualan live per kategori
 * @returns {Promise<Array>}
 */
async function livePerKategori(dari, sampai) {
  const { sql, params } = filterRentang('j.tanggal', dari, sampai);
  const where = sql.length ? sql.join(' AND ') : '1 = 1';
  return query(
    `SELECT pr.id_kategori, SUM(dpl.qty_terjual) as qty, SUM(dpl.subtotal) as revenue
     FROM detail_produk_live dpl
     JOIN laporan_live l ON l.id_laporan = dpl.laporan_live_id
     JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
     JOIN produk pr ON pr.id_produk = dpl.produk_id
     WHERE ${where}
     GROUP BY pr.id_kategori`,
    params,
  );
}

/**
 * Penjualan per jam (marketplace memakai jam pesanan, live memakai jam mulai sesi)
 * @returns {Promise<Array>}
 */
export async function penjualanPerJam(dari, sampai) {
  const rentangMarketplace = filterRentang('p.tanggal_pesanan', dari, sampai);
  const kondisiMarketplace = ["p.status != 'dibatalkan'", ...rentangMarketplace.sql].join(' AND ');
  const rentangLive = filterRentang('j.tanggal', dari, sampai);
  const kondisiLive = rentangLive.sql.length ? rentangLive.sql.join(' AND ') : '1 = 1';

  const [marketplace, live] = await Promise.all([
    query(
      `SELECT HOUR(p.tanggal_pesanan) as jam, SUM(p.total_harga) as total
       FROM pesanan p
       WHERE ${kondisiMarketplace}
       GROUP BY HOUR(p.tanggal_pesanan)`,
      rentangMarketplace.params,
    ),
    query(
      `SELECT HOUR(j.jam_mulai) as jam, SUM(l.total_penjualan) as total
       FROM laporan_live l
       JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
       WHERE ${kondisiLive}
       GROUP BY HOUR(j.jam_mulai)`,
      rentangLive.params,
    ),
  ]);

  const perJam = new Map();
  for (const b of [...marketplace, ...live]) {
    const jam = Number(b.jam);
    perJam.set(jam, (perJam.get(jam) || 0) + (Number(b.total) || 0));
  }

  return [...perJam.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([jam, total]) => ({ jam, total }));
}

/**
 * Ringkasan penjualan per platform (marketplace, live, dan total)
 * @returns {Promise<Array>}
 */
export async function detailPlatform({ dari, sampai } = {}) {
  const rentangMarketplace = filterRentang('p.tanggal_pesanan', dari, sampai);
  const kondisiMarketplace = ["p.status != 'dibatalkan'", ...rentangMarketplace.sql].join(' AND ');
  const rentangLive = filterRentang('j.tanggal', dari, sampai);
  const kondisiLive = rentangLive.sql.length ? rentangLive.sql.join(' AND ') : '1 = 1';

  const [marketplace, live] = await Promise.all([
    query(
      `SELECT p.id_platform, SUM(p.total_harga) as total
       FROM pesanan p
       WHERE ${kondisiMarketplace}
       GROUP BY p.id_platform`,
      rentangMarketplace.params,
    ),
    query(
      `SELECT j.id_platform, SUM(l.total_penjualan) as total
       FROM laporan_live l
       JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
       WHERE ${kondisiLive}
       GROUP BY j.id_platform`,
      rentangLive.params,
    ),
  ]);

  const totalMarketplace = marketplace.reduce((sum, b) => sum + (Number(b.total) || 0), 0);
  const perPlatform = new Map();
  for (const b of marketplace) {
    perPlatform.set(Number(b.id_platform), {
      marketplace: Number(b.total) || 0,
    });
  }
  for (const b of live) {
    const id = Number(b.id_platform);
    const sekarang = perPlatform.get(id) || { marketplace: 0, live: 0 };
    sekarang.live = (Number(b.total) || 0);
    perPlatform.set(id, sekarang);
  }

  const platform = await query(
    `SELECT id_platform, nama_platform, jenis FROM platform WHERE status = 'aktif'`,
  );
  const totalKeseluruhan = [...perPlatform.values()].reduce(
    (sum, item) => sum + (item.marketplace || 0) + (item.live || 0),
    0,
  );

  const hasil = platform
    .map((p) => {
      const angka = perPlatform.get(Number(p.id_platform)) || { marketplace: 0, live: 0 };
      const total = (angka.marketplace || 0) + (angka.live || 0);
      return {
        id_platform: p.id_platform,
        nama_platform: p.nama_platform,
        jenis: p.jenis,
        marketplace: angka.marketplace || 0,
        live: angka.live || 0,
        total,
        persentase: bagianPersen(total, totalKeseluruhan),
      };
    })
    .filter((p) => p.total > 0)
    .sort((a, b) => b.total - a.total);

  return {
    data: hasil,
    total_marketplace: totalMarketplace,
    total_keseluruhan: totalKeseluruhan,
  };
}

/**
 * Detail produk terlaris: kategori, qty, omzet, pertumbuhan, dan platform utama
 * @returns {Promise<Object>}
 */
export async function detailProduk({ dari, sampai, limit = 10 } = {}) {
  const rentangMarketplace = filterRentang('p.tanggal_pesanan', dari, sampai);
  const kondisiMarketplace = ["p.status != 'dibatalkan'", ...rentangMarketplace.sql].join(' AND ');

  const produk = await query(
    `SELECT pr.id_produk, pr.kode_sku, pr.nama_produk,
            k.nama_kategori,
            COALESCE(SUM(dp.qty), 0) as total_terjual,
            COALESCE(SUM(dp.subtotal), 0) as total_penjualan
     FROM detail_pesanan dp
     JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
     JOIN produk pr ON pr.id_produk = dp.id_produk
     LEFT JOIN kategori_produk k ON k.id_kategori = pr.id_kategori
     WHERE ${kondisiMarketplace}
     GROUP BY pr.id_produk, pr.kode_sku, pr.nama_produk, k.nama_kategori
     ORDER BY total_terjual DESC
     LIMIT ?`,
    [...rentangMarketplace.params, limit],
  );

  // Platform dengan volume terbesar untuk tiap produk
  const platformProduk = await query(
    `SELECT dp.id_produk, pl.nama_platform, SUM(dp.qty) as qty
     FROM detail_pesanan dp
     JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
     JOIN platform pl ON pl.id_platform = p.id_platform
     WHERE ${kondisiMarketplace}
     GROUP BY dp.id_produk, pl.nama_platform
     ORDER BY dp.id_produk ASC, qty DESC`,
    rentangMarketplace.params,
  );
  const platformUtama = new Map();
  for (const b of platformProduk) {
    if (!platformUtama.has(Number(b.id_produk))) {
      platformUtama.set(Number(b.id_produk), b.nama_platform);
    }
  }

  // Pertumbuhan dibanding periode sebelumnya dengan panjang yang sama
  const sebelumnya = rentangSebelumnya(dari, sampai);
  let qtySebelumnya = new Map();
  if (sebelumnya.dari) {
    const lama = await gabunganPerProduk(sebelumnya.dari, sebelumnya.sampai);
    qtySebelumnya = lama;
  }

  const data = produk.map((p) => ({
    id_produk: p.id_produk,
    kode_sku: p.kode_sku,
    nama_produk: p.nama_produk,
    nama_kategori: p.nama_kategori || 'Tanpa Kategori',
    total_terjual: Number(p.total_terjual) || 0,
    total_penjualan: Number(p.total_penjualan) || 0,
    platform_utama: platformUtama.get(Number(p.id_produk)) || null,
    pertumbuhan: hitungGrowth(
      p.total_terjual,
      (qtySebelumnya.get(Number(p.id_produk)) || {}).qty,
    ),
  }));

  const rataPertumbuhan = data.length
    ? data.reduce((sum, p) => sum + (p.pertumbuhan ?? 0), 0) / data.length
    : 0;

  return {
    data,
    rata_pertumbuhan: Math.round(rataPertumbuhan * 10) / 10,
  };
}

/**
 * Produk dengan perputaran rendah: sedikit terjual dan sudah lama tidak laku
 * @returns {Promise<Array>}
 */
export async function produkLambat({ dari, sampai, limit = 6 } = {}) {
  const rentangMarketplace = filterRentang('p.tanggal_pesanan', dari, sampai);
  const kondisiMarketplace = ["p.status != 'dibatalkan'", ...rentangMarketplace.sql].join(' AND ');

  const baris = await query(
    `SELECT pr.id_produk, pr.nama_produk, pr.stok,
            COALESCE(q.qty_terjual, 0) as qty_terjual,
            COALESCE(t.terakhir_terjual, lt.terakhir_terjual) as terakhir_terjual
     FROM produk pr
     LEFT JOIN (
       SELECT dp.id_produk, SUM(dp.qty) as qty_terjual
       FROM detail_pesanan dp
       JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
       WHERE ${kondisiMarketplace}
       GROUP BY dp.id_produk
     ) q ON q.id_produk = pr.id_produk
     LEFT JOIN (
       SELECT dp.id_produk, MAX(p.tanggal_pesanan) as terakhir_terjual
       FROM detail_pesanan dp
       JOIN pesanan p ON p.id_pesanan = dp.id_pesanan
       WHERE p.status != 'dibatalkan'
       GROUP BY dp.id_produk
     ) t ON t.id_produk = pr.id_produk
     LEFT JOIN (
       SELECT dpl.produk_id as id_produk, MAX(j.tanggal) as terakhir_terjual
       FROM detail_produk_live dpl
       JOIN laporan_live l ON l.id_laporan = dpl.laporan_live_id
       JOIN jadwal_live j ON j.id_jadwal = l.id_jadwal
       GROUP BY dpl.produk_id
     ) lt ON lt.id_produk = pr.id_produk
     WHERE pr.status = 'aktif' AND pr.stok > 0
     ORDER BY COALESCE(t.terakhir_terjual, lt.terakhir_terjual) ASC, qty_terjual ASC
     LIMIT ?`,
    [...rentangMarketplace.params, limit],
  );

  const acuan = sampai || keTanggalSekarang();
  return baris.map((b) => {
    const hari = hariSejak(b.terakhir_terjual, acuan);
    return {
      id_produk: b.id_produk,
      nama_produk: b.nama_produk,
      stok: Number(b.stok) || 0,
      qty_terjual: Number(b.qty_terjual) || 0,
      terakhir_terjual: b.terakhir_terjual,
      hari,
      label: labelPerlamatan(hari),
    };
  });
}

/**
 * Tanggal hari ini dalam format YYYY-MM-DD
 * @returns {string}
 */
function keTanggalSekarang() {
  const d = new Date();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${bulan}-${hari}`;
}

/**
 * Detail kategori: jumlah produk, qty, omzet, dan pertumbuhan
 * @returns {Promise<Array>}
 */
export async function detailKategori({ dari, sampai } = {}) {
  const rentangMarketplace = filterRentang('p.tanggal_pesanan', dari, sampai);
  const kondisiMarketplace = ["p.status != 'dibatalkan'", ...rentangMarketplace.sql].join(' AND ');

  const kategori = await query(
    `SELECT k.id_kategori, k.nama_kategori,
            COUNT(DISTINCT pr.id_produk) as jumlah_produk,
            COALESCE(SUM(CASE WHEN p.id_pesanan IS NOT NULL THEN dp.qty ELSE 0 END), 0) as total_terjual,
            COALESCE(SUM(CASE WHEN p.id_pesanan IS NOT NULL THEN dp.subtotal ELSE 0 END), 0) as total_penjualan
     FROM kategori_produk k
     LEFT JOIN produk pr ON pr.id_kategori = k.id_kategori AND pr.status = 'aktif'
     LEFT JOIN detail_pesanan dp ON dp.id_produk = pr.id_produk
     LEFT JOIN pesanan p ON p.id_pesanan = dp.id_pesanan AND ${kondisiMarketplace}
     GROUP BY k.id_kategori, k.nama_kategori
     HAVING total_penjualan > 0
     ORDER BY total_penjualan DESC`,
    rentangMarketplace.params,
  );

  const sebelumnya = rentangSebelumnya(dari, sampai);
  const lama = sebelumnya.dari ? await gabunganPerKategori(sebelumnya.dari, sebelumnya.sampai) : new Map();

  const totalOmzet = kategori.reduce((sum, k) => sum + (Number(k.total_penjualan) || 0), 0);

  return kategori.map((k) => ({
    id_kategori: k.id_kategori,
    nama_kategori: k.nama_kategori,
    jumlah_produk: Number(k.jumlah_produk) || 0,
    total_terjual: Number(k.total_terjual) || 0,
    total_penjualan: Number(k.total_penjualan) || 0,
    persentase: bagianPersen(k.total_penjualan, totalOmzet),
    pertumbuhan: hitungGrowth(k.total_penjualan, (lama.get(Number(k.id_kategori)) || {}).revenue),
  }));
}

/**
 * Gabungan penjualan per kategori (marketplace + live)
 * @returns {Promise<Map<number, {qty: number, revenue: number}>>}
 */
async function gabunganPerKategori(dari, sampai) {
  const [marketplace, live] = await Promise.all([
    marketplacePerKategori(dari, sampai),
    livePerKategori(dari, sampai),
  ]);
  const hasil = new Map();
  for (const b of [...marketplace, ...live]) {
    const id = Number(b.id_kategori);
    const sekarang = hasil.get(id) || { qty: 0, revenue: 0 };
    sekarang.qty += Number(b.qty) || 0;
    sekarang.revenue += Number(b.revenue) || 0;
    hasil.set(id, sekarang);
  }
  return hasil;
}

/**
 * Data pendukung insight: perbandingan periode terpilih dengan periode sebelumnya.
 * Bila periode tidak diisi, dibandingkan bulan terakhir yang ada transaksi
 * dengan bulan sebelumnya.
 * @param {Object} options
 * @param {string} [options.dari] - Tanggal mulai periode (YYYY-MM-DD)
 * @param {string} [options.sampai] - Tanggal akhir periode (YYYY-MM-DD)
 * @returns {Promise<Object>}
 */
export async function dataInsight({ dari, sampai } = {}) {
  let periodeIni;
  let periodeLalu;

  if (dari && sampai) {
    // Periode terpilih dibandingkan periode sebelumnya dengan panjang yang sama
    periodeIni = { dari, sampai };
    periodeLalu = rentangSebelumnya(dari, sampai);
  } else {
    // Jangkar analisis adalah tanggal transaksi terakhir yang tersedia,
    // supaya insight tetap bermakna ketika data terbaru belum sampai hari ini.
    const [terakhir] = await query(
      `SELECT GREATEST(
                (SELECT MAX(tanggal_pesanan) FROM pesanan WHERE status != 'dibatalkan'),
                (SELECT MAX(tanggal) FROM jadwal_live)
              ) as terakhir`,
    );
    const jangkar = String(terakhir?.terakhir || '').slice(0, 10);
    const acuan = jangkar || keTanggalSekarang();

    // Bandingkan marketplace pada bulan terakhir yang punya transaksi
    const [terakhirPesanan] = await query(
      `SELECT MAX(tanggal_pesanan) as terakhir FROM pesanan WHERE status != 'dibatalkan'`,
    );
    const jangkarPesanan = String(terakhirPesanan?.terakhir || '').slice(0, 10) || acuan;

    const bulanIniMulai = new Date(`${jangkarPesanan.slice(0, 7)}-01T00:00:00Z`);
    const bulanLaluMulai = new Date(Date.UTC(
      bulanIniMulai.getUTCFullYear(),
      bulanIniMulai.getUTCMonth() - 1,
      1,
    ));
    const bulanLaluAkhir = new Date(bulanIniMulai.getTime() - 86400000);

    periodeIni = {
      dari: keTanggalBulan(bulanIniMulai),
      sampai: jangkarPesanan,
    };
    periodeLalu = {
      dari: keTanggalBulan(bulanLaluMulai),
      sampai: keTanggal(bulanLaluAkhir),
    };
  }

  const [produkIni, produkLalu, kategoriIni, kategoriLalu, platform, platformLalu, jam] = await Promise.all([
    gabunganPerProduk(periodeIni.dari, periodeIni.sampai),
    gabunganPerProduk(periodeLalu.dari, periodeLalu.sampai),
    gabunganPerKategori(periodeIni.dari, periodeIni.sampai),
    gabunganPerKategori(periodeLalu.dari, periodeLalu.sampai),
    detailPlatform({ dari: periodeIni.dari, sampai: periodeIni.sampai }),
    detailPlatform({ dari: periodeLalu.dari, sampai: periodeLalu.sampai }),
    penjualanPerJam(periodeIni.dari, periodeIni.sampai),
  ]);

  const namaProduk = await query(
    `SELECT id_produk, nama_produk FROM produk`,
  );
  const mapNama = new Map(namaProduk.map((p) => [Number(p.id_produk), p.nama_produk]));

  const produk = [...produkIni.entries()]
    .map(([id, nilai]) => ({
      id_produk: id,
      nama_produk: mapNama.get(id) || `Produk ${id}`,
      qty: nilai.qty,
      pertumbuhan: hitungGrowth(nilai.qty, (produkLalu.get(id) || {}).qty || 0),
    }))
    .filter((p) => p.pertumbuhan !== null)
    .sort((a, b) => b.pertumbuhan - a.pertumbuhan)
    .slice(0, 5);

  const namaKategori = await query(`SELECT id_kategori, nama_kategori FROM kategori_produk`);
  const mapKategori = new Map(namaKategori.map((k) => [Number(k.id_kategori), k.nama_kategori]));

  const kategori = [...kategoriIni.entries()]
    .map(([id, nilai]) => ({
      id_kategori: id,
      nama_kategori: mapKategori.get(id) || `Kategori ${id}`,
      omzet: nilai.revenue,
      pertumbuhan: hitungGrowth(nilai.revenue, (kategoriLalu.get(id) || {}).revenue || 0),
    }))
    .filter((k) => k.pertumbuhan !== null)
    .sort((a, b) => b.pertumbuhan - a.pertumbuhan)
    .slice(0, 5);

  const platformMarketplace = platform.data.filter((p) => p.marketplace > 0);
  const totalMarketplace = platformMarketplace.reduce((sum, p) => sum + p.marketplace, 0);
  const marketplaceLalu = new Map(
    platformLalu.data.map((p) => [Number(p.id_platform), p.marketplace]),
  );

  return {
    produk,
    kategori,
    platform: platformMarketplace.map((p) => ({
      ...p,
      persentase: bagianPersen(p.marketplace, totalMarketplace),
      pertumbuhan: hitungGrowth(p.marketplace, marketplaceLalu.get(Number(p.id_platform)) || 0),
    })),
    jam,
    periode_banding: periodeIni,
  };
}

/**
 * Ubah tanggal menjadi awal bulan (YYYY-MM-01)
 * @param {Date} date
 * @returns {string}
 */
function keTanggalBulan(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

/**
 * Ringkasan analisis penjualan untuk tab Ringkasan
 * @returns {Promise<Object>}
 */
export async function ringkasanPenjualan({ dari, sampai } = {}) {
  const [ringkasan, tren, mingguan, insight] = await Promise.all([
    getRingkasanStatistik({ dari, sampai }),
    trenBulanan(7, { dari, sampai }),
    perbandinganMingguan({ dari, sampai }),
    dataInsight({ dari, sampai }),
  ]);

  return {
    ringkasan,
    tren_bulanan: tren,
    perbandingan_mingguan: mingguan,
    insight,
  };
}

/**
 * Ringkasan karakteristik pelanggan per segmen RFM
 * @param {Object} options
 * @param {number} options.id_run - Run analisis
 * @returns {Promise<Object>}
 */
export async function ringkasanPelanggan({ id_run } = {}) {
  if (!id_run) {
    return { data: [], ringkasan: null };
  }

  const agregat = await query(
    `SELECT s.segmen,
            COUNT(*) as jumlah_pelanggan,
            AVG(s.recency) as rata_recency,
            AVG(s.frequency) as rata_frequency,
            AVG(s.monetary) as rata_monetary,
            SUM(s.frequency) as total_transaksi,
            SUM(s.monetary) as total_monetary,
            AVG(s.skor_r) as rata_skor_r,
            AVG(s.skor_f) as rata_skor_f,
            AVG(s.skor_m) as rata_skor_m
     FROM segmentasi_rfm s
     WHERE s.id_run = ?
     GROUP BY s.segmen`,
    [id_run],
  );

  const platformSegmen = await query(
    `SELECT s.segmen, pl.nama_platform, COUNT(*) as jumlah
     FROM segmentasi_rfm s
     JOIN pesanan p ON p.id_pelanggan = s.id_pelanggan AND p.status != 'dibatalkan'
     JOIN platform pl ON pl.id_platform = p.id_platform
     WHERE s.id_run = ?
     GROUP BY s.segmen, pl.nama_platform`,
    [id_run],
  );

  const kotaSegmen = await query(
    `SELECT s.segmen, pl.kota, COUNT(DISTINCT pl.id_pelanggan) as jumlah
     FROM segmentasi_rfm s
     JOIN pelanggan pl ON pl.id_pelanggan = s.id_pelanggan
     WHERE s.id_run = ? AND pl.kota IS NOT NULL AND pl.kota <> ''
     GROUP BY s.segmen, pl.kota`,
    [id_run],
  );

  const platformFavorit = new Map();
  for (const b of platformSegmen) {
    const daftar = platformFavorit.get(b.segmen) || [];
    daftar.push({ label: b.nama_platform, nilai: Number(b.jumlah) || 0 });
    platformFavorit.set(b.segmen, daftar);
  }

  const kotaTerbanyak = new Map();
  for (const b of kotaSegmen) {
    const daftar = kotaTerbanyak.get(b.segmen) || [];
    daftar.push({ label: b.kota, nilai: Number(b.jumlah) || 0 });
    kotaTerbanyak.set(b.segmen, daftar);
  }

  const totalPelanggan = agregat.reduce((sum, a) => sum + (Number(a.jumlah_pelanggan) || 0), 0);
  const totalMonetary = agregat.reduce((sum, a) => sum + (Number(a.total_monetary) || 0), 0);
  const totalTransaksi = agregat.reduce((sum, a) => sum + (Number(a.total_transaksi) || 0), 0);

  const data = agregat
    .map((a) => {
      const totalMonetarySegmen = Number(a.total_monetary) || 0;
      const totalTransaksiSegmen = Number(a.total_transaksi) || 0;
      return {
        segmen: a.segmen,
        jumlah_pelanggan: Number(a.jumlah_pelanggan) || 0,
        persentase: bagianPersen(Number(a.jumlah_pelanggan) || 0, totalPelanggan),
        total_monetary: totalMonetarySegmen,
        rata_monetary: Number(a.rata_monetary) || 0,
        rata_recency: Math.round(Number(a.rata_recency) || 0),
        rata_frequency: Math.round((Number(a.rata_frequency) || 0) * 100) / 100,
        total_transaksi: totalTransaksiSegmen,
        nilai_per_order: totalTransaksiSegmen > 0 ? totalMonetarySegmen / totalTransaksiSegmen : 0,
        kontribusi_persen: bagianPersen(totalMonetarySegmen, totalMonetary),
        skor_kebaruan: Math.round((Number(a.rata_skor_r) || 0) * 10) / 10,
        skor_frekuensi: Math.round((Number(a.rata_skor_f) || 0) * 10) / 10,
        skor_nilai: Math.round((Number(a.rata_skor_m) || 0) * 10) / 10,
        platform_favorit: ambilTeratas(platformFavorit.get(a.segmen)),
        kota_terbanyak: ambilTeratas(kotaTerbanyak.get(a.segmen)),
      };
    })
    .sort((a, b) => b.jumlah_pelanggan - a.jumlah_pelanggan);

  return {
    data,
    ringkasan: {
      total_pelanggan: totalPelanggan,
      total_monetary: totalMonetary,
      total_transaksi: totalTransaksi,
      rata_belanja: totalPelanggan > 0 ? totalMonetary / totalPelanggan : 0,
      rata_transaksi: totalPelanggan > 0 ? totalTransaksi / totalPelanggan : 0,
    },
  };
}
