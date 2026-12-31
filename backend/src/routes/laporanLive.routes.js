// Routes laporan live
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  getSesiBelumDilaporkan,
  getDaftarLaporan,
  getDetailLaporan,
  getRingkasanLaporan,
  hapusLaporan,
  buatLaporan,
  ubahLaporan,
} from '../services/laporanLive.service.js';
import { z } from 'zod';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  id_host: z.coerce.number().int().positive().optional(),
  search: z.string().optional(),
  tanggal_dari: z.string().optional(),
  tanggal_sampai: z.string().optional(),
  id_platform: z.coerce.number().int().positive().optional(),
  status: z.enum(['terjadwal','berlangsung','selesai','dibatalkan']).optional(),
});

const createLaporanSchema = z.object({
  id_jadwal: z.number().int().positive('ID jadwal tidak valid'),
  views: z.number().int().min(0).default(0),
  total_orders: z.number().int().min(0).default(0),
  peak_viewers: z.number().int().min(0).nullable().optional(),
  product_clicks: z.number().int().min(0).nullable().optional(),
  catatan: z.string().max(5000).nullable().optional(),
  kendala: z.string().max(5000).nullable().optional(),
  catatan_performa: z.string().max(5000).nullable().optional(),
  details: z.array(z.object({ produk_id:z.number().int().positive(), qty_terjual:z.number().int().positive(), harga_jual:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/) })).max(100).default([]),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
  produk_terjual: z.number().int().min(0).default(0),
  total_penjualan: z.number().min(0).default(0),
});

const updateLaporanSchema = z.object({
  views: z.number().int().min(0).optional(),
  total_orders: z.number().int().min(0).optional(),
  likes: z.number().int().min(0).optional(),
  comments: z.number().int().min(0).optional(),
  shares: z.number().int().min(0).optional(),
  produk_terjual: z.number().int().min(0).optional(),
  total_penjualan: z.number().min(0).optional(),
  peak_viewers: z.number().int().min(0).nullable().optional(),
  product_clicks: z.number().int().min(0).nullable().optional(),
  catatan: z.string().max(5000).nullable().optional(),
  kendala: z.string().max(5000).nullable().optional(),
  catatan_performa: z.string().max(5000).nullable().optional(),
  details: z.array(z.object({ produk_id:z.number().int().positive(), qty_terjual:z.number().int().positive(), harga_jual:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/) })).max(100).optional(),
});

router.get('/ringkasan', authenticate, authorize('leader','host','admin_operasional'), asyncHandler(async (req,res) => {
  res.json({ data: await getRingkasanLaporan(req.user) });
}));

/**
 * GET /api/laporan-live
 * Daftar laporan live
 * - Leader: semua laporan
 * - Host: hanya miliknya
 */
router.get('/', authenticate, authorize('leader', 'host', 'admin_operasional'), asyncHandler(async (req, res) => {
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
router.get('/:id_laporan', authenticate, authorize('leader', 'host', 'admin_operasional'), asyncHandler(async (req, res) => {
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
    ...valid.data,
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
router.put('/:id_laporan', authenticate, authorize('host','leader','admin_operasional'), asyncHandler(async (req, res) => {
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
    role: req.user.role,
    ...valid.data,
  });

  res.json({
    data: result,
    message: 'Laporan live berhasil diperbarui',
  });
}));

router.delete('/:id_laporan', authenticate, authorize('host','leader','admin_operasional'), asyncHandler(async (req,res) => {
  const id = Number(req.params.id_laporan);
  if (!Number.isInteger(id) || id < 1) throw HttpError.badRequest('ID tidak valid');
  await hapusLaporan({ id_laporan:id, id_user:req.user.id_user, role:req.user.role });
  res.json({ data:{ id_laporan:id }, message:'Laporan live berhasil dihapus' });
}));

export default router;
