// Routes bonus host
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  getDaftarBonus,
  getBonusHost,
  getDetailBonus,
  getRingkasanBonus,
} from '../services/bonus.service.js';
import { z } from 'zod';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  id_host: z.coerce.number().int().positive().optional(),
  periode: z.string().regex(/^\d{4}-\d{2}$/, 'Format periode YYYY-MM').optional(),
});

/**
 * GET /api/bonus
 * Daftar bonus host
 * - Leader: semua bonus dengan filter
 */
router.get('/', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const result = listQuerySchema.safeParse(req.query);
  if (!result.success) {
    const details = result.error.errors.map(e => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    throw HttpError.badRequest('Validasi gagal', details);
  }

  const data = await getDaftarBonus(result.data);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/bonus/ringkasan
 * Ringkasan bonus
 * - Leader: semua bonus
 */
router.get('/ringkasan', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const { id_host, periode } = req.query;

  const ringkasan = await getRingkasanBonus({ id_host, periode });

  res.json({ data: ringkasan });
}));

/**
 * GET /api/bonus/saya
 * Bonus saya (host)
 * - Host: bonus miliknya
 */
router.get('/saya', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const { page, limit, periode } = req.query;

  const parsed = listQuerySchema.safeParse({ page, limit, periode });
  if (!parsed.success) {
    throw HttpError.badRequest('Validasi gagal');
  }

  const data = await getBonusHost(req.user.id_user, parsed.data);

  res.json({
    data: data.data,
    meta: data.meta,
  });
}));

/**
 * GET /api/bonus/saya/ringkasan
 * Ringkasan bonus saya (host)
 */
router.get('/saya/ringkasan', authenticate, authorize('host'), asyncHandler(async (req, res) => {
  const { periode } = req.query;

  const ringkasan = await getRingkasanBonus({
    id_host: req.user.id_user,
    periode,
  });

  res.json({ data: ringkasan });
}));

/**
 * GET /api/bonus/:id
 * Detail bonus
 * - Leader: semua bonus
 * - Host: hanya bonus miliknya (404 jika bukan miliknya)
 */
router.get('/:id_bonus', authenticate, authorize('leader', 'host'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_bonus);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const bonus = await getDetailBonus(id);

  if (!bonus) {
    throw HttpError.notFound('Bonus');
  }

  // Host tidak bisa melihat bonus orang lain
  if (req.user.role === 'host' && bonus.id_host !== req.user.id_user) {
    throw HttpError.notFound('Bonus');
  }

  res.json({ data: bonus });
}));

export default router;
