// Service notifikasi
import { query, queryOne } from '../config/db.js';

/**
 * Kirim notifikasi ke user tertentu
 * @param {number} userId - ID user penerima
 * @param {string} judul - Judul notifikasi
 * @param {string} pesan - Isi notifikasi
 */
export async function kirimNotifikasi(userId, judul, pesan) {
  await query(
    `INSERT INTO notifikasi (id_user, judul, pesan) VALUES (?, ?, ?)`,
    [userId, judul, pesan]
  );
}

/**
 * Kirim notifikasi ke banyak user
 * @param {Array<number>} userIds - Array ID user
 * @param {string} judul - Judul notifikasi
 * @param {string} pesan - Isi notifikasi
 */
export async function kirimNotifikasiBatch(userIds, judul, pesan) {
  if (userIds.length === 0) return;

  const values = userIds.map(uid => [uid, judul, pesan]);
  const placeholders = values.map(() => '(?, ?, ?)').join(', ');
  const params = values.flat();

  await query(
    `INSERT INTO notifikasi (id_user, judul, pesan) VALUES ${placeholders}`,
    params
  );
}

/**
 * Kirim notifikasi ke semua leader dan admin aktif
 * @param {string} judul - Judul notifikasi
 * @param {string} pesan - Isi notifikasi
 */
export async function kirimNotifikasiLeaderAdmin(judul, pesan) {
  const users = await query(
    `SELECT id_user FROM users WHERE role IN ('leader', 'admin_operasional') AND status = 'aktif'`
  );
  const userIds = users.map(u => u.id_user);
  await kirimNotifikasiBatch(userIds, judul, pesan);
}

/**
 * Kirim notifikasi stok menipis/habis
 * @param {Object} produk - Data produk
 * @param {string} produk.nama_produk - Nama produk
 * @param {number} produk.stok - Stok saat ini
 * @param {number} produk.stok_minimum - Stok minimum
 * @param {boolean} isHabis - True jika stok = 0
 */
export async function kirimNotifikasiStok(produk, isHabis = false) {
  const judul = isHabis ? 'Stok habis' : 'Stok menipis';
  const stokInfo = isHabis ? 'stok telah habis' : `stok tersisa ${produk.stok} unit`;
  const pesan = `${produk.nama_produk}: ${stokInfo} (minimum: ${produk.stok_minimum})`;

  await kirimNotifikasiLeaderAdmin(judul, pesan);
}

/**
 * Ambil notifikasi user
 * @param {number} userId - ID user
 * @param {Object} options - Opsi query
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getNotifikasiUser(userId, options = {}) {
  const {
    page = 1,
    limit = 20,
    hanyaBelumDibaca = false
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ['id_user = ?'];
  const params = [userId];

  if (hanyaBelumDibaca) {
    conditions.push('sudah_dibaca = 0');
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Total count
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM notifikasi ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data
  const data = await query(
    `SELECT id_notifikasi, judul, pesan, sudah_dibaca, created_at
     FROM notifikasi ${whereClause}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return {
    data,
    meta: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
      belum_dibaca: hanyaBelumDibaca ? null : await getCountBelumDibaca(userId)
    }
  };
}

/**
 * Hitung notifikasi belum dibaca
 * @param {number} userId - ID user
 * @returns {Promise<number>}
 */
export async function getCountBelumDibaca(userId) {
  const result = await queryOne(
    `SELECT COUNT(*) as count FROM notifikasi WHERE id_user = ? AND sudah_dibaca = 0`,
    [userId]
  );
  return result ? result.count : 0;
}

/**
 * Tandai notifikasi sebagai dibaca
 * @param {number} notifikasiId - ID notifikasi
 * @param {number} userId - ID user (untuk verifikasi kepemilikan)
 */
export async function tandaiDibaca(notifikasiId, userId) {
  await query(
    `UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_notifikasi = ? AND id_user = ?`,
    [notifikasiId, userId]
  );
}

/**
 * Tandai semua notifikasi user sebagai dibaca
 * @param {number} userId - ID user
 */
export async function tandaiSemuaDibaca(userId) {
  await query(
    `UPDATE notifikasi SET sudah_dibaca = 1 WHERE id_user = ? AND sudah_dibaca = 0`,
    [userId]
  );
}

export default {
  kirimNotifikasi,
  kirimNotifikasiBatch,
  kirimNotifikasiLeaderAdmin,
  kirimNotifikasiStok,
  getNotifikasiUser,
  getCountBelumDibaca,
  tandaiDibaca,
  tandaiSemuaDibaca,
};
