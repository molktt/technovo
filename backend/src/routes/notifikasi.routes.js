// Routes notifikasi
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getNotifikasiUser, tandaiDibaca, tandaiSemuaDibaca } from '../services/notifikasi.service.js';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  belum_dibaca: z.enum(['true', 'false']).optional(),
});

/**
 * GET /api/notifikasi
 * Ambil notifikasi user yang login
 * Akses: semua role (milik sendiri)
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const { page, limit, belum_dibaca } = parsed.data;
  const hanyaBelumDibaca = belum_dibaca === 'true';

  const result = await getNotifikasiUser(req.user.id_user, {
    page,
    limit,
    hanyaBelumDibaca,
  });

  res.json({
    data: result.data,
    meta: result.meta,
  });
}));

/**
 * PATCH /api/notifikasi/:id_notifikasi/baca
 * Tandai satu notifikasi sebagai dibaca
 */
router.patch('/:id_notifikasi/baca', authenticate, asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_notifikasi);
  if (isNaN(id)) {
    return res.status(400).json({ message: 'ID tidak valid' });
  }

  await tandaiDibaca(id, req.user.id_user);
  res.json({ data: { message: 'Notifikasi ditandai dibaca' } });
}));

/**
 * PATCH /api/notifikasi/baca-semua
 * Tandai semua notifikasi sebagai dibaca
 */
router.patch('/baca-semua', authenticate, asyncHandler(async (req, res) => {
  await tandaiSemuaDibaca(req.user.id_user);
  res.json({ data: { message: 'Semua notifikasi ditandai dibaca' } });
}));

export default router;
