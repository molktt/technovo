// Routes export - endpoint untuk export Excel
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import {
  exportLive,
  exportMarketplace,
  exportStok,
  exportBonus,
  exportAnalisis,
} from '../services/export.service.js';

const router = Router();

const querySchema = {
  dari: { type: 'string' },
  sampai: { type: 'string' },
  id_platform: { type: 'number' },
  id_kategori: { type: 'number' },
  status: { type: 'string' },
  periode: { type: 'string' },
  id_host: { type: 'number' },
  id_run: { type: 'number' },
};

/**
 * Parse query parameters
 */
function parseOptions(query) {
  const options = {};

  if (query.dari) options.dari = query.dari;
  if (query.sampai) options.sampai = query.sampai;
  if (query.id_platform) options.id_platform = parseInt(query.id_platform);
  if (query.id_kategori) options.id_kategori = parseInt(query.id_kategori);
  if (query.status) options.status = query.status;
  if (query.periode) options.periode = query.periode;
  if (query.id_host) options.id_host = parseInt(query.id_host);
  if (query.id_run) options.id_run = parseInt(query.id_run);

  return options;
}

/**
 * Send Excel file response
 */
function sendExcel(res, buffer, filename) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}

/**
 * GET /api/export/live
 * Export laporan live
 * Akses: leader
 */
router.get('/live', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const options = parseOptions(req.query);

  try {
    const buffer = await exportLive(options);
    const filename = `export_live_${new Date().toISOString().slice(0, 10)}.xlsx`;
    sendExcel(res, buffer, filename);
  } catch (error) {
    if (error.message.includes('tidak ada')) {
      throw HttpError.notFound(error.message);
    }
    throw error;
  }
}));

/**
 * GET /api/export/marketplace
 * Export laporan marketplace
 * Akses: leader, admin
 */
router.get('/marketplace', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const options = parseOptions(req.query);

  try {
    const buffer = await exportMarketplace(options);
    const filename = `export_marketplace_${new Date().toISOString().slice(0, 10)}.xlsx`;
    sendExcel(res, buffer, filename);
  } catch (error) {
    if (error.message.includes('tidak ada')) {
      throw HttpError.notFound(error.message);
    }
    throw error;
  }
}));

/**
 * GET /api/export/stok
 * Export data stok
 * Akses: leader, admin
 */
router.get('/stok', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const options = parseOptions(req.query);

  const buffer = await exportStok(options);
  const filename = `export_stok_${new Date().toISOString().slice(0, 10)}.xlsx`;
  sendExcel(res, buffer, filename);
}));

/**
 * GET /api/export/bonus
 * Export bonus host
 * Akses: leader
 */
router.get('/bonus', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const options = parseOptions(req.query);

  const buffer = await exportBonus(options);
  const filename = `export_bonus_${new Date().toISOString().slice(0, 10)}.xlsx`;
  sendExcel(res, buffer, filename);
}));

/**
 * GET /api/export/analisis
 * Export hasil analisis
 * Akses: leader
 */
router.get('/analisis', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const options = parseOptions(req.query);

  try {
    const buffer = await exportAnalisis(options);
    const filename = `export_analisis_${new Date().toISOString().slice(0, 10)}.xlsx`;
    sendExcel(res, buffer, filename);
  } catch (error) {
    if (error.message.includes('tidak ada')) {
      throw HttpError.notFound(error.message);
    }
    throw error;
  }
}));

export default router;
