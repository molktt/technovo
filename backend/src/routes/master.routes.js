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

const router = Router();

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
            berlaku_mulai, berlaku_sampai, status, created_at
     FROM konfigurasi_bonus ${whereClause}
     ORDER BY created_at DESC LIMIT ? OFFSET ?`,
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
            berlaku_mulai, berlaku_sampai, status, created_at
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
            berlaku_mulai, berlaku_sampai, status, created_at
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
            berlaku_mulai, berlaku_sampai, status, created_at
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

// Produk - baca/tulis leader & admin, hapus hanya leader
// Read
router.use('/produk', authenticate, authorize('leader', 'admin_operasional', 'host'), createCrudRouter({
  table: 'produk',
  idField: 'id_produk',
  moduleName: 'Produk',
  readColumns: `p.id_produk, p.kode_sku, p.nama_produk, p.id_kategori, p.id_kondisi,
                p.harga_jual, p.stok, p.stok_minimum, p.status,
                k.nama_kategori, ko.nama_kondisi`,
  searchFields: ['p.nama_produk', 'p.kode_sku'],
  filterFields: {
    id_kategori: { type: 'exact', column: 'p.id_kategori' },
    id_kondisi: { type: 'exact', column: 'p.id_kondisi' },
    status: { type: 'enum', column: 'p.status' },
  },
  methods: ['list', 'detail'],
}));

// Write (create/update) - leader & admin
router.use('/produk', authenticate, authorize('leader', 'admin_operasional'), createCrudRouter({
  table: 'produk',
  idField: 'id_produk',
  moduleName: 'Produk',
  readColumns: `p.id_produk, p.kode_sku, p.nama_produk, p.id_kategori, p.id_kondisi,
                p.harga_jual, p.stok, p.stok_minimum, p.status,
                k.nama_kategori, ko.nama_kondisi`,
  searchFields: ['p.nama_produk', 'p.kode_sku'],
  filterFields: {
    id_kategori: { type: 'exact', column: 'p.id_kategori' },
    id_kondisi: { type: 'exact', column: 'p.id_kondisi' },
    status: { type: 'enum', column: 'p.status' },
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

  const [detail] = await query(`SELECT SUM(qty) as total_qty FROM detail_pesanan WHERE id_produk = ?`, [id]);
  if (detail.total_qty > 0) {
    throw HttpError.conflict(`Produk sudah terjual ${detail.total_qty} unit`, { total_terjual: detail.total_qty });
  }

  await query('DELETE FROM produk WHERE id_produk = ?', [id]);
  res.json({ data: { message: 'Produk berhasil dihapus' } });
}));

// Bonus Config - hanya leader
router.use('/bonus-config', authenticate, authorize('leader'), bonusConfigRouter);

export default router;
