// Routes pesanan marketplace
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  buatPesanan,
  ubahStatusPesanan,
  getDaftarPesanan,
  getDetailPesanan,
  TRANSISI_STATUS,
  STATUS_PESANAN,
} from '../services/pesanan.service.js';
import { z } from 'zod';

const router = Router();

// Schema untuk query params
const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  search: z.string().optional(),
  status: z.enum(['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan']).optional(),
  id_platform: z.coerce.number().int().positive().optional(),
  id_pelanggan: z.coerce.number().int().positive().optional(),
  tanggal_dari: z.string().optional(),
  tanggal_sampai: z.string().optional(),
});

// Schema untuk create pesanan
const createPesananSchema = z.object({
  id_pelanggan: z.number().int().positive('ID pelanggan tidak valid'),
  id_platform: z.number().int().positive('ID platform tidak valid'),
  tanggal_pesanan: z.string().optional(),
  no_pesanan: z.string().optional(),
  items: z.array(z.object({
    id_produk: z.number().int().positive('ID produk tidak valid'),
    qty: z.number().int().positive('Qty harus positif'),
    harga_satuan: z.number().positive('Harga harus positif').optional(),
  })).min(1, 'Minimal 1 item'),
  id_laporan_live: z.preprocess(value => value == null || value === '' ? undefined : Number(value), z.number().int().positive().optional()),
  potong_stok: z.boolean().optional().default(true),
});

// Schema untuk update status
const updateStatusSchema = z.object({
  status: z.enum(['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'], {
    errorMap: () => ({ message: 'Status tidak valid' }),
  }),
  kembalikan_stok: z.boolean().optional().default(true),
});

/**
 * GET /api/pesanan
 * Daftar pesanan dengan filter dan paginasi
 * Akses: leader, admin (baca saja)
 */
router.get('/', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const result = listQuerySchema.safeParse(req.query);
  if (!result.success) {
    const details = result.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const data = await getDaftarPesanan(result.data);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/pesanan/:id
 * Detail pesanan lengkap dengan item
 * Akses: leader, admin (baca saja)
 */
router.get('/:id_pesanan', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_pesanan);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const pesanan = await getDetailPesanan(id);

  if (!pesanan) {
    throw HttpError.notFound('Pesanan');
  }

  res.json({ data: pesanan });
}));

/**
 * GET /api/pesanan/status/list
 * Daftar status pesanan yang valid
 * Akses: leader, admin
 */
router.get('/status/list', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  res.json({
    data: {
      status_list: STATUS_PESANAN,
      transisi: TRANSISI_STATUS,
    },
  });
}));

/**
 * POST /api/pesanan
 * Buat pesanan baru
 * Akses: admin saja (membuat pesanan)
 */
router.post('/', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const valid = createPesananSchema.safeParse(req.body);

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await buatPesanan({
    id_pelanggan: valid.data.id_pelanggan,
    id_platform: valid.data.id_platform,
    tanggal_pesanan: valid.data.tanggal_pesanan,
    no_pesanan: valid.data.no_pesanan,
    items: valid.data.items,
    id_laporan_live: valid.data.id_laporan_live,
    id_user: req.user.id_user,
    potongStok: valid.data.potong_stok,
  });

  res.status(201).json({
    data: result,
    message: 'Pesanan berhasil dibuat',
  });
}));

/**
 * PATCH /api/pesanan/:id/status
 * Ubah status pesanan
 * Akses: admin saja
 */
router.patch('/:id_pesanan/status', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_pesanan);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const valid = updateStatusSchema.safeParse(req.body);

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await ubahStatusPesanan({
    id_pesanan: id,
    status: valid.data.status,
    kembalikan_stok: valid.data.kembalikan_stok,
    id_user: req.user.id_user,
  });

  res.json({
    data: result,
    message: `Status pesanan berhasil diubah menjadi '${valid.data.status}'`,
  });
}));

export default router;
