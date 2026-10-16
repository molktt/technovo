// Routes import - endpoint untuk import Excel
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { importPesanan, importLaporanLive, getRiwayatImport } from '../services/import.service.js';
import { buatTemplate } from '../services/import.parser.js';
import { kirimNotifikasi } from '../services/notifikasi.service.js';
import multer from 'multer';

const router = Router();

// Konfigurasi multer untuk upload file
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
      cb(null, true);
    } else {
      cb(new Error('Hanya file .xlsx yang diizinkan'));
    }
  },
});

/**
 * POST /api/import/pesanan
 * Import pesanan dari Excel
 * Akses: admin
 */
router.post('/pesanan', authenticate, authorize('admin_operasional'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) {
    throw HttpError.badRequest('File wajib diupload');
  }

  const potongStok = req.query.potong_stok !== 'false';

  const result = await importPesanan(req.file.buffer, {
    idUser: req.user.id_user,
    potongStok,
  });

  // Kirim notifikasi
  const pesanNotif = `Import pesanan selesai: ${result.baris_berhasil} berhasil, ${result.baris_gagal} gagal`;
  await kirimNotifikasi(req.user.id_user, 'Import Selesai', pesanNotif);

  const statusCode = result.baris_berhasil > 0 ? 201 : 422;

  res.status(statusCode).json({
    data: {
      total_baris: result.total_baris,
      baris_berhasil: result.baris_berhasil,
      baris_gagal: result.baris_gagal,
      status: result.status,
    },
    errors: result.errors,
  });
}));

/**
 * POST /api/import/laporan-live
 * Import laporan live dari Excel
 * Akses: host
 */
router.post('/laporan-live', authenticate, authorize('host'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) {
    throw HttpError.badRequest('File wajib diupload');
  }

  const result = await importLaporanLive(req.file.buffer, {
    idUser: req.user.id_user,
    idHost: req.user.id_user,
  });

  // Kirim notifikasi
  const pesanNotif = `Import laporan live selesai: ${result.baris_berhasil} berhasil, ${result.baris_gagal} gagal`;
  await kirimNotifikasi(req.user.id_user, 'Import Selesai', pesanNotif);

  const statusCode = result.baris_berhasil > 0 ? 201 : 422;

  res.status(statusCode).json({
    data: {
      total_baris: result.total_baris,
      baris_berhasil: result.baris_berhasil,
      baris_gagal: result.baris_gagal,
      status: result.status,
    },
    errors: result.errors,
  });
}));

/**
 * GET /api/import/template/:jenis
 * Download template import
 */
router.get('/template/:jenis', authenticate, asyncHandler(async (req, res) => {
  const { jenis } = req.params;

  if (!['pesanan', 'laporan-live'].includes(jenis)) {
    throw HttpError.badRequest('Jenis template tidak valid');
  }

  // Cek hak akses
  if (jenis === 'pesanan' && req.user.role !== 'admin_operasional') {
    throw HttpError.forbidden('Hanya admin yang bisa download template pesanan');
  }

  if (jenis === 'laporan-live' && req.user.role !== 'host') {
    throw HttpError.forbidden('Hanya host yang bisa download template laporan live');
  }

  const buffer = await buatTemplate(jenis);
  const filename = `template_${jenis}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
}));

/**
 * GET /api/import/riwayat
 * Riwayat import
 * Leader melihat semua, host/admin melihat miliknya
 */
router.get('/riwayat', authenticate, asyncHandler(async (req, res) => {
  const { page, limit } = req.query;

  let userId = null;
  // Host dan admin hanya lihat miliknya
  if (req.user.role === 'host' || req.user.role === 'admin_operasional') {
    userId = req.user.id_user;
  }
  // Leader melihat semua

  const result = await getRiwayatImport(userId, {
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 20,
  });

  res.json({
    data: result.data,
    meta: result.meta,
  });
}));

export default router;
