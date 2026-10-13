// Middleware autentikasi dan otorisasi
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import env from '../config/env.js';

// Cache user di memory (30 detik)
const userCache = new Map();

// Cache TTL dalam milidetik
const CACHE_TTL = 30 * 1000;

/**
 * Dapatkan cache key untuk user
 * @param {number} userId
 * @returns {string}
 */
function getCacheKey(userId) {
  return `user:${userId}`;
}

/**
 * Invalidate cache user (panggil saat user diubah)
 * @param {number} userId
 */
export function invalidateUserCache(userId) {
  userCache.delete(getCacheKey(userId));
}

/**
 * Middleware autentikasi - verifikasi JWT dan cek user aktif
 */
export async function authenticate(req, res, next) {
  try {
    // Ambil token dari header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw HttpError.unauthorized('Token tidak ditemukan');
    }

    const token = authHeader.substring(7);

    // Verifikasi JWT
    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw HttpError.unauthorized('Token sudah kadaluarsa');
      }
      throw HttpError.unauthorized('Token tidak valid');
    }

    const userId = payload.id_user;

    // Cek cache
    const cacheKey = getCacheKey(userId);
    const cached = userCache.get(cacheKey);

    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
      // Cache hit - user masih aktif
      req.user = cached.user;
      return next();
    }

    // Cache miss atau expired - query DB
    const user = await queryOne(
      'SELECT id_user, nama, email, role, status FROM users WHERE id_user = ?',
      [userId]
    );

    if (!user) {
      throw HttpError.unauthorized('User tidak ditemukan');
    }

    if (user.status !== 'aktif') {
      throw HttpError.forbidden('Akun Anda nonaktif');
    }

    // Simpan ke cache
    userCache.set(cacheKey, {
      user,
      timestamp: Date.now(),
    });

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Middleware otorisasi - cek role user
 * @param {...string} allowedRoles - Role yang diizinkan
 * @returns {Function} Express middleware
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(HttpError.unauthorized('Silakan login terlebih dahulu'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(HttpError.forbidden('Anda tidak memiliki akses ke resource ini'));
    }

    return next();
  };
}

/**
 * Helper untuk query satu baris
 * @param {string} sql
 * @param {Array} params
 * @returns {Promise<Object|null>}
 */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Generate JWT token untuk user
 * @param {Object} user - User object
 * @returns {string} JWT token
 */
export function generateToken(user) {
  return jwt.sign(
    { id_user: user.id_user, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

/**
 * Path dashboard berdasarkan role
 */
export const DASHBOARD_PATHS = {
  leader: '/dashboard/leader',
  admin_operasional: '/dashboard/admin',
  host: '/dashboard/host',
};

export default { authenticate, authorize, invalidateUserCache, generateToken, DASHBOARD_PATHS };
