// Routes log aktivitas - log aktivitas untuk leader
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { query } from '../config/db.js';
import { z } from 'zod';

const router = Router();

const querySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
  id_user: z.coerce.number().int().positive().optional(),
  aksi: z.string().optional(),
  modul: z.string().optional(),
  dari: z.string().optional(),
  sampai: z.string().optional(),
});

/**
 * GET /api/log-aktivitas
 * Log aktivitas untuk leader
 */
router.get('/', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const result = querySchema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: 'Validasi gagal' });
  }

  const { page, limit, id_user, aksi, modul, dari, sampai } = result.data;
  const offset = (page - 1) * limit;

  const conditions = ['1=1'];
  const params = [];

  if (id_user) {
    conditions.push('l.id_user = ?');
    params.push(id_user);
  }

  if (aksi) {
    conditions.push('l.aksi = ?');
    params.push(aksi);
  }

  if (modul) {
    conditions.push('l.modul = ?');
    params.push(modul);
  }

  if (dari) {
    conditions.push('l.created_at >= ?');
    params.push(dari);
  }

  if (sampai) {
    conditions.push('l.created_at <= ?');
    params.push(sampai);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count
  const [countResult] = await query(`
    SELECT COUNT(*) as total
    FROM log_aktivitas l
    ${whereClause}
  `, params);

  const total = countResult.total;

  // Data
  const data = await query(`
    SELECT l.id_log, l.id_user, u.nama as nama_user, u.role,
           l.aksi, l.modul, l.deskripsi, l.created_at
    FROM log_aktivitas l
    JOIN users u ON l.id_user = u.id_user
    ${whereClause}
    ORDER BY l.created_at DESC
    LIMIT ? OFFSET ?
  `, [...params, limit, offset]);

  // Ambil daftar aksi unik untuk filter
  const aksiList = await query('SELECT DISTINCT aksi FROM log_aktivitas ORDER BY aksi');

  // Ambil daftar modul unik untuk filter
  const modulList = await query('SELECT DISTINCT modul FROM log_aktivitas ORDER BY modul');

  res.json({
    data,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
    filters: {
      aksi: aksiList.map(a => a.aksi),
      modul: modulList.map(m => m.modul),
    },
  });
}));

export default router;
