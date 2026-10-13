// Middleware activity logger
import { query } from '../config/db.js';

// Map method ke aksi
const methodToAction = {
  POST: 'create',
  PUT: 'update',
  PATCH: 'update',
  DELETE: 'delete',
};

/**
 * Format nama tabel ke nama modul yang rapi
 * @param {string} path - Request path
 * @returns {string}
 */
function extractModule(path) {
  // /api/users -> users
  // /api/produk/kategori -> produk.kategori
  const parts = path.replace('/api/', '').split('/').filter(Boolean);
  return parts.join('.');
}

/**
 * Middleware untuk mencatat aktivitas
 * Dipanggil SETELAH response berhasil (di wrapper)
 */
export function activityLogger(req, res, next) {
  // Hanya untuk method yang mengubah data
  const action = methodToAction[req.method];
  if (!action || !req.user) {
    return next();
  }

  // Catat setelah response dikirim
  res.on('finish', async () => {
    // Hanya jika response berhasil (2xx)
    if (res.statusCode >= 200 && res.statusCode < 300) {
      try {
        // Tentukan modul dan deskripsi
        const modul = extractModule(req.path);
        let deskripsi = `${action.toUpperCase()} pada ${modul}`;

        // Detail spesifik berdasarkan method
        if (req.method === 'POST') {
          deskripsi += ` (baru)`;
        } else if (req.method === 'DELETE') {
          deskripsi += ` (hapus)`;
        }

        // Eksekusi async tanpa blocking response
        query(
          `INSERT INTO log_aktivitas (id_user, aksi, modul, deskripsi) VALUES (?, ?, ?, ?)`,
          [req.user.id_user, action.toUpperCase(), modul, deskripsi]
        ).catch(err => {
          console.error('Gagal mencatat log aktivitas:', err.message);
        });
      } catch (err) {
        console.error('Activity logger error:', err.message);
      }
    }
  });

  next();
}

/**
 * Log aktivitas login/logout secara manual
 * @param {number} userId
 * @param {string} action - 'LOGIN' atau 'LOGOUT'
 * @param {string} modul
 * @param {string} deskripsi
 */
export async function logActivity(userId, action, modul, deskripsi) {
  try {
    await query(
      `INSERT INTO log_aktivitas (id_user, aksi, modul, deskripsi) VALUES (?, ?, ?, ?)`,
      [userId, action, modul, deskripsi]
    );
  } catch (err) {
    console.error('Gagal mencatat log aktivitas:', err.message);
  }
}

export default { activityLogger, logActivity };
