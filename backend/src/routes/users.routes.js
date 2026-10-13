// Routes pengelolaan user (Leader only)
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, queryOne } from '../config/db.js';
import { authenticate, authorize, invalidateUserCache } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validateBody } from '../middleware/validate.js';
import { createUserSchema, updateUserSchema } from '../utils/schemas/user.js';
import { paginationMeta, parsePagination, sendSuccess } from '../utils/pagination.js';
import { logActivity } from '../middleware/activityLogger.js';

const router = Router();

// Semua routes butuh autentikasi dan role leader
router.use(authenticate);
router.use(authorize('leader'));

/**
 * GET /api/users
 * List users dengan pencarian, filter, dan paginasi
 */
router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const { search, role, status } = req.query;

  // Build WHERE clause
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(nama LIKE ? OR email LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (role) {
    conditions.push('role = ?');
    params.push(role);
  }

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Count total
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM users ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Ambil data
  const users = await query(
    `SELECT id_user, nama, email, role, status, created_at
     FROM users ${whereClause}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return sendSuccess(res, users, paginationMeta(page, limit, total));
}));

/**
 * GET /api/users/:id
 * Detail user
 */
router.get('/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await queryOne(
    'SELECT id_user, nama, email, role, status, created_at FROM users WHERE id_user = ?',
    [id]
  );

  if (!user) {
    throw HttpError.notFound('User');
  }

  return sendSuccess(res, user);
}));

/**
 * POST /api/users
 * Tambah user baru
 */
router.post('/', validateBody(createUserSchema), asyncHandler(async (req, res) => {
  const { nama, email, password, role } = req.valid;

  // Cek email sudah ada
  const existing = await queryOne('SELECT id_user FROM users WHERE email = ?', [email]);
  if (existing) {
    throw HttpError.conflict('Email sudah digunakan');
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Insert user
  const result = await query(
    'INSERT INTO users (nama, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?)',
    [nama, email, passwordHash, role, 'aktif']
  );

  // Ambil user yang baru dibuat
  const newUser = await queryOne(
    'SELECT id_user, nama, email, role, status, created_at FROM users WHERE id_user = ?',
    [result.insertId]
  );

  // Log aktivitas
  await logActivity(req.user.id_user, 'CREATE', 'users', `Tambah user: ${email} (${role})`);

  return res.status(201).json({ data: newUser });
}));

/**
 * PUT /api/users/:id
 * Ubah user
 */
router.put('/:id', validateBody(updateUserSchema), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.valid;
  const currentUserId = req.user.id_user;

  // Cek user ada
  const user = await queryOne('SELECT * FROM users WHERE id_user = ?', [id]);
  if (!user) {
    throw HttpError.notFound('User');
  }

  // Leader tidak bisa mengubah akunnya sendiri
  if (parseInt(id) === currentUserId) {
    const errors = [];

    if (updates.status && updates.status !== 'aktif') {
      errors.push('status');
    }
    if (updates.role && updates.role !== user.role) {
      errors.push('role');
    }

    if (errors.length > 0) {
      throw HttpError.conflict(`Anda tidak dapat mengubah ${errors.join(' dan ')} akun sendiri`);
    }
  }

  // Jika mengubah email, cek duplikat
  if (updates.email && updates.email !== user.email) {
    const existing = await queryOne('SELECT id_user FROM users WHERE email = ? AND id_user != ?', [updates.email, id]);
    if (existing) {
      throw HttpError.conflict('Email sudah digunakan');
    }
  }

  // Build update query
  const fields = [];
  const values = [];

  if (updates.nama) {
    fields.push('nama = ?');
    values.push(updates.nama);
  }
  if (updates.email) {
    fields.push('email = ?');
    values.push(updates.email);
  }
  if (updates.role) {
    fields.push('role = ?');
    values.push(updates.role);
  }
  if (updates.status) {
    fields.push('status = ?');
    values.push(updates.status);
  }

  if (fields.length > 0) {
    values.push(id);
    await query(`UPDATE users SET ${fields.join(', ')} WHERE id_user = ?`, values);

    // Invalidate cache user yang diubah
    invalidateUserCache(parseInt(id));
  }

  // Ambil user terbaru
  const updatedUser = await queryOne(
    'SELECT id_user, nama, email, role, status, created_at FROM users WHERE id_user = ?',
    [id]
  );

  // Log aktivitas
  await logActivity(req.user.id_user, 'UPDATE', 'users', `Ubah user: ${updatedUser.email}`);

  return sendSuccess(res, updatedUser);
}));

export default router;
