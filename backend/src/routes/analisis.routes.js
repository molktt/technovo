// Routes analisis - API untuk analisis RFM dan Apriori
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  jalankanAnalisis,
  getDaftarRun,
  getDetailRun,
  getRFM,
  getAturan,
  getFrequentItemsets,
  getInfoRun,
  getRekomendasi,
} from '../services/analisis/analisis.service.js';
import { produkTerlaris, performaLive } from '../services/statistik.service.js';
import { getPusatRekomendasi } from '../services/analisis/pusatRekomendasi.service.js';
import { simpanStatus } from '../services/analisis/statusRekomendasi.service.js';
import env from '../config/env.js';
import {
  detailKategori,
  detailPlatform,
  detailProduk,
  penjualanPerJam,
  produkLambat,
  ringkasanPelanggan,
  ringkasanPenjualan,
} from '../services/analisis/penjualan.service.js';
import { keTanggalLokal, rentangBulan, validasiPeriodeTanggal } from '../services/analisis/penjualan.helpers.js';
import { z } from 'zod';

const router = Router();

/**
 * POST /api/analisis/run
 * Jalankan analisis RFM dan Apriori
 * Akses: leader
 */
router.post('/run', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const bodySchema = z.object({
    periode_mulai: z.string().optional(),
    periode_akhir: z.string().optional(),
    min_support: z.number().min(0).max(1).optional(),
    min_confidence: z.number().min(0).max(1).optional(),
    min_count: z.number().int().min(1).max(1000).optional(),
    paksa_hitung_rfm: z.boolean().optional(),
    filter_outlier: z.boolean().optional(),
    level: z.enum(['produk', 'jenis']).optional(),
  });

  const valid = bodySchema.safeParse(req.body || {});
  if (!valid.success) {
    throw HttpError.badRequest('Validasi gagal', {
      details: valid.error.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    });
  }

  const result = await jalankanAnalisis({ ...valid.data, id_user: req.user.id_user });

  res.status(201).json({ data: result });
}));

/**
 * GET /api/analisis/runs
 * Daftar run analisis
 * Akses: leader
 */
router.get('/runs', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;

  const result = await getDaftarRun({
    page: parseInt(page),
    limit: Math.min(parseInt(limit), 100),
  });

  res.json({ data: result.data, meta: result.meta });
}));

/**
 * GET /api/analisis/runs/:id
 * Detail run analisis
 * Akses: leader
 */
router.get('/runs/:id', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const detail = await getDetailRun(id);
  if (!detail) {
    throw HttpError.notFound('Run analisis');
  }

  res.json({ data: detail });
}));

/**
 * GET /api/analisis/rfm
 * Data RFM pelanggan
 * Akses: leader
 */
router.get('/rfm', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run, segmen, search, page = 1, limit = 20 } = req.query;

  const result = await getRFM({
    id_run: id_run ? parseInt(id_run) : null,
    segmen: segmen || null,
    search: search ? String(search).trim() : null,
    page: Math.max(1, parseInt(page) || 1),
    limit: Math.min(100, Math.max(1, parseInt(limit) || 20)),
  });

  res.json({ data: result.data, meta: result.meta, ringkasan: result.ringkasan });
}));

/**
 * GET /api/analisis/aturan
 * Aturan asosiasi
 * Akses: leader
 */
router.get('/aturan', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run, segmen, min_lift, page = 1, limit = 20 } = req.query;

  const result = await getAturan({
    id_run: id_run ? parseInt(id_run) : null,
    segmen: segmen || null,
    min_lift: min_lift !== undefined && min_lift !== '' ? parseFloat(min_lift) : null,
    page: Math.max(1, parseInt(page) || 1),
    limit: Math.min(100, Math.max(1, parseInt(limit) || 20)),
  });

  res.json({ data: result.data, meta: result.meta, ringkasan: result.ringkasan });
}));

/**
 * GET /api/analisis/itemset
 * Frequent itemset (himpunan produk yang sering muncul bersama)
 * Akses: leader
 */
router.get('/itemset', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run, limit = 10, level } = req.query;

  if (!id_run) {
    throw HttpError.badRequest('Parameter id_run wajib diisi');
  }
  // Tanpa level yang diminta, level mengikuti run yang dipilih
  if (level && !['produk', 'jenis'].includes(level)) {
    throw HttpError.badRequest('Level analisis harus produk atau jenis');
  }

  const result = await getFrequentItemsets({
    id_run: parseInt(id_run),
    limit: Math.min(50, Math.max(1, parseInt(limit) || 10)),
    level: level || null,
  });

  res.json({ data: result.data, meta: result.meta });
}));

/**
 * GET /api/analisis/rekomendasi
 * Rekomendasi
 * Akses: leader
 */
router.get('/rekomendasi', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run, jenis, prioritas, segmen } = req.query;

  const data = await getRekomendasi({
    id_run: id_run ? parseInt(id_run) : null,
    jenis: jenis || null,
    prioritas: prioritas || null,
    segmen: segmen || null,
  });

  res.json({ data });
}));

/**
 * GET /api/analisis/pusat-rekomendasi
 * Data tampilan Pusat Rekomendasi: daftar kartu rekomendasi, ringkasan
 * jumlah, dan penanda "sudah dijalankan".
 *
 * Tanpa id_run memakai run selesai terbaru, supaya halaman selalu
 * menampilkan hasil analisis terakhir tanpa perlu memilih run.
 * Akses: leader
 */
router.get('/pusat-rekomendasi', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run } = req.query;

  const data = await getPusatRekomendasi({
    id_run: id_run ? parseInt(id_run) : undefined,
    batas: {
      laptopRepeatMin: env.REK_LAPTOP_REPEAT_MIN,
      laptopRankTop: env.REK_LAPTOP_RANK_TOP,
      stokHariMaks: env.REK_STOK_HARI_MAKS,
      stokWindowHari: env.REK_STOK_WINDOW_HARI,
      trenTurunMin: env.REK_TREN_TURUN_MIN,
      slotMinSesi: env.REK_SLOT_MIN_SESI,
      slotTop: env.REK_SLOT_TOP,
    },
  });

  if (!data) {
    throw HttpError.notFound('Run analisis');
  }

  res.json({ data });
}));

/**
 * PATCH /api/analisis/pusat-rekomendasi/status
 * Tandai sebuah rekomendasi sebagai sudah dijalankan atau membatalkannya.
 *
 * Status disimpan pada tabel `status_rekomendasi` dengan kunci identitas
 * rekomendasi, sehingga tetap ada ketika analisis dijalankan ulang.
 * Akses: leader
 */
router.patch('/pusat-rekomendasi/status', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { kunci, jenis, judul, sudah_dijalankan = true } = req.body || {};

  if (!kunci || !jenis || !judul) {
    throw HttpError.badRequest('Parameter kunci, jenis, dan judul wajib diisi');
  }

  const data = await simpanStatus({
    kunci: String(kunci),
    jenis: String(jenis),
    judul: String(judul),
    sudah_dijalankan: Boolean(sudah_dijalankan),
  });

  res.json({ data });
}));

/**
 * GET /api/analisis/produk-terlaris
 * Produk terlaris
 * Akses: leader
 */
router.get('/produk-terlaris', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { dari, sampai, limit = 10 } = req.query;

  const data = await produkTerlaris({
    dari: dari || null,
    sampai: sampai || null,
    limit: Math.min(parseInt(limit), 50),
  });

  res.json({ data });
}));

/**
 * GET /api/analisis/performa-live
 * Performa live streaming: ringkasan, agregasi per hari, jam, platform,
 * slot terbaik, dan produk terlaris selama live.
 * Akses: leader
 */
router.get('/performa-live', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { dari, sampai, id_platform } = req.query;

  // Rentang tanggal harus berpasangan dan berurutan
  const periode = validasiPeriodeTanggal({ dari: dari || null, sampai: sampai || null });
  if (!periode.ok) {
    throw HttpError.badRequest(periode.message);
  }

  // Filter platform hanya boleh berupa angka
  let idPlatform = null;
  if (id_platform !== undefined && id_platform !== '') {
    idPlatform = parseInt(id_platform, 10);
    if (!Number.isInteger(idPlatform) || idPlatform <= 0) {
      throw HttpError.badRequest('Parameter id_platform harus berupa angka');
    }
  }

  const data = await performaLive({
    dari: periode.dari,
    sampai: periode.sampai,
    idPlatform,
  });

  res.json({ data });
}));

/**
 * GET /api/analisis/penjualan
 * Analisis penjualan untuk tab Ringkasan, Produk, Platform, Kategori, dan Pelanggan
 * Akses: leader
 */
router.get('/penjualan', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { dimensi = 'ringkasan', bulan, hari, id_run, limit } = req.query;

  // Periode tanggal: dari dan sampai harus diisi bersamaan dan berurutan
  const periode = validasiPeriodeTanggal({ dari: req.query.dari, sampai: req.query.sampai });
  if (!periode.ok) {
    throw HttpError.badRequest(periode.message);
  }
  let { dari, sampai } = periode;

  if (!dari || !sampai) {
    if (bulan) {
      const jumlahBulan = Number(bulan);
      if (![1, 3, 6, 7, 12].includes(jumlahBulan)) {
        throw HttpError.badRequest('Periode tidak valid. Gunakan: 1, 3, 6, 7, atau 12 bulan');
      }
      const rentang = rentangBulan(jumlahBulan);
      dari ||= rentang.dari;
      sampai ||= rentang.sampai;
    } else if (hari) {
      const jumlahHari = Number(hari);
      if (![7, 30, 90, 180, 365].includes(jumlahHari)) {
        throw HttpError.badRequest('Periode tidak valid. Gunakan: 7, 30, 90, 180, 365 hari');
      }
      const hariIni = new Date();
      const tanggalMulai = new Date(hariIni);
      tanggalMulai.setDate(tanggalMulai.getDate() - jumlahHari + 1);
      dari ||= keTanggalLokal(tanggalMulai);
      sampai ||= keTanggalLokal(hariIni);
    }
  }

  const opsi = { dari: dari || null, sampai: sampai || null };

  if (dimensi === 'ringkasan') {
    const data = await ringkasanPenjualan(opsi);
    res.json({ data });
    return;
  }

  if (dimensi === 'produk') {
    const data = await detailProduk({ ...opsi, limit: Math.min(parseInt(limit) || 10, 50) });
    res.json({ data: data.data, meta: { rata_pertumbuhan: data.rata_pertumbuhan } });
    return;
  }

  if (dimensi === 'lambat') {
    const data = await produkLambat({ ...opsi, limit: Math.min(parseInt(limit) || 6, 20) });
    res.json({ data });
    return;
  }

  if (dimensi === 'platform') {
    const hasil = await detailPlatform(opsi);
    res.json({ data: hasil.data, meta: { total_marketplace: hasil.total_marketplace, total_keseluruhan: hasil.total_keseluruhan } });
    return;
  }

  if (dimensi === 'jam') {
    const data = await penjualanPerJam(opsi.dari, opsi.sampai);
    res.json({ data });
    return;
  }

  if (dimensi === 'kategori') {
    const data = await detailKategori(opsi);
    res.json({ data });
    return;
  }

  if (dimensi === 'pelanggan') {
    if (!id_run) {
      throw HttpError.badRequest('Parameter id_run wajib diisi');
    }
    const hasil = await ringkasanPelanggan({ id_run: parseInt(id_run) });
    // Periode analisis dan jumlah transaksi dipakai, agar kartu ringkasan
    // RFM bisa dibandingkan dengan aturan asosiasi
    const periode = await getInfoRun(parseInt(id_run));
    res.json({ data: { segmen: hasil.data, ringkasan: hasil.ringkasan, periode } });
    return;
  }

  throw HttpError.badRequest('Dimensi tidak valid. Gunakan: ringkasan, produk, lambat, platform, jam, kategori, pelanggan');
}));

export default router;
