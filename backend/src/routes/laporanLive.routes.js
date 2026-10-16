// Routes laporan live
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  getSesiBelumDilaporkan,
  getDaftarLaporan,
  getDetailLaporan,
  buatLaporan,
  ubahLaporan,
} from '../services/laporanLive.service.js';
import { z } from 'zod';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  id_host: z.coerce.number().int().positive().optional(),
});

const createLaporanSchema = z.object({
  id_jadwal: z.number().int().positive('ID jadwal tidak valid'),
  views: z.number().int().min(0).default(0),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
  produk_terjual: z.number().int().min(0).default(0),
  total_penjualan: z.number().min(0).default(0),
});

const updateLaporanSchema = z.object({
  views: z.number().int().min(0).optional(),
  likes: z.number().int().min(0).optional(),
  comments: z.number().int().min(0).optional(),
  shares: z.number().int().min(0).optional(),
  produk_terjual: z.number().int().min(0).optional(),
  total_penjualan: z.number().min(0).optional(),
});

/**
 * GET /api/laporan-live
 * Daftar laporan live
 * - Leader: semua laporan
 * - Host: hanya miliknya
 */
router.get('/', authenticate, authorize('leader', 'host'), asyncHandler(async (req, res) => {
  const result = listQuerySchema.safeParse(req.query);
  if (!result.success) {
    const details = result.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const data = await getDaftarLaporan(result.data, req.user);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/laporan-live/sesi-belum-dilaporkan
 * Daftar sesi yang belum dilaporkan
 * - Hanya host (miliknya)
 */
router.get('/sesi-belum-dilaporkan', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const data = await getSesiBelumDilaporkan(req.user.id_user);

  res.json({
    data,
    meta: {
      total: data.length,
    },
  });
}));

/**
 * GET /api/laporan-live/:id
 * Detail laporan live
 * - Leader: semua
 * - Host: miliknya (404 jika bukan miliknya)
 */
router.get('/:id_laporan', authenticate, authorize('leader', 'host'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_laporan);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const laporan = await getDetailLaporan(id, req.user);

  if (!laporan) {
    throw HttpError.notFound('Laporan');
  }

  res.json({ data: laporan });
}));

/**
 * POST /api/laporan-live
 * Buat laporan live baru
 * - Hanya host
 */
router.post('/', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const valid = createLaporanSchema.safeParse(req.body);

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await buatLaporan({
    id_jadwal: valid.data.id_jadwal,
    views: valid.data.views,
    likes: valid.data.likes,
    comments: valid.data.comments,
    shares: valid.data.shares,
    produk_terjual: valid.data.produk_terjual,
    total_penjualan: valid.data.total_penjualan,
    id_user: req.user.id_user,
  });

  res.status(201).json({
    data: result,
    message: 'Laporan live berhasil dibuat',
  });
}));

/**
 * PUT /api/laporan-live/:id
 * Ubah laporan live
 * - Hanya host (miliknya)
 */
router.put('/:id_laporan', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_laporan);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const valid = updateLaporanSchema.safeParse(req.body);
  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await ubahLaporan({
    id_laporan: id,
    views: valid.data.views,
    likes: valid.data.likes,
    comments: valid.data.comments,
    shares: valid.data.shares,
    produk_terjual: valid.data.produk_terjual,
    total_penjualan: valid.data.total_penjualan,
    id_user: req.user.id_user,
  });

  res.json({
    data: result,
    message: 'Laporan live berhasil diperbarui',
  });
}));

export default router;
