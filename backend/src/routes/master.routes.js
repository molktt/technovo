// Routes master data
import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { createCrudRouter } from './crud.js';
import {
  createKategoriSchema,
  updateKategoriSchema,
  createKondisiSchema,
  updateKondisiSchema,
  createPlatformSchema,
  updatePlatformSchema,
  createPelangganSchema,
  updatePelangganSchema,
} from '../utils/schemas/master.js';
import {
  createKonfigurasiBonusSchema,
  updateKonfigurasiBonusSchema,
} from '../utils/schemas/bonus.js';
import {
  createProdukSchema,
  updateProdukSchema,
} from '../utils/schemas/produk.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { query, queryOne } from '../config/db.js';
import { paginationMeta, parsePagination, sendSuccess, sendCreated } from '../utils/pagination.js';
import ExcelJS from 'exceljs';
import multer from 'multer';

const router = Router();

const produkUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => file.originalname.toLowerCase().endsWith('.xlsx') ? cb(null, true) : cb(new Error('Hanya file .xlsx yang diizinkan')) });

// ============================================
// KONFIGURASI BONUS (hanya leader)
// ============================================
const bonusConfigRouter = Router();

// Override columns untuk join
bonusConfigRouter.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);

  const conditions = ['1=1'];
  const params = [];

  // Filter status
  if (req.query.status) {
    conditions.push('status = ?');
    params.push(req.query.status);
  }

  // Filter tipe
  if (req.query.tipe_bonus) {
    conditions.push('tipe_bonus = ?');
    params.push(req.query.tipe_bonus);
  }

  // Pencarian
  if (req.query.search) {
    conditions.push('nama_konfigurasi LIKE ?');
    params.push(`%${req.query.search}%`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM konfigurasi_bonus ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data
  const data = await query(
    `SELECT id_konfigurasi, nama_konfigurasi, tipe_bonus, nilai, min_penjualan,
            berlaku_mulai, berlaku_sampai, status
     FROM konfigurasi_bonus ${whereClause}
     ORDER BY id_konfigurasi DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  sendSuccess(res, data, paginationMeta(page, limit, total));
}));

bonusConfigRouter.get('/:id_konfigurasi', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_konfigurasi);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const data = await queryOne(
    `SELECT id_konfigurasi, nama_konfigurasi, tipe_bonus, nilai, min_penjualan,
            berlaku_mulai, berlaku_sampai, status
     FROM konfigurasi_bonus WHERE id_konfigurasi = ?`,
    [id]
  );

  if (!data) {
    throw HttpError.notFound('Konfigurasi Bonus');
  }

  sendSuccess(res, data);
}));

bonusConfigRouter.post('/', asyncHandler(async (req, res) => {
  const data = createKonfigurasiBonusSchema.parse(req.body);

  // Validasi khusus: tipe persentase maksimal 100
  if (data.tipe_bonus === 'persentase' && data.nilai > 100) {
    throw HttpError.badRequest('Nilai persentase tidak boleh lebih dari 100');
  }

  // Validasi: berlaku_sampai tidak boleh sebelum berlaku_mulai
  if (data.berlaku_sampai && data.berlaku_sampai < data.berlaku_mulai) {
    throw HttpError.badRequest('Tanggal berlaku_sampai tidak boleh sebelum berlaku_mulai');
  }

  const result = await query(
    `INSERT INTO konfigurasi_bonus (nama_konfigurasi, tipe_bonus, nilai, min_penjualan, berlaku_mulai, berlaku_sampai, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [data.nama_konfigurasi, data.tipe_bonus, data.nilai, data.min_penjualan, data.berlaku_mulai, data.berlaku_sampai || null, data.status || 'aktif']
  );

  const created = await queryOne(
    `SELECT id_konfigurasi, nama_konfigurasi, tipe_bonus, nilai, min_penjualan,
            berlaku_mulai, berlaku_sampai, status
     FROM konfigurasi_bonus WHERE id_konfigurasi = ?`,
    [result.insertId]
  );

  sendCreated(res, created);
}));

bonusConfigRouter.put('/:id_konfigurasi', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_konfigurasi);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const data = updateKonfigurasiBonusSchema.parse(req.body);

  // Validasi khusus: tipe persentase maksimal 100
  if (data.tipe_bonus === 'persentase' && data.nilai > 100) {
    throw HttpError.badRequest('Nilai persentase tidak boleh lebih dari 100');
  }
  if (data.nilai !== undefined && data.nilai > 100) {
    // Cek tipe bonus saat ini jika tidak diubah
    const existing = await queryOne(
      'SELECT tipe_bonus FROM konfigurasi_bonus WHERE id_konfigurasi = ?',
      [id]
    );
    if (existing && existing.tipe_bonus === 'persentase') {
      throw HttpError.badRequest('Nilai persentase tidak boleh lebih dari 100');
    }
  }

  // Validasi: berlaku_sampai tidak boleh sebelum berlaku_mulai
  if (data.berlaku_sampai !== undefined && data.berlaku_mulai !== undefined) {
    if (data.berlaku_sampai && data.berlaku_sampai < data.berlaku_mulai) {
      throw HttpError.badRequest('Tanggal berlaku_sampai tidak boleh sebelum berlaku_mulai');
    }
  }

  const existing = await queryOne(
    'SELECT id_konfigurasi FROM konfigurasi_bonus WHERE id_konfigurasi = ?',
    [id]
  );
  if (!existing) {
    throw HttpError.notFound('Konfigurasi Bonus');
  }

  // Build update query
  const sets = Object.keys(data).filter(k => data[k] !== undefined).map(k => `${k} = ?`);
  if (sets.length === 0) {
    throw HttpError.badRequest('Minimal satu field harus diisi');
  }
  const values = Object.keys(data).filter(k => data[k] !== undefined).map(k => data[k]);
  values.push(id);

  await query(
    `UPDATE konfigurasi_bonus SET ${sets.join(', ')} WHERE id_konfigurasi = ?`,
    values
  );

  const updated = await queryOne(
    `SELECT id_konfigurasi, nama_konfigurasi, tipe_bonus, nilai, min_penjualan,
            berlaku_mulai, berlaku_sampai, status
     FROM konfigurasi_bonus WHERE id_konfigurasi = ?`,
    [id]
  );

  sendSuccess(res, updated);
}));

bonusConfigRouter.delete('/:id_konfigurasi', asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_konfigurasi);
  if (isNaN(id)) {
    throw HttpError.badRequest('ID tidak valid');
  }

  const existing = await queryOne(
    'SELECT id_konfigurasi FROM konfigurasi_bonus WHERE id_konfigurasi = ?',
    [id]
  );
  if (!existing) {
    throw HttpError.notFound('Konfigurasi Bonus');
  }

  // Cek apakah digunakan di bonus_host
  const [usage] = await query(
    'SELECT COUNT(*) as count FROM bonus_host WHERE id_konfigurasi = ?',
    [id]
  );
  if (usage.count > 0) {
    throw HttpError.conflict(
      `Konfigurasi masih digunakan oleh ${usage.count} bonus host`,
      { jumlah_penggunaan: usage.count }
    );
  }

  await query('DELETE FROM konfigurasi_bonus WHERE id_konfigurasi = ?', [id]);

  res.json({ data: { message: 'Konfigurasi bonus berhasil dihapus' } });
}));

// ============================================
// REGISTER ROUTES - OTORISASI PER METHOD
// ============================================

// BACA (GET) - semua role bisa baca
// ============================================

// Kategori - read only
router.use('/kategori', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'kategori_produk',
  idField: 'id_kategori',
  moduleName: 'Kategori',
  readColumns: 'id_kategori, nama_kategori',
  searchFields: ['nama_kategori'],
  methods: ['list', 'detail'],
}));

// Kondisi - read only
router.use('/kondisi', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'kondisi_produk',
  idField: 'id_kondisi',
  moduleName: 'Kondisi Produk',
  readColumns: 'id_kondisi, nama_kondisi',
  searchFields: ['nama_kondisi'],
  methods: ['list', 'detail'],
}));

// Pelanggan - read only
router.use('/pelanggan', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'pelanggan',
  idField: 'id_pelanggan',
  moduleName: 'Pelanggan',
  readColumns: 'id_pelanggan, nama, no_hp, email, kota, created_at',
  searchFields: ['nama', 'no_hp', 'email'],
  filterFields: { kota: { type: 'exact', column: 'kota' } },
  methods: ['list', 'detail'],
}));

// Platform - read only
router.use('/platform', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'platform',
  idField: 'id_platform',
  moduleName: 'Platform',
  readColumns: 'id_platform, nama_platform, jenis, status',
  searchFields: ['nama_platform'],
  filterFields: {
    jenis: { type: 'enum', column: 'jenis' },
    status: { type: 'enum', column: 'status' },
  },
  methods: ['list', 'detail'],
}));

// TULIS (POST/PUT/DELETE) - hanya leader dan admin
// ============================================

// Kategori - write only
router.use('/kategori', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'kategori_produk',
  idField: 'id_kategori',
  moduleName: 'Kategori',
  readColumns: 'id_kategori, nama_kategori',
  searchFields: ['nama_kategori'],
  validateCreate: createKategoriSchema,
  validateUpdate: updateKategoriSchema,
  methods: ['create', 'update', 'delete'],
  checkDeleteConstraint: async (id) => {
    const [produk] = await query('SELECT COUNT(*) as count FROM produk WHERE id_kategori = ?', [id]);
    if (produk.count > 0) {
      return { message: `Kategori masih digunakan oleh ${produk.count} produk`, details: { jumlah_produk: produk.count } };
    }
    return null;
  },
}));

// Kondisi - write only
router.use('/kondisi', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'kondisi_produk',
  idField: 'id_kondisi',
  moduleName: 'Kondisi Produk',
  readColumns: 'id_kondisi, nama_kondisi',
  searchFields: ['nama_kondisi'],
  validateCreate: createKondisiSchema,
  validateUpdate: updateKondisiSchema,
  methods: ['create', 'update', 'delete'],
  checkDeleteConstraint: async (id) => {
    const [produk] = await query('SELECT COUNT(*) as count FROM produk WHERE id_kondisi = ?', [id]);
    if (produk.count > 0) {
      return { message: `Kondisi masih digunakan oleh ${produk.count} produk`, details: { jumlah_produk: produk.count } };
    }
    return null;
  },
}));

// Pelanggan - write only
router.use('/pelanggan', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'pelanggan',
  idField: 'id_pelanggan',
  moduleName: 'Pelanggan',
  readColumns: 'id_pelanggan, nama, no_hp, email, kota, created_at',
  searchFields: ['nama', 'no_hp', 'email'],
  filterFields: { kota: { type: 'exact', column: 'kota' } },
  validateCreate: createPelangganSchema,
  validateUpdate: updatePelangganSchema,
  methods: ['create', 'update', 'delete'],
  checkDeleteConstraint: async (id) => {
    const [pesanan] = await query('SELECT COUNT(*) as count FROM pesanan WHERE id_pelanggan = ?', [id]);
    if (pesanan.count > 0) {
      return { message: `Pelanggan masih memiliki ${pesanan.count} pesanan`, details: { jumlah_pesanan: pesanan.count } };
    }
    return null;
  },
}));

// Platform - write only
router.use('/platform', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'platform',
  idField: 'id_platform',
  moduleName: 'Platform',
  readColumns: 'id_platform, nama_platform, jenis, status',
  searchFields: ['nama_platform'],
  filterFields: {
    jenis: { type: 'enum', column: 'jenis' },
    status: { type: 'enum', column: 'status' },
  },
  validateCreate: createPlatformSchema,
  validateUpdate: updatePlatformSchema,
  methods: ['create', 'update', 'delete'],
  checkDeleteConstraint: async (id) => {
    const [jadwal] = await query('SELECT COUNT(*) as count FROM jadwal_live WHERE id_platform = ?', [id]);
    const [pesanan] = await query('SELECT COUNT(*) as count FROM pesanan WHERE id_platform = ?', [id]);
    if (jadwal.count > 0 || pesanan.count > 0) {
      return { message: `Platform masih digunakan di ${jadwal.count} jadwal live dan ${pesanan.count} pesanan`, details: { jadwal_live: jadwal.count, pesanan: pesanan.count } };
    }
    return null;
  },
}));

// Template and bulk import produk
router.get('/produk/template', authenticate, authorize('leader', 'admin_operasional'), asyncHandler(async (req, res) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Produk');
  sheet.columns = [
    { header: 'kode_sku', key: 'kode_sku', width: 22 }, { header: 'nama_produk', key: 'nama_produk', width: 32 },
    { header: 'nama_kategori', key: 'nama_kategori', width: 22 }, { header: 'nama_kondisi', key: 'nama_kondisi', width: 22 },
    { header: 'harga_jual', key: 'harga_jual', width: 16 }, { header: 'stok', key: 'stok', width: 12 },
    { header: 'stok_minimum', key: 'stok_minimum', width: 16 }, { header: 'status', key: 'status', width: 14 },
  ];
  sheet.addRow({ kode_sku: 'SKU-001', nama_produk: 'Contoh produk', nama_kategori: 'Laptop', nama_kondisi: 'BARU', harga_jual: 1500000, stok: 10, stok_minimum: 5, status: 'aktif' });
  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="template_produk.xlsx"');
  res.send(Buffer.from(buffer));
}));

router.post('/produk/import', authenticate, authorize('leader', 'admin_operasional'), produkUpload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) throw HttpError.badRequest('File wajib diupload');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(req.file.buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) throw HttpError.badRequest('File tidak memiliki baris produk');
  const headers = new Map();
  sheet.getRow(1).eachCell((cell, column) => headers.set(String(cell.text || '').trim().toLowerCase(), column));
  const required = ['kode_sku', 'nama_produk', 'nama_kategori', 'nama_kondisi', 'harga_jual'];
  const missing = required.filter(header => !headers.has(header));
  if (missing.length) throw HttpError.badRequest(`Kolom wajib tidak ditemukan: ${missing.join(', ')}`);
  const errors = [];
  let baris_berhasil = 0;
  let total_baris = 0;
  const seen = new Set();
  const value = (row, key) => row.getCell(headers.get(key)).value;
  const clean = (v) => v && typeof v === 'object' && 'text' in v ? v.text : v;
  for (let index = 2; index <= sheet.rowCount; index += 1) {
    const row = sheet.getRow(index);
    const vals = Object.fromEntries([...headers].map(([key]) => [key, clean(value(row, key))]));
    if (Object.values(vals).every(v => v == null || String(v).trim() === '')) continue;
    total_baris += 1;
    const fail = message => errors.push({ baris: index, error: message });
    const sku = String(vals.kode_sku || '').trim();
    const nama = String(vals.nama_produk || '').trim();
    const kategori = String(vals.nama_kategori || '').trim();
    const kondisi = String(vals.nama_kondisi || '').trim();
    const harga = Number(vals.harga_jual);
    const stok = vals.stok == null || vals.stok === '' ? 0 : Number(vals.stok);
    const stokMinimum = vals.stok_minimum == null || vals.stok_minimum === '' ? 5 : Number(vals.stok_minimum);
    const status = String(vals.status || 'aktif').trim().toLowerCase();
    if (!sku || sku.length > 30 || !nama || nama.length > 150 || !kategori || !kondisi) { fail('SKU, nama, kategori, dan kondisi wajib diisi (SKU maks. 30, nama maks. 150 karakter)'); continue; }
    if (!Number.isFinite(harga) || harga <= 0 || !Number.isInteger(stok) || stok < 0 || !Number.isInteger(stokMinimum) || stokMinimum < 0 || !['aktif', 'nonaktif'].includes(status)) { fail('Harga harus positif; stok dan stok minimum harus bilangan bulat ≥ 0; status aktif/nonaktif'); continue; }
    const normalizedSku = sku.toLowerCase();
    if (seen.has(normalizedSku)) { fail('SKU duplikat di dalam file'); continue; }
    seen.add(normalizedSku);
    const [existing] = await query('SELECT id_produk FROM produk WHERE kode_sku = ?', [sku]);
    if (existing) { fail('SKU sudah digunakan'); continue; }
    const cat = await queryOne('SELECT id_kategori FROM kategori_produk WHERE LOWER(nama_kategori) = LOWER(?)', [kategori]);
    const cond = await queryOne('SELECT id_kondisi FROM kondisi_produk WHERE LOWER(nama_kondisi) = LOWER(?)', [kondisi]);
    if (!cat || !cond) { fail(!cat && !cond ? 'Kategori dan kondisi tidak ditemukan' : !cat ? 'Kategori tidak ditemukan' : 'Kondisi tidak ditemukan'); continue; }
    const result = await query('INSERT INTO produk (kode_sku, nama_produk, id_kategori, id_kondisi, harga_jual, stok, stok_minimum, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [sku, nama, cat.id_kategori, cond.id_kondisi, harga, stok, stokMinimum, status]);
    if (stok > 0) await query("INSERT INTO riwayat_stok (id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan) VALUES (?, ?, 'masuk', ?, 0, ?, 'Stok awal dari import produk')", [result.insertId, req.user.id_user, stok, stok]);
    baris_berhasil += 1;
  }
  const baris_gagal = errors.length;
  res.status(baris_berhasil > 0 ? 201 : 422).json({ data: { total_baris, baris_berhasil, baris_gagal, status: baris_gagal ? (baris_berhasil ? 'sebagian' : 'gagal') : 'berhasil' }, errors });
}));

export async function hasProductHistory(id, runQuery = query) {
  const references = [
    ['riwayat_stok', 'id_produk'],
    ['detail_pesanan', 'id_produk'],
    ['detail_produk_live', 'produk_id'],
  ];
  for (const [table, field] of references) {
    const rows = await runQuery(`SELECT 1 AS used FROM ${table} WHERE ${field} = ? LIMIT 1`, [id]);
    if (rows.length > 0) return true;
  }
  return false;
}

// Produk - baca/tulis leader & admin, hapus hanya leader
// Read
router.use('/produk', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'produk',
  idField: 'id_produk',
  moduleName: 'Produk',
  readColumns: `produk.id_produk, produk.kode_sku, produk.nama_produk, produk.id_kategori, produk.id_kondisi,
                produk.harga_jual, produk.stok, produk.stok_minimum, produk.status,
                (SELECT kategori_produk.nama_kategori FROM kategori_produk WHERE kategori_produk.id_kategori = produk.id_kategori) AS nama_kategori,
                (SELECT kondisi_produk.nama_kondisi FROM kondisi_produk WHERE kondisi_produk.id_kondisi = produk.id_kondisi) AS nama_kondisi`,
  searchFields: ['produk.nama_produk', 'produk.kode_sku'],
  filterFields: {
    id_kategori: { type: 'exact', column: 'produk.id_kategori' },
    id_kondisi: { type: 'exact', column: 'produk.id_kondisi' },
    status: { type: 'enum', column: 'produk.status' },
  },
  methods: ['list', 'detail'],
}));

// Write (create/update) - leader & admin
router.use('/produk', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'produk',
  idField: 'id_produk',
  moduleName: 'Produk',
  readColumns: `produk.id_produk, produk.kode_sku, produk.nama_produk, produk.id_kategori, produk.id_kondisi,
                produk.harga_jual, produk.stok, produk.stok_minimum, produk.status,
                (SELECT kategori_produk.nama_kategori FROM kategori_produk WHERE kategori_produk.id_kategori = produk.id_kategori) AS nama_kategori,
                (SELECT kondisi_produk.nama_kondisi FROM kondisi_produk WHERE kondisi_produk.id_kondisi = produk.id_kondisi) AS nama_kondisi`,
  searchFields: ['produk.nama_produk', 'produk.kode_sku'],
  filterFields: {
    id_kategori: { type: 'exact', column: 'produk.id_kategori' },
    id_kondisi: { type: 'exact', column: 'produk.id_kondisi' },
    status: { type: 'enum', column: 'produk.status' },
  },
  validateCreate: createProdukSchema,
  validateUpdate: updateProdukSchema,
  methods: ['create', 'update'],
  // Stok hanya bisa diubah lewat endpoint stok
  beforeUpdate: async (id, data, user, existing) => {
    delete data.stok; // Hapus field stok dari update
    if (data.stok_minimum !== undefined && data.stok_minimum < 0) {
      throw HttpError.badRequest('Stok minimum tidak boleh negatif');
    }
    return data;
  },
  afterCreate: async (insertId, data, user) => {
    if (data.stok > 0) {
      await query(
        `INSERT INTO riwayat_stok (id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan)
         VALUES (?, ?, 'masuk', ?, 0, ?, 'Stok awal')`,
        [insertId, user.id_user, data.stok, data.stok]
      );
    }
  },
}));

// Delete - hanya leader
router.delete('/produk/:id_produk', authenticate, authorize('leader'), asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id_produk);
  if (isNaN(id)) throw HttpError.badRequest('ID tidak valid');

  const existing = await queryOne('SELECT id_produk FROM produk WHERE id_produk = ?', [id]);
  if (!existing) throw HttpError.notFound('Produk');

  if (await hasProductHistory(id)) {
    await query("UPDATE produk SET status = 'nonaktif' WHERE id_produk = ?", [id]);
    return res.json({ data: { message: 'Produk sudah memiliki riwayat, sehingga dinonaktifkan, bukan dihapus', status: 'nonaktif' } });
  }

  await query('DELETE FROM produk WHERE id_produk = ?', [id]);
  res.json({ data: { message: 'Produk berhasil dihapus' } });
}));

// Bonus Config - hanya leader
router.use('/bonus-config', authenticate, authorize('leader'), bonusConfigRouter);

export default router;

