// Routes autentikasi
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, queryOne } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, changePasswordSchema } from '../utils/schemas/auth.js';
import { generateToken, DASHBOARD_PATHS } from '../middleware/auth.js';
import { logActivity } from '../middleware/activityLogger.js';
import env from '../config/env.js';

const router = Router();

/**
 * POST /api/auth/login
 * Login user
 */
router.post('/login', validateBody(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.valid;

  // Cek email terdaftar
  const user = await queryOne(
    'SELECT id_user, nama, email, password_hash, role, status FROM users WHERE email = ?',
    [email]
  );

  if (!user) {
    if (env.LOGIN_GENERIC_ERROR) {
      throw HttpError.unauthorized('Email atau password salah');
    }
    throw HttpError.unauthorized('Email tidak terdaftar');
  }

  // Cek password
  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    if (env.LOGIN_GENERIC_ERROR) {
      throw HttpError.unauthorized('Email atau password salah');
    }
    throw HttpError.unauthorized('Password salah');
  }

  // Cek status aktif
  if (user.status !== 'aktif') {
    throw HttpError.forbidden('Akun Anda nonaktif');
  }

  // Generate token
  const token = generateToken(user);

  // Log aktivitas login
  await logActivity(user.id_user, 'LOGIN', 'auth', `Login sebagai ${user.role}`);

  // Hapus password_hash dari response
  const { password_hash, ...userWithoutPassword } = user;

  return res.json({
    data: {
      token,
      user: userWithoutPassword,
      dashboard: DASHBOARD_PATHS[user.role],
    },
  });
}));

/**
 * POST /api/auth/logout
 * Logout user (stateless - hanya catat log)
 */
router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  await logActivity(req.user.id_user, 'LOGOUT', 'auth', 'Logout dari sistem');

  return res.json({ data: { message: 'Logout berhasil' } });
}));

/**
 * GET /api/auth/me
 * Ambil data user saat ini
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  return res.json({ data: req.user });
}));

/**
 * PUT /api/auth/me/password
 * Ubah password user sendiri
 */
router.put('/me/password', authenticate, validateBody(changePasswordSchema), asyncHandler(async (req, res) => {
  const { password_lama, password_baru } = req.valid;
  const userId = req.user.id_user;

  // Ambil password hash dari DB
  const user = await queryOne(
    'SELECT password_hash FROM users WHERE id_user = ?',
    [userId]
  );

  if (!user) {
    throw HttpError.notFound('User');
  }

  // Verifikasi password lama
  const match = await bcrypt.compare(password_lama, user.password_hash);
  if (!match) {
    throw HttpError.badRequest('Password lama salah');
  }

  // Hash password baru
  const newHash = await bcrypt.hash(password_baru, 10);

  // Update password
  await query(
    'UPDATE users SET password_hash = ? WHERE id_user = ?',
    [newHash, userId]
  );

  // Log aktivitas
  await logActivity(userId, 'UPDATE', 'auth', 'Ubah password sendiri');

  return res.json({ data: { message: 'Password berhasil diubah' } });
}));

export default router;
