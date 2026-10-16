// Routes stok
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ubahStokSchema } from '../utils/schemas/stok.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  ubahStok,
  getDaftarStok,
  getRingkasanStok,
  getRiwayatStok,
} from '../services/stok.service.js';
import { z } from 'zod';

const router = Router();

// Schema untuk query params
const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  search: z.string().optional(),
  status: z.enum(['habis', 'menipis', 'aman']).optional(),
  id_kategori: z.coerce.number().int().positive().optional(),
});

const riwayatQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  id_produk: z.coerce.number().int().positive().optional(),
  tipe: z.enum(['masuk', 'keluar', 'penyesuaian']).optional(),
  tanggal_dari: z.string().optional(),
  tanggal_sampai: z.string().optional(),
});

/**
 * GET /api/stok
 * Daftar stok produk dengan filter dan paginasi
 * Akses: leader, admin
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

  const { page, limit, search, status, id_kategori } = result.data;
  const data = await getDaftarStok({ page, limit, search, status, id_kategori });

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/stok/ringkasan
 * Ringkasan stok keseluruhan
 * Akses: leader, admin
 */
router.get('/ringkasan', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const ringkasan = await getRingkasanStok();
  res.json({ data: ringkasan });
}));

/**
 * GET /api/stok/riwayat
 * Riwayat perubahan stok
 * Akses: leader, admin
 */
router.get('/riwayat', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const result = riwayatQuerySchema.safeParse(req.query);
  if (!result.success) {
    const details = result.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const data = await getRiwayatStok(result.data);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * POST /api/stok/masuk
 * Tambah stok produk
 * Akses: admin
 */
router.post('/masuk', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const valid = ubahStokSchema.safeParse({
    ...req.body,
    tipe: 'masuk',
  });

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await ubahStok({
    id_produk: valid.data.id_produk,
    id_user: req.user.id_user,
    tipe: 'masuk',
    jumlah: valid.data.jumlah,
    keterangan: valid.data.keterangan || 'Penambahan stok',
  });

  res.status(201).json({
    data: result,
    message: 'Stok berhasil ditambahkan',
  });
}));

/**
 * POST /api/stok/keluar
 * Kurangi stok produk
 * Akses: admin
 */
router.post('/keluar', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const valid = ubahStokSchema.safeParse({
    ...req.body,
    tipe: 'keluar',
  });

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await ubahStok({
    id_produk: valid.data.id_produk,
    id_user: req.user.id_user,
    tipe: 'keluar',
    jumlah: valid.data.jumlah,
    keterangan: valid.data.keterangan || 'Pengurangan stok',
  });

  res.json({
    data: result,
    message: 'Stok berhasil dikurangi',
  });
}));

/**
 * POST /api/stok/penyesuaian
 * Sesuaikan stok produk ke nilai tertentu
 * Akses: admin
 */
router.post('/penyesuaian', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const valid = ubahStokSchema.safeParse({
    ...req.body,
    tipe: 'penyesuaian',
  });

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  // Validasi tambahan: keterangan wajib untuk penyesuaian
  if (!valid.data.keterangan) {
    throw HttpError.badRequest('Keterangan wajib untuk penyesuaian stok');
  }

  const result = await ubahStok({
    id_produk: valid.data.id_produk,
    id_user: req.user.id_user,
    tipe: 'penyesuaian',
    jumlah: valid.data.jumlah,
    keterangan: valid.data.keterangan,
  });

  res.json({
    data: result,
    message: 'Stok berhasil disesuaikan',
  });
}));

export default router;
