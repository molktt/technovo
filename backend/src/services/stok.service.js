// Service stok - pengelolaan stok produk dengan transaksi
import { withTransaction, query, queryOne } from '../config/db.js';
import { kirimNotifikasiStok } from './notifikasi.service.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Ambil detail produk dengan kunci baris untuk update
 * @param {Object} connection - Koneksi transaksi
 * @param {number} produkId - ID produk
 * @returns {Promise<Object>}
 */
async function getProdukForUpdate(connection, produkId) {
  const [rows] = await connection.execute(
    `SELECT id_produk, kode_sku, nama_produk, stok, stok_minimum
     FROM produk WHERE id_produk = ? FOR UPDATE`,
    [produkId]
  );
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Update stok produk
 * @param {Object} connection - Koneksi transaksi
 * @param {number} produkId - ID produk
 * @param {number} newStok - Stok baru
 */
async function updateStokProduk(connection, produkId, newStok) {
  await connection.execute(
    `UPDATE produk SET stok = ? WHERE id_produk = ?`,
    [newStok, produkId]
  );
}

/**
 * Tulis riwayat perubahan stok
 * @param {Object} connection - Koneksi transaksi
 * @param {Object} params - Parameter riwayat
 */
async function writeRiwayatStok(connection, params) {
  const {
    id_produk,
    id_user,
    tipe,
    jumlah,
    stok_sebelum,
    stok_sesudah,
    keterangan,
  } = params;

  await connection.execute(
    `INSERT INTO riwayat_stok (id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan || null]
  );
}

/**
 * Ubah stok produk (masuk, keluar, atau penyesuaian)
 * Dalam transaksi dengan row locking
 *
 * @param {Object} params - Parameter perubahan stok
 * @param {number} params.id_produk - ID produk
 * @param {number} params.id_user - ID user yang melakukan
 * @param {string} params.tipe - 'masuk', 'keluar', atau 'penyesuaian'
 * @param {number} params.jumlah - Jumlah perubahan
 * @param {string|null} params.keterangan - Keterangan perubahan
 * @returns {Promise<Object>} - Hasil perubahan stok
 */
export async function ubahStok(params) {
  const { id_produk, id_user, tipe, jumlah, keterangan, connection: externalConnection = null } = params;

  // Validasi input
  if (!id_produk || !id_user || !tipe || !jumlah) {
    throw HttpError.badRequest('Parameter tidak lengkap');
  }

  if (!['masuk', 'keluar', 'penyesuaian'].includes(tipe)) {
    throw HttpError.badRequest('Tipe harus masuk, keluar, atau penyesuaian');
  }

  if (jumlah <= 0) {
    throw HttpError.badRequest('Jumlah harus positif');
  }

  // Untuk penyesuaian, keterangan wajib
  if (tipe === 'penyesuaian' && !keterangan) {
    throw HttpError.badRequest('Keterangan wajib untuk penyesuaian stok');
  }

  const ubahDenganKoneksi = async (connection) => {
    // Kunci baris produk
    const produk = await getProdukForUpdate(connection, id_produk);

    if (!produk) {
      throw HttpError.notFound('Produk');
    }

    const stok_sebelum = produk.stok;
    let stok_sesudah;

    // Hitung stok baru berdasarkan tipe
    if (tipe === 'masuk') {
      stok_sesudah = stok_sebelum + jumlah;
    } else if (tipe === 'keluar') {
      stok_sesudah = stok_sebelum - jumlah;
      // Tolak jika stok akan negatif
      if (stok_sesudah < 0) {
        throw HttpError.conflict(
          `Stok tidak mencukupi. Stok tersedia: ${stok_sebelum}, diminta: ${jumlah}`
        );
      }
    } else if (tipe === 'penyesuaian') {
      // Penyesuaian menetapkan stok baru langsung
      if (jumlah < 0) {
        throw HttpError.badRequest('Penyesuaian stok tidak boleh negatif');
      }
      stok_sesudah = jumlah;
    }

    // Update stok produk
    await updateStokProduk(connection, id_produk, stok_sesudah);

    // Tulis riwayat
    await writeRiwayatStok(connection, {
      id_produk,
      id_user,
      tipe,
      jumlah,
      stok_sebelum,
      stok_sesudah,
      keterangan,
    });

    return {
      id_produk,
      nama_produk: produk.nama_produk,
      kode_sku: produk.kode_sku,
      tipe,
      jumlah,
      stok_sebelum,
      stok_sesudah,
    };
  };
  const result = externalConnection ? await ubahDenganKoneksi(externalConnection) : await withTransaction(ubahDenganKoneksi);

  // Kirim notifikasi jika stok melewati minimum dari atas ke bawah
  // (hanya saat keluar, dan crossing dari >= minimum ke < minimum)
  if (tipe === 'keluar' && !externalConnection) {
    const produk = await queryOne(
      `SELECT id_produk, nama_produk, stok, stok_minimum FROM produk WHERE id_produk = ?`,
      [id_produk]
    );

    // Cek apakah baru saja melewati batas minimum
    // Bandingkan dengan result.stok_sesudah (stok baru) vs result.stok_sebelum (stok lama)
    // Kirim notifikasi jika:
    // - stok baru < stok_minimum DAN
    // - stok lama >= stok_minimum
    if (produk && produk.stok < produk.stok_minimum && result.stok_sebelum >= produk.stok_minimum) {
      const isHabis = produk.stok === 0;
      await kirimNotifikasiStok(produk, isHabis);
    }
  }

  return result;
}

/**
 * Ambil daftar stok dengan filter dan paginasi
 * @param {Object} options - Opsi query
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarStok(options = {}) {
  const {
    page = 1,
    limit = 20,
    search,
    status, // 'habis', 'menipis', 'aman'
    id_kategori,
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  // Pencarian
  if (search) {
    conditions.push('(p.nama_produk LIKE ? OR p.kode_sku LIKE ?)');
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm);
  }

  // Filter status
  if (status === 'habis') {
    conditions.push('p.stok = 0');
  } else if (status === 'menipis') {
    conditions.push('p.stok > 0 AND p.stok <= p.stok_minimum');
  } else if (status === 'aman') {
    conditions.push('p.stok > p.stok_minimum');
  }

  // Filter kategori
  if (id_kategori) {
    conditions.push('p.id_kategori = ?');
    params.push(id_kategori);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count query
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM produk p ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data query
  const data = await query(
    `SELECT p.id_produk, p.kode_sku, p.nama_produk, p.stok, p.stok_minimum,
            p.harga_jual, p.status,
            k.id_kategori, k.nama_kategori,
            ko.id_kondisi, ko.nama_kondisi
     FROM produk p
     LEFT JOIN kategori_produk k ON p.id_kategori = k.id_kategori
     LEFT JOIN kondisi_produk ko ON p.id_kondisi = ko.id_kondisi
     ${whereClause}
     ORDER BY
       CASE
         WHEN p.stok = 0 THEN 1
         WHEN p.stok <= p.stok_minimum THEN 2
         ELSE 3
       END,
       p.nama_produk ASC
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
 * Ambil ringkasan stok
 * @returns {Promise<Object>}
 */
export async function getRingkasanStok() {
  const [habis] = await query(
    `SELECT COUNT(*) as count FROM produk WHERE stok = 0`
  );
  const [menipis] = await query(
    `SELECT COUNT(*) as count FROM produk WHERE stok > 0 AND stok <= stok_minimum`
  );
  const [aman] = await query(
    `SELECT COUNT(*) as count FROM produk WHERE stok > stok_minimum`
  );
  const [totalProduk] = await query(
    `SELECT COUNT(*) as count FROM produk WHERE status = 'aktif'`
  );
  const [totalNilai] = await query(
    `SELECT SUM(stok * harga_jual) as total FROM produk WHERE status = 'aktif'`
  );

  return {
    total_produk_aktif: totalProduk.count,
    stok_habis: habis.count,
    stok_menipis: menipis.count,
    stok_aman: aman.count,
    total_nilai_stok: totalNilai.total || 0,
  };
}

/**
 * Ambil riwayat perubahan stok
 * @param {Object} options - Opsi query
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getRiwayatStok(options = {}) {
  const {
    page = 1,
    limit = 20,
    id_produk,
    tipe, // 'masuk', 'keluar', 'penyesuaian'
    tanggal_dari,
    tanggal_sampai,
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  // Filter produk
  if (id_produk) {
    conditions.push('r.id_produk = ?');
    params.push(id_produk);
  }

  // Filter tipe
  if (tipe) {
    conditions.push('r.tipe = ?');
    params.push(tipe);
  }

  // Filter tanggal
  if (tanggal_dari) {
    conditions.push('r.tanggal >= ?');
    params.push(tanggal_dari);
  }
  if (tanggal_sampai) {
    conditions.push('r.tanggal <= ?');
    params.push(tanggal_sampai);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count query
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM riwayat_stok r ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data query
  const data = await query(
    `SELECT r.id_riwayat, r.id_produk, p.kode_sku, p.nama_produk,
            r.tipe, r.jumlah, r.stok_sebelum, r.stok_sesudah,
            r.keterangan, r.tanggal,
            u.id_user, u.nama as nama_user
     FROM riwayat_stok r
     JOIN produk p ON r.id_produk = p.id_produk
     JOIN users u ON r.id_user = u.id_user
     ${whereClause}
     ORDER BY r.tanggal DESC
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

export default {
  ubahStok,
  getDaftarStok,
  getRingkasanStok,
  getRiwayatStok,
};
