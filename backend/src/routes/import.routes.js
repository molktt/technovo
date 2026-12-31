// Routes import - operasi import spreadsheet dan marketplace
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { importPesanan, importLaporanLive, importJadwalLive, getRiwayatImport } from '../services/import.service.js';
import { jalankanAnalisisOtomatis } from '../services/analisis/analisisOtomatis.service.js';
import { buatTemplate } from '../services/import.parser.js';
import { kirimNotifikasi } from '../services/notifikasi.service.js';
import multer from 'multer';
import path from 'node:path';
import { daftarProfil } from '../services/marketplace/registry.js';
import { bacaMarketplace } from '../services/marketplace/pratinjau.service.js';
import { importaMarketplace } from '../services/marketplace/importMarketplace.service.js';
import { templateSkuMap } from '../services/marketplace/skuMap.js';
import ExcelJS from 'exceljs';

const router = Router();
const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  cb(file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ? null : new Error('Hanya file .xlsx yang diizinkan'), file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
} });
const marketplaceUpload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024, files: 2 }, fileFilter: (req, file, cb) => {
  const ok = file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' && path.extname(file.originalname).toLowerCase() === '.xlsx';
  cb(ok ? null : new Error('Hanya file .xlsx yang diizinkan'), ok);
} });

function opsiMarketplace(req) {
  const body = req.body || {};
  return {
    profil: body.profil,
    mode_kriteria: body.mode_kriteria || 'selesai',
    status_diimpor: body.status_diimpor ? (Array.isArray(body.status_diimpor) ? body.status_diimpor : [body.status_diimpor]) : [],
    basis_harga: body.basis_harga,
    gunakan_no_hp: body.gunakan_no_hp === 'true',
    pisahkan_tokopedia: body.pisahkan_tokopedia === 'true',
    format_tanggal: body.format_tanggal,
    pemetaanBuffer: req.files?.pemetaan_sku?.[0]?.buffer,
    id_laporan_live: body.id_laporan_live ? Number(body.id_laporan_live) : null,
  };
}

router.get('/marketplace/profil', authenticate, authorize('admin_operasional'), (req, res) => res.json({ data: daftarProfil() }));

router.post('/marketplace/pratinjau', authenticate, authorize('admin_operasional'), marketplaceUpload.fields([{ name: 'file', maxCount: 1 }, { name: 'pemetaan_sku', maxCount: 1 }]), asyncHandler(async (req, res) => {
  if (!req.files?.file?.[0]) throw HttpError.badRequest('File wajib diupload');
  const result = await bacaMarketplace(req.files.file[0].buffer, opsiMarketplace(req));
  const { _orders, _alreadyExisting, _nonBonusOrders, _skippedRows, ...data } = result;
  res.json({ data });
}));

router.post('/marketplace', authenticate, authorize('admin_operasional'), marketplaceUpload.fields([{ name: 'file', maxCount: 1 }, { name: 'pemetaan_sku', maxCount: 1 }]), asyncHandler(async (req, res) => {
  if (!req.files?.file?.[0]) throw HttpError.badRequest('File wajib diupload');
  const result = await importaMarketplace(req.files.file[0].buffer, { ...opsiMarketplace(req), idUser: req.user.id_user, potong_stok: req.body.potong_stok === 'true' });
  const { baris_dilewati, pesanan_sudah_ada, ...data } = result;
  const analisis = data.baris_berhasil > 0
    ? await jalankanAnalisisOtomatis({ idUser: req.user.id_user })
    : { berhasil: false, pesan: null };
  res.status(data.baris_berhasil > 0 ? 201 : 422).json({ data: { ...data, pesanan_sudah_ada, baris_dilewati, analisis }, errors: data.errors });
}));

router.get('/marketplace/template-pemetaan', authenticate, authorize('admin_operasional'), asyncHandler(async (req, res) => {
  const buffer = await templateSkuMap();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="template_pemetaan_sku.xlsx"');
  res.send(Buffer.from(buffer));
}));

router.post('/pesanan', authenticate, authorize('admin_operasional'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw HttpError.badRequest('File wajib diupload');
  const potongStok = req.query.potong_stok !== 'false';
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(req.file.buffer);
  const sheetName = workbook.worksheets[0]?.name;
  let result;
  if (sheetName === 'orders' || sheetName === 'OrderSKUList') {
    const profil = sheetName === 'orders' ? 'shopee' : 'tiktok';
    const marketplaceResult = await importaMarketplace(req.file.buffer, {
      profil, mode_kriteria: 'selesai', basis_harga: 'harga_awal',
      format_tanggal: profil === 'tiktok' ? 'dmy' : undefined,
      idUser: req.user.id_user, potong_stok: potongStok,
      id_laporan_live: req.body.id_laporan_live ? Number(req.body.id_laporan_live) : null,
    });
    const dilewati = marketplaceResult.baris_dilewati || [];
    const barisDilewati = dilewati.reduce((total, row) => total + Number(row.jumlah_baris || 1), 0);
    const errors = [...(marketplaceResult.errors || []), ...dilewati.map(row => ({ baris: row.no_pesanan || '-', pesan: `${row.alasan}${row.jumlah_baris ? ` (${row.jumlah_baris} baris)` : ''}` }))];
    const total_baris = Number(marketplaceResult.total_baris || 0) + barisDilewati;
    result = { total_baris, baris_berhasil: Number(marketplaceResult.baris_berhasil || 0), baris_gagal: Number(marketplaceResult.baris_gagal || 0) + barisDilewati, errors: errors.slice(0, 200), status: marketplaceResult.baris_berhasil > 0 ? (barisDilewati ? 'sebagian' : 'berhasil') : 'gagal' };
  } else {
    result = await importPesanan(req.file.buffer, { idUser: req.user.id_user, potongStok });
  }
  const pesanNotif = `Import pesanan selesai: ${result.baris_berhasil} berhasil, ${result.baris_gagal} gagal`;
  await kirimNotifikasi(req.user.id_user, 'Import Selesai', pesanNotif);
  const analisis = result.baris_berhasil > 0
    ? await jalankanAnalisisOtomatis({ idUser: req.user.id_user })
    : { berhasil: false, pesan: null };
  res.status(result.baris_berhasil > 0 ? 201 : 422).json({ data: { ...result, analisis }, errors: result.errors });
}));

router.post('/laporan-live', authenticate, authorize('host'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw HttpError.badRequest('File wajib diupload');
  const result = await importLaporanLive(req.file.buffer, { idUser: req.user.id_user, idHost: req.user.id_user });
  await kirimNotifikasi(req.user.id_user, 'Import Selesai', `Import laporan live selesai: ${result.baris_berhasil} berhasil, ${result.baris_gagal} gagal`);
  const analisis = result.baris_berhasil > 0
    ? await jalankanAnalisisOtomatis({ idUser: req.user.id_user })
    : { berhasil: false, pesan: null };
  res.status(result.baris_berhasil > 0 ? 201 : 422).json({ data: { ...result, analisis }, errors: result.errors });
}));

router.post('/jadwal-live', authenticate, authorize('leader'), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw HttpError.badRequest('File wajib diupload');
  const result = await importJadwalLive(req.file.buffer, { idUser: req.user.id_user });
  const analisis = result.baris_berhasil > 0
    ? await jalankanAnalisisOtomatis({ idUser: req.user.id_user })
    : { berhasil: false, pesan: null };
  res.status(result.baris_berhasil > 0 ? 201 : 422).json({ data: { ...result, analisis }, errors: result.errors });
}));

router.get('/template/:jenis', authenticate, asyncHandler(async (req, res) => {
  const { jenis } = req.params;
  if (!['pesanan', 'laporan-live', 'jadwal-live'].includes(jenis)) throw HttpError.badRequest('Jenis template tidak valid');
  if (jenis === 'pesanan' && req.user.role !== 'admin_operasional') throw HttpError.forbidden('Hanya admin yang bisa download template pesanan');
  if (jenis === 'laporan-live' && req.user.role !== 'host') throw HttpError.forbidden('Hanya host yang bisa download template laporan live');
  if (jenis === 'jadwal-live' && req.user.role !== 'leader') throw HttpError.forbidden('Hanya leader yang bisa download template jadwal live');
  const buffer = await buatTemplate(jenis);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="template_${jenis}.xlsx"`);
  res.send(Buffer.from(buffer));
}));

router.get('/riwayat', authenticate, asyncHandler(async (req, res) => {
  const userId = ['host', 'admin_operasional'].includes(req.user.role) ? req.user.id_user : null;
  const result = await getRiwayatImport(userId, { page: parseInt(req.query.page) || 1, limit: parseInt(req.query.limit) || 20 });
  res.json({ data: result.data, meta: result.meta });
}));

export default router;
