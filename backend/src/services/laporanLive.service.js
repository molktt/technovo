// Service laporan live - pengelolaan laporan live shopping
import { withTransaction, query, queryOne } from '../config/db.js';
import { hitungDanSimpanBonus } from './bonus.service.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Transisi status jadwal live
 */
export const TRANSISI_JADWAL = {
  terjadwal: ['berlangsung', 'dibatalkan'],
  berlangsung: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

/**
 * Ambil daftar jadwal live dengan filter
 * @param {Object} options
 * @param {Object} user - User yang запрос
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarJadwal(options = {}, user = null) {
  const {
    page = 1,
    limit = 20,
    tanggal_dari,
    tanggal_sampai,
    id_host,
    id_platform,
    status,
    range, // 'hari-ini' atau 'minggu-ini'
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  // Host hanya melihat miliknya
  if (user && user.role === 'host') {
    conditions.push('j.id_host = ?');
    params.push(user.id_user);
  } else if (id_host) {
    conditions.push('j.id_host = ?');
    params.push(id_host);
  }

  // Filter tanggal
  if (range === 'hari-ini') {
    const today = new Date().toISOString().slice(0, 10);
    conditions.push('j.tanggal = ?');
    params.push(today);
  } else if (range === 'minggu-ini') {
    // Minggu dimulai dari Senin
    const today = new Date();
    const day = today.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    conditions.push('j.tanggal >= ? AND j.tanggal <= ?');
    params.push(monday.toISOString().slice(0, 10));
    params.push(sunday.toISOString().slice(0, 10));
  } else {
    if (tanggal_dari) {
      conditions.push('j.tanggal >= ?');
      params.push(tanggal_dari);
    }
    if (tanggal_sampai) {
      conditions.push('j.tanggal <= ?');
      params.push(tanggal_sampai);
    }
  }

  if (id_platform) {
    conditions.push('j.id_platform = ?');
    params.push(id_platform);
  }

  if (status) {
    conditions.push('j.status = ?');
    params.push(status);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM jadwal_live j ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data
  const data = await query(
    `SELECT j.id_jadwal, j.id_host, u.nama as nama_host, j.id_platform, p.nama_platform,
            j.judul, j.tanggal, j.jam_mulai, j.jam_selesai, j.status, j.created_at,
            CASE WHEN l.id_laporan IS NOT NULL THEN 1 ELSE 0 END as sudah_dilaporkan
     FROM jadwal_live j
     JOIN users u ON j.id_host = u.id_user
     JOIN platform p ON j.id_platform = p.id_platform
     LEFT JOIN laporan_live l ON j.id_jadwal = l.id_jadwal
     ${whereClause}
     ORDER BY j.tanggal DESC, j.jam_mulai DESC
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
    },
  };
}

/**
 * Ambil detail jadwal live
 * @param {number} idJadwal
 * @param {Object} user - User yang запрос
 * @returns {Promise<Object|null>}
 */
export async function getDetailJadwal(idJadwal, user = null) {
  const jadwal = await queryOne(
    `SELECT j.id_jadwal, j.id_host, u.nama as nama_host, j.id_platform, p.nama_platform, p.jenis as jenis_platform,
            j.judul, j.tanggal, j.jam_mulai, j.jam_selesai, j.status, j.created_at,
            CASE WHEN l.id_laporan IS NOT NULL THEN 1 ELSE 0 END as sudah_dilaporkan,
            l.id_laporan
     FROM jadwal_live j
     JOIN users u ON j.id_host = u.id_user
     JOIN platform p ON j.id_platform = p.id_platform
     LEFT JOIN laporan_live l ON j.id_jadwal = l.id_jadwal
     WHERE j.id_jadwal = ?`,
    [idJadwal]
  );

  if (!jadwal) return null;

  // Host tidak bisa melihat jadwal orang lain
  if (user && user.role === 'host' && jadwal.id_host !== user.id_user) {
    return null;
  }

  return jadwal;
}

/**
 * Buat jadwal live baru
 * @param {Object} params
 * @param {number} params.id_host
 * @param {number} params.id_platform
 * @param {string} params.judul
 * @param {string} params.tanggal
 * @param {string} params.jam_mulai
 * @param {string} params.jam_selesai
 * @returns {Promise<Object>}
 */
export async function buatJadwal(params) {
  const { id_host, id_platform, judul, tanggal, jam_mulai, jam_selesai } = params;

  // Validasi jam_selesai > jam_mulai
  if (jam_selesai <= jam_mulai) {
    throw HttpError.badRequest('Jam selesai harus setelah jam mulai');
  }

  // Validasi platform aktif dan bertipe live/keduanya
  const platform = await queryOne(
    `SELECT id_platform, nama_platform, jenis FROM platform WHERE id_platform = ? AND status = 'aktif'`,
    [id_platform]
  );

  if (!platform) {
    throw HttpError.badRequest('Platform tidak ditemukan atau tidak aktif');
  }

  if (!['live', 'keduanya'].includes(platform.jenis)) {
    throw HttpError.badRequest('Platform harus bertipe live atau keduanya');
  }

  // Cek bentrok dengan jadwal lain milik host yang sama
  const [bentrok] = await query(
    `SELECT id_jadwal, judul, jam_mulai, jam_selesai, status
     FROM jadwal_live
     WHERE id_host = ? AND tanggal = ? AND status != 'dibatalkan' AND id_jadwal != ?
     HAVING NOT (jam_selesai <= ? OR jam_mulai >= ?)`,
    [id_host, tanggal, 0, jam_mulai, jam_selesai]
  );

  if (bentrok) {
    throw HttpError.conflict(
      `Jadwal bentrok dengan "${bentrok.judul}" (${bentrok.jam_mulai} - ${bentrok.jam_selesai})`,
      { jadwal_bentrok: bentrok }
    );
  }

  // Insert
  const result = await query(
    `INSERT INTO jadwal_live (id_host, id_platform, judul, tanggal, jam_mulai, jam_selesai, status)
     VALUES (?, ?, ?, ?, ?, ?, 'terjadwal')`,
    [id_host, id_platform, judul, tanggal, jam_mulai, jam_selesai]
  );

  return {
    id_jadwal: result.insertId,
    id_host,
    id_platform,
    judul,
    tanggal,
    jam_mulai,
    jam_selesai,
    status: 'terjadwal',
  };
}

/**
 * Ubah status jadwal live
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function ubahStatusJadwal(params) {
  const { id_jadwal, status_baru, id_user } = params;

  // Ambil jadwal
  const jadwal = await queryOne(
    `SELECT id_jadwal, id_host, status FROM jadwal_live WHERE id_jadwal = ?`,
    [id_jadwal]
  );

  if (!jadwal) {
    throw HttpError.notFound('Jadwal');
  }

  // Validasi kepemilikan
  if (jadwal.id_host !== id_user) {
    throw HttpError.forbidden('Anda bukan pemilik jadwal ini');
  }

  // Validasi transisi
  const allowed = TRANSISI_JADWAL[jadwal.status] || [];
  if (!allowed.includes(status_baru)) {
    throw HttpError.conflict(
      `Tidak dapat mengubah status dari '${jadwal.status}' ke '${status_baru}'`,
      { status_saat_ini: jadwal.status, status_diizinkan: allowed }
    );
  }

  // Cek apakah sudah punya laporan
  const [laporan] = await query(
    'SELECT id_laporan FROM laporan_live WHERE id_jadwal = ?',
    [id_jadwal]
  );

  if (status_baru === 'dibatalkan' && laporan.length > 0) {
    throw HttpError.conflict('Tidak dapat membatalkan jadwal yang sudah memiliki laporan');
  }

  // Update status
  await query(
    'UPDATE jadwal_live SET status = ? WHERE id_jadwal = ?',
    [status_baru, id_jadwal]
  );

  return {
    id_jadwal,
    status_sebelum: jadwal.status,
    status_baru,
  };
}

/**
 * Ambil daftar sesi yang belum dilaporkan
 * @param {number} idHost
 * @returns {Promise<Array>}
 */
export async function getSesiBelumDilaporkan(idHost) {
  return await query(
    `SELECT j.id_jadwal, j.judul, j.tanggal, j.jam_mulai, j.jam_selesai, j.status,
            p.nama_platform
     FROM jadwal_live j
     JOIN platform p ON j.id_platform = p.id_platform
     LEFT JOIN laporan_live l ON j.id_jadwal = l.id_jadwal
     WHERE j.id_host = ? AND l.id_laporan IS NULL AND j.status != 'dibatalkan'
     ORDER BY j.tanggal DESC, j.jam_mulai DESC`,
    [idHost]
  );
}

/**
 * Ambil daftar laporan live
 * @param {Object} options
 * @param {Object} user
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarLaporan(options = {}, user = null) {
  const { page = 1, limit = 20, id_host } = options;

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  // Host hanya melihat miliknya
  if (user && user.role === 'host') {
    conditions.push('j.id_host = ?');
    params.push(user.id_user);
  } else if (id_host) {
    conditions.push('j.id_host = ?');
    params.push(id_host);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM laporan_live l ${whereClause}`,
    params
  );
  const total = countResult.total;

  const data = await query(
    `SELECT l.id_laporan, l.id_jadwal, j.judul, j.tanggal, j.id_host, u.nama as nama_host,
            l.views, l.likes, l.comments, l.shares, l.produk_terjual, l.total_penjualan,
            l.created_at
     FROM laporan_live l
     JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
     JOIN users u ON j.id_host = u.id_user
     ${whereClause}
     ORDER BY l.created_at DESC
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
    },
  };
}

/**
 * Ambil detail laporan live
 * @param {number} idLaporan
 * @param {Object} user
 * @returns {Promise<Object|null>}
 */
export async function getDetailLaporan(idLaporan, user = null) {
  const laporan = await queryOne(
    `SELECT l.id_laporan, l.id_jadwal, j.id_host, j.judul, j.tanggal, j.jam_mulai, j.jam_selesai,
            u.nama as nama_host, p.nama_platform,
            l.views, l.likes, l.comments, l.shares, l.produk_terjual, l.total_penjualan,
            l.created_at
     FROM laporan_live l
     JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
     JOIN users u ON j.id_host = u.id_user
     JOIN platform p ON j.id_platform = p.id_platform
     WHERE l.id_laporan = ?`,
    [idLaporan]
  );

  if (!laporan) return null;

  // Host tidak bisa melihat laporan orang lain
  if (user && user.role === 'host' && laporan.id_host !== user.id_user) {
    return null;
  }

  return laporan;
}

/**
 * Buat laporan live baru
 * @param {Object} params
 * @param {number} params.id_jadwal
 * @param {number} params.views
 * @param {number} params.likes
 * @param {number} params.comments
 * @param {number} params.shares
 * @param {number} params.produk_terjual
 * @param {number} params.total_penjualan
 * @param {number} params.id_user - ID user (host) yang membuat
 * @returns {Promise<Object>}
 */
export async function buatLaporan(params) {
  const { id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan, id_user } = params;

  return await withTransaction(async (connection) => {
    // 1. Validasi jadwal ada
    const [jadwalRows] = await connection.execute(
      'SELECT id_jadwal, id_host, status FROM jadwal_live WHERE id_jadwal = ? FOR UPDATE',
      [id_jadwal]
    );

    if (jadwalRows.length === 0) {
      throw HttpError.notFound('Jadwal');
    }

    const jadwal = jadwalRows[0];

    // 2. Validasi kepemilikan
    if (jadwal.id_host !== id_user) {
      throw HttpError.forbidden('Anda bukan pemilik jadwal ini');
    }

    // 3. Validasi jadwal tidak dibatalkan
    if (jadwal.status === 'dibatalkan') {
      throw HttpError.badRequest('Tidak bisa membuat laporan untuk jadwal yang dibatalkan');
    }

    // 4. Cek belum ada laporan
    const [existing] = await connection.execute(
      'SELECT id_laporan FROM laporan_live WHERE id_jadwal = ?',
      [id_jadwal]
    );

    if (existing.length > 0) {
      throw HttpError.conflict('Laporan untuk sesi ini sudah ada', { id_laporan: existing[0].id_laporan });
    }

    // 5. Insert laporan
    const [result] = await connection.execute(
      `INSERT INTO laporan_live (id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan]
    );

    const idLaporan = result.insertId;

    // 6. Update status jadwal menjadi selesai
    await connection.execute(
      "UPDATE jadwal_live SET status = 'selesai' WHERE id_jadwal = ?",
      [id_jadwal]
    );

    // 7. Hitung dan simpan bonus
    const bonusResult = await hitungDanSimpanBonus(idLaporan, connection);

    return {
      id_laporan: idLaporan,
      id_jadwal,
      views,
      likes,
      comments,
      shares,
      produk_terjual,
      total_penjualan,
      bonus: bonusResult,
    };
  });
}

/**
 * Ubah laporan live
 * @param {Object} params
 * @returns {Promise<Object>}
 */
export async function ubahLaporan(params) {
  const { id_laporan, views, likes, comments, shares, produk_terjual, total_penjualan, id_user } = params;

  return await withTransaction(async (connection) => {
    // 1. Ambil laporan
    const [laporanRows] = await connection.execute(
      `SELECT l.id_laporan, l.id_jadwal, l.views, l.likes, l.comments, l.shares,
              l.produk_terjual, l.total_penjualan, j.id_host
       FROM laporan_live l
       JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
       WHERE l.id_laporan = ? FOR UPDATE`,
      [id_laporan]
    );

    if (laporanRows.length === 0) {
      throw HttpError.notFound('Laporan');
    }

    const laporan = laporanRows[0];

    // 2. Validasi kepemilikan
    if (laporan.id_host !== id_user) {
      throw HttpError.forbidden('Anda bukan pemilik laporan ini');
    }

    // 3. Build update query
    const updates = [];
    const updateValues = [];

    if (views !== undefined) {
      updates.push('views = ?');
      updateValues.push(views);
    }
    if (likes !== undefined) {
      updates.push('likes = ?');
      updateValues.push(likes);
    }
    if (comments !== undefined) {
      updates.push('comments = ?');
      updateValues.push(comments);
    }
    if (shares !== undefined) {
      updates.push('shares = ?');
      updateValues.push(shares);
    }
    if (produk_terjual !== undefined) {
      updates.push('produk_terjual = ?');
      updateValues.push(produk_terjual);
    }
    if (total_penjualan !== undefined) {
      updates.push('total_penjualan = ?');
      updateValues.push(total_penjualan);
    }

    if (updates.length === 0) {
      throw HttpError.badRequest('Minimal satu field harus diubah');
    }

    updateValues.push(id_laporan);

    // 4. Update laporan
    await connection.execute(
      `UPDATE laporan_live SET ${updates.join(', ')} WHERE id_laporan = ?`,
      updateValues
    );

    // 5. Hitung ulang bonus
    const bonusResult = await hitungDanSimpanBonus(id_laporan, connection);

    return {
      id_laporan,
      bonus_diperbarui: bonusResult,
    };
  });
}

export default {
  TRANSISI_JADWAL,
  getDaftarJadwal,
  getDetailJadwal,
  buatJadwal,
  ubahStatusJadwal,
  getSesiBelumDilaporkan,
  getDaftarLaporan,
  getDetailLaporan,
  buatLaporan,
  ubahLaporan,
};
