// Routes jadwal live
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  getDaftarJadwal,
  getDetailJadwal,
  buatJadwal,
  buatJadwalBatch,
  ubahStatusJadwal,
} from '../services/laporanLive.service.js';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  tanggal_dari: z.string().optional(),
  tanggal_sampai: z.string().optional(),
  id_host: z.coerce.number().int().positive().optional(),
  id_platform: z.coerce.number().int().positive().optional(),
  status: z.enum(['terjadwal', 'berlangsung', 'selesai', 'dibatalkan']).optional(),
  range: z.enum(['hari-ini', 'minggu-ini']).optional(),
});

const createJadwalSchema = z.object({
  id_host: z.number().int().positive('Host tidak valid'),
  id_platform: z.number().int().positive('ID platform tidak valid'),
  judul: z.string().min(1, 'Judul wajib diisi').max(150),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
  jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
  jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
});

const createJadwalBatchSchema = z.object({
  bulan: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format bulan YYYY-MM'),
  shift: z.array(z.object({
    id_host: z.number().int().positive('Host tidak valid'),
    id_platform: z.number().int().positive('ID platform tidak valid'),
    judul: z.string().trim().min(1, 'Judul wajib diisi').max(150),
    hari: z.number().int().min(1).max(7),
    jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
    jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
  })).min(1, 'Tambahkan minimal satu pola shift').max(100, 'Maksimal 100 pola shift'),
});

const updateStatusSchema = z.object({
  status: z.enum(['berlangsung', 'selesai', 'dibatalkan'], {
    errorMap: () => ({ message: 'Status tidak valid' }),
  }),
});

/**
 * GET /api/jadwal-live
 * Daftar jadwal live dengan filter
 * - Leader: melihat semua
 * - Host: hanya miliknya
 */
router.get('/', authenticate, authorize('leader', 'host'), asyncHandler(async (req, res) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) {
    const details = result.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const data = await getDaftarJadwal(result.data, req.user);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/jadwal-live/:id
 * Detail jadwal live
 * - Leader: bisa melihat semua
 * - Host: hanya miliknya (404 jika milik orang lain)
 */
router.get('/:id_jadwal', authenticate, authorize('leader', 'host'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_jadwal);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const jadwal = await getDetailJadwal(id, req.user);

  if (!jadwal) {
    throw HttpError.notFound('Jadwal');
  }

  res.json({ data: jadwal });
}));

/**
 * POST /api/jadwal-live
 * Buat jadwal live baru
 * - Hanya Leader; jadwal ditugaskan kepada Host yang dipilih
 */
router.post('/', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const valid = createJadwalSchema.safeParse(req.body);

  if (!valid.success) {
    const details = valid.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const result = await buatJadwal({
    id_host: valid.data.id_host,
    id_platform: valid.data.id_platform,
    judul: valid.data.judul,
    tanggal: valid.data.tanggal,
    jam_mulai: valid.data.jam_mulai,
    jam_selesai: valid.data.jam_selesai,
  });

  res.status(201).json({
    data: result,
    message: 'Jadwal live berhasil dibuat',
  });
}));

/** POST /api/jadwal-live/batch - buat jadwal berulang mingguan selama satu bulan */
router.post('/batch', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const valid = createJadwalBatchSchema.safeParse(req.body);
  if (!valid.success) {
    throw HttpError.badRequest('Validasi gagal', valid.error.errors.map(e => ({ field: e.path.join('.'), message: e.message })));
  }
  const result = await buatJadwalBatch(valid.data);
  res.status(201).json({ data: result, message: `${result.jumlah_dibuat} jadwal live berhasil dibuat` });
}));

/**
 * PATCH /api/jadwal-live/:id/status
 * Ubah status jadwal live
 * - Hanya Leader
 * - terjadwal -> berlangsung / dibatalkan
 * - berlangsung -> selesai / dibatalkan
 */
router.patch('/:id_jadwal/status', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_jadwal);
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

  const result = await ubahStatusJadwal({
    id_jadwal: id,
    status_baru: valid.data.status,
    id_user: req.user.id_user,
    role: req.user.role,
  });

  res.json({
    data: result,
    message: `Status jadwal berhasil diubah menjadi '${valid.data.status}'`,
  });
}));

export default router;
