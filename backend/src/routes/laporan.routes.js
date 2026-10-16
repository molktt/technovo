// Routes laporan - laporan untuk leader
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getLaporanLive, getLaporanMarketplace } from '../services/laporan.service.js';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  dari: z.string().optional(),
  sampai: z.string().optional(),
  id_platform: z.coerce.number().int().positive().optional(),
});

/**
 * GET /api/laporan/live
 * Laporan live shopping untuk leader
 */
router.get('/live', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const data = await getLaporanLive(result.data);

  res.json({ data });
}));

/**
 * GET /api/laporan/marketplace
 * Laporan marketplace untuk leader
 */
router.get('/marketplace', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const data = await getLaporanMarketplace(result.data);

  res.json({ data });
}));

export default router;
