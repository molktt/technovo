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
  getRekomendasi,
} from '../services/analisis/analisis.service.js';
import { produkTerlaris, performaLive } from '../services/statistik.service.js';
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
    paksa_hitung_rfm: z.boolean().optional(),
    filter_outlier: z.boolean().optional(),
  });

  const valid = bodySchema.safeParse(req.body || {});
  if (!valid.success) {
    throw HttpError.badRequest('Validasi gagal', {
      details: valid.error.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    });
  }

  const result = await jalankanAnalisis(valid.data);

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
  const { id_run, segmen } = req.query;

  const result = await getRFM({
    id_run: id_run ? parseInt(id_run) : null,
    segmen: segmen || null,
  });

  res.json({ data: result });
}));

/**
 * GET /api/analisis/aturan
 * Aturan asosiasi
 * Akses: leader
 */
router.get('/aturan', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_run, segmen, min_lift } = req.query;

  const rules = await getAturan({
    id_run: id_run ? parseInt(id_run) : null,
    segmen: segmen || null,
    min_lift: min_lift ? parseFloat(min_lift) : null,
  });

  res.json({ data: rules });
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
 * Performa live
 * Akses: leader
 */
router.get('/performa-live', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { dari, sampai } = req.query;

  const data = await performaLive({
    dari: dari || null,
    sampai: sampai || null,
  });

  res.json({ data });
}));

/**
 * GET /api/analisis/penjualan
 * Analisis penjualan
 * Akses: leader
 */
router.get('/penjualan', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { dimensi = 'ringkasan', dari, sampai } = req.query;

  if (dimensi === 'ringkasan') {
    // Gunakan statistik service
    const { getRingkasanStatistik, trenBulanan, perbandinganMingguan } = await import('../services/statistik.service.js');

    const ringkasan = await getRingkasanStatistik({ dari, sampai });
    const tren = await trenBulanan(7, { dari, sampai });
    const mingguan = await perbandinganMingguan();

    res.json({
      data: {
        ringkasan,
        tren_bulanan: tren,
        perbandingan_mingguan: mingguan,
      },
    });
  } else if (dimensi === 'produk') {
    const data = await produkTerlaris({ dari, sampai, limit: 50 });
    res.json({ data });
  } else if (dimensi === 'platform') {
    // Agregasi per platform
    const { query } = await import('../config/db.js');
    const platformData = await query(`
      SELECT pl.id_platform, pl.nama_platform, pl.jenis,
             COUNT(DISTINCT p.id_pesanan) as jumlah_pesanan,
             COALESCE(SUM(p.total_harga), 0) as total_penjualan
      FROM platform pl
      LEFT JOIN pesanan p ON pl.id_platform = p.id_platform
        AND p.status != 'dibatalkan'
        ${dari ? 'AND p.tanggal_pesanan >= ?' : ''}
        ${sampai ? 'AND p.tanggal_pesanan <= ?' : ''}
      WHERE pl.status = 'aktif'
      GROUP BY pl.id_platform, pl.nama_platform, pl.jenis
      ORDER BY total_penjualan DESC
    `, [dari, sampai].filter(Boolean));

    res.json({ data: platformData });
  } else if (dimensi === 'kategori') {
    const { query } = await import('../config/db.js');
    const kategoriData = await query(`
      SELECT k.id_kategori, k.nama_kategori,
             COUNT(DISTINCT dp.id_produk) as jumlah_produk,
             COALESCE(SUM(dp.subtotal), 0) as total_penjualan
      FROM kategori_produk k
      LEFT JOIN produk p ON k.id_kategori = p.id_kategori
      LEFT JOIN detail_pesanan dp ON p.id_produk = dp.id_produk
      LEFT JOIN pesanan pes ON dp.id_pesanan = pes.id_pesanan
        AND pes.status != 'dibatalkan'
        ${dari ? 'AND pes.tanggal_pesanan >= ?' : ''}
        ${sampai ? 'AND pes.tanggal_pesanan <= ?' : ''}
      WHERE p.status = 'aktif'
      GROUP BY k.id_kategori, k.nama_kategori
      ORDER BY total_penjualan DESC
    `, [dari, sampai].filter(Boolean));

    res.json({ data: kategoriData });
  } else {
    throw HttpError.badRequest('Dimensi tidak valid. Gunakan: ringkasan, produk, platform, kategori');
  }
}));

export default router;
