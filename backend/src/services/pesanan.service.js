// Service pesanan - pengelolaan pesanan marketplace
import { withTransaction, query, queryOne } from '../config/db.js';
import { ubahStok } from './stok.service.js';
import { kirimNotifikasiLeaderAdmin } from './notifikasi.service.js';
import { HttpError } from '../utils/httpError.js';
import { hitungDanSimpanBonus } from './bonus.service.js';

/**
 * Konstanta transisi status pesanan
 * Kunci: status saat ini, Nilai: array status yang diizinkan
 */
export const TRANSISI_STATUS = {
  baru: ['diproses', 'dibatalkan'],
  diproses: ['dikirim', 'dibatalkan'],
  dikirim: ['selesai', 'dibatalkan'],
  selesai: [], // Status final
  dibatalkan: [], // Status final
};

/**
 * Daftar status pesanan
 */
export const STATUS_PESANAN = ['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'];

/**
 * Gabung item pesanan dengan produk yang sama
 * @param {Array} items - Array item [{id_produk, qty, harga_satuan}]
 * @returns {Array} Array item yang sudah digabung
 */
export function gabungItem(items) {
  const grouped = new Map();

  for (const item of items) {
    const key = item.id_produk;
    if (grouped.has(key)) {
      // Produk sama - gabung qty
      const existing = grouped.get(key);
      existing.qty += item.qty;
      // Harga tidak dijumlahkan, tetap yang pertama
    } else {
      // Produk baru
      grouped.set(key, { ...item });
    }
  }

  return Array.from(grouped.values());
}

/**
 * Validasi transisi status
 * @param {string} statusSekarang - Status saat ini
 * @param {string} statusBaru - Status baru yang diminta
 * @returns {Object} {valid: boolean, allowed: string[]}
 */
export function validasiTransisiStatus(statusSekarang, statusBaru) {
  const allowed = TRANSISI_STATUS[statusSekarang] || [];
  return {
    valid: allowed.includes(statusBaru),
    allowed,
  };
}

/**
 * Format nomor pesanan otomatis
 * Format: TCH-YYYYMMDD-XXXXXX
 * @returns {string}
 */
export function generateNomorPesanan() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  return `TCH-${dateStr}-${random}`;
}

/**
 * Buat pesanan baru
 * @param {Object} params - Parameter pesanan
 * @param {number} params.id_pelanggan - ID pelanggan
 * @param {number} params.id_platform - ID platform
 * @param {string} params.tanggal_pesanan - Tanggal pesanan (opsional)
 * @param {string} params.no_pesanan - Nomor pesanan (opsional)
 * @param {Array} params.items - Array item [{id_produk, qty, harga_satuan}]
 * @param {number} params.id_user - ID user yang membuat
 * @param {boolean} params.potongStok - Apakah potong stok (default true)
 * @returns {Promise<Object>} Data pesanan yang dibuat
 */
export async function buatPesanan(params) {
  const {
    id_pelanggan,
    id_platform,
    tanggal_pesanan,
    no_pesanan,
    items,
    id_laporan_live = null,
    id_user,
    potongStok = true,
  } = params;

  // Validasi input dasar
  if (!id_pelanggan || !id_platform || !items || items.length === 0) {
    throw HttpError.badRequest('Parameter tidak lengkap');
  }

  // Gabung item dengan produk yang sama
  const itemsGabungan = gabungItem(items);

  // Generate nomor pesanan jika tidak diisi
  const nomorPesanan = no_pesanan || generateNomorPesanan();
  const tanggal = tanggal_pesanan || new Date().toISOString().slice(0, 19).replace('T', ' ');

  const result = await withTransaction(async (connection) => {
    if (id_laporan_live) {
      const [laporanRows] = await connection.execute(
        `SELECT id_laporan FROM laporan_live WHERE id_laporan = ? FOR UPDATE`,
        [id_laporan_live]
      );
      if (!laporanRows.length) throw HttpError.notFound('Sesi laporan live');
    }
    // 1. Validasi pelanggan ada
    const [pelangganRows] = await connection.execute(
      'SELECT id_pelanggan, nama FROM pelanggan WHERE id_pelanggan = ?',
      [id_pelanggan]
    );
    if (pelangganRows.length === 0) {
      throw HttpError.notFound('Pelanggan');
    }

    // 2. Validasi platform aktif
    const [platformRows] = await connection.execute(
      'SELECT id_platform FROM platform WHERE id_platform = ? AND status = ?',
      [id_platform, 'aktif']
    );
    if (platformRows.length === 0) {
      throw HttpError.badRequest('Platform tidak ditemukan atau tidak aktif');
    }

    // 3. Validasi semua produk ada dan aktif, ambil harga jika tidak diisi
    const validatedItems = [];
    for (const item of itemsGabungan) {
      const [produkRows] = await connection.execute(
        'SELECT id_produk, kode_sku, nama_produk, harga_jual, stok FROM produk WHERE id_produk = ? AND status = ?',
        [item.id_produk, 'aktif']
      );

      if (produkRows.length === 0) {
        throw HttpError.notFound(`Produk dengan ID ${item.id_produk}`);
      }

      const produk = produkRows[0];
      validatedItems.push({
        ...item,
        kode_sku: produk.kode_sku,
        nama_produk: produk.nama_produk,
        harga_satuan: item.harga_satuan || produk.harga_jual,
      });
    }

    // 4. Jika potongStok, kunci semua produk dan validasi stok
    const stokInfo = new Map();
    if (potongStok) {
      for (const item of validatedItems) {
        const [produkRows] = await connection.execute(
          'SELECT id_produk, stok, stok_minimum FROM produk WHERE id_produk = ? FOR UPDATE',
          [item.id_produk]
        );

        if (produkRows.length === 0) {
          throw HttpError.notFound(`Produk dengan ID ${item.id_produk}`);
        }

        const produk = produkRows[0];
        const stokBaru = produk.stok - item.qty;

        if (stokBaru < 0) {
          throw HttpError.conflict(
            `Stok tidak mencukupi untuk ${produk.id_produk}. Stok tersedia: ${produk.stok}, diminta: ${item.qty}`
          );
        }

        stokInfo.set(item.id_produk, {
          stok_sebelum: produk.stok,
          stok_sesudah: stokBaru,
        });
      }
    }

    // 5. Hitung total_item dan total_harga
    let totalItem = 0;
    let totalHarga = 0;
    const detailPesanan = [];

    for (const item of validatedItems) {
      const subtotal = item.qty * item.harga_satuan;
      totalItem += item.qty;
      totalHarga += subtotal;
      detailPesanan.push({
        id_produk: item.id_produk,
        qty: item.qty,
        harga_satuan: item.harga_satuan,
        subtotal,
      });
    }

    // 6. Insert pesanan
    const [insertResult] = await connection.execute(
      `INSERT INTO pesanan (no_pesanan, id_pelanggan, id_platform, id_user, id_laporan_live, tanggal_pesanan, total_item, total_harga, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'baru')`,
      [nomorPesanan, id_pelanggan, id_platform, id_user, id_laporan_live, tanggal, totalItem, totalHarga]
    );

    const idPesanan = insertResult.insertId;

    // 7. Insert detail pesanan
    for (const item of detailPesanan) {
      await connection.execute(
        `INSERT INTO detail_pesanan (id_pesanan, id_produk, qty, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [idPesanan, item.id_produk, item.qty, item.harga_satuan, item.subtotal]
      );
    }

    // 8. Update stok produk jika potongStok
    if (potongStok) {
      for (const item of validatedItems) {
        const info = stokInfo.get(item.id_produk);
        await connection.execute(
          'UPDATE produk SET stok = ? WHERE id_produk = ?',
          [info.stok_sesudah, item.id_produk]
        );

        // Tulis riwayat stok
        await connection.execute(
          `INSERT INTO riwayat_stok (id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan)
           VALUES (?, ?, 'keluar', ?, ?, ?, ?)`,
          [item.id_produk, id_user, item.qty, info.stok_sebelum, info.stok_sesudah, `Penjualan ${nomorPesanan}`]
        );
      }
    }

    return {
      id_pesanan: idPesanan,
      no_pesanan: nomorPesanan,
      id_pelanggan,
      id_platform,
      id_user,
      tanggal_pesanan: tanggal,
      total_item: totalItem,
      total_harga: totalHarga,
      status: 'baru',
      id_laporan_live,
      items: detailPesanan,
    };
  });

  return result;
}

/**
 * Ubah status pesanan
 * @param {Object} params - Parameter
 * @param {number} params.id_pesanan - ID pesanan
 * @param {string} params.status - Status baru
 * @param {boolean} params.kembalikan_stok - Apakah kembalikan stok saat pembatalan
 * @param {number} params.id_user - ID user yang mengubah
 * @returns {Promise<Object>} Data pesanan yang diperbarui
 */
export async function ubahStatusPesanan(params) {
  const { id_pesanan, status, kembalikan_stok = true, id_user } = params;

  if (!id_pesanan || !status) {
    throw HttpError.badRequest('ID pesanan dan status wajib diisi');
  }

  // Validasi status valid
  if (!STATUS_PESANAN.includes(status)) {
    throw HttpError.badRequest('Status tidak valid');
  }

  const result = await withTransaction(async (connection) => {
    // 1. Ambil data pesanan dengan kunci baris
    const [pesananRows] = await connection.execute(
      `SELECT p.id_pesanan, p.no_pesanan, p.status, p.id_pelanggan, p.total_item, p.id_laporan_live,
              pl.nama as nama_pelanggan
       FROM pesanan p
       JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
       WHERE p.id_pesanan = ? FOR UPDATE`,
      [id_pesanan]
    );

    if (pesananRows.length === 0) {
      throw HttpError.notFound('Pesanan');
    }

    const pesanan = pesananRows[0];

    // 2. Validasi transisi status
    const { valid, allowed } = validasiTransisiStatus(pesanan.status, status);
    if (!valid) {
      throw HttpError.conflict(
        `Tidak dapat mengubah status dari '${pesanan.status}' ke '${status}'`,
        { status_saat_ini: pesanan.status, status_diizinkan: allowed }
      );
    }

    // 3. Jika pembatalan dan kembalikan_stok, kembalikan stok
    if (status === 'dibatalkan' && kembalikan_stok && pesanan.status !== 'dibatalkan') {
      // Ambil detail pesanan
      const [detailRows] = await connection.execute(
        'SELECT id_produk, qty FROM detail_pesanan WHERE id_pesanan = ?',
        [id_pesanan]
      );

      // Kembalikan stok untuk setiap item
      for (const item of detailRows) {
        // Kunci produk
        const [produkRows] = await connection.execute(
          'SELECT id_produk, stok FROM produk WHERE id_produk = ? FOR UPDATE',
          [item.id_produk]
        );

        if (produkRows.length > 0) {
          const produk = produkRows[0];
          const stokBaru = produk.stok + item.qty;

          await connection.execute(
            'UPDATE produk SET stok = ? WHERE id_produk = ?',
            [stokBaru, item.id_produk]
          );

          await connection.execute(
            `INSERT INTO riwayat_stok (id_produk, id_user, tipe, jumlah, stok_sebelum, stok_sesudah, keterangan)
             VALUES (?, ?, 'masuk', ?, ?, ?, ?)`,
            [item.id_produk, id_user, item.qty, produk.stok, stokBaru, `Pembatalan ${pesanan.no_pesanan}`]
          );
        }
      }
    }

    // 4. Update status pesanan
    await connection.execute(
      'UPDATE pesanan SET status = ? WHERE id_pesanan = ?',
      [status, id_pesanan]
    );

    return {
      ...pesanan,
      status_sebelum: pesanan.status,
      status_baru: status,
    };
  });

  if (result.id_laporan_live) {
    await hitungDanSimpanBonus(result.id_laporan_live);
  }

  // 5. Kirim notifikasi jika pembatalan
  if (result.status_baru === 'dibatalkan') {
    const pesan = `Pesanan ${result.no_pesanan} dari ${result.nama_pelanggan} telah dibatalkan`;
    await kirimNotifikasiLeaderAdmin('Pesanan Dibatalkan', pesan);
  }

  return result;
}

/**
 * Ambil daftar pesanan dengan filter dan paginasi
 * @param {Object} options - Opsi query
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getDaftarPesanan(options = {}) {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    id_platform,
    id_pelanggan,
    tanggal_dari,
    tanggal_sampai,
  } = options;

  const offset = (page - 1) * limit;
  const conditions = ['1=1'];
  const params = [];

  // Pencarian
  if (search) {
    conditions.push(`(p.no_pesanan LIKE ? OR pl.nama LIKE ? OR EXISTS (
      SELECT 1 FROM detail_pesanan dp
      JOIN produk pr ON dp.id_produk = pr.id_produk
      WHERE dp.id_pesanan = p.id_pesanan AND pr.nama_produk LIKE ?
    ))`);
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm);
  }

  // Filter status
  if (status) {
    conditions.push('p.status = ?');
    params.push(status);
  }

  // Filter platform
  if (id_platform) {
    conditions.push('p.id_platform = ?');
    params.push(id_platform);
  }

  // Filter pelanggan
  if (id_pelanggan) {
    conditions.push('p.id_pelanggan = ?');
    params.push(id_pelanggan);
  }

  // Filter tanggal
  if (tanggal_dari) {
    conditions.push('p.tanggal_pesanan >= ?');
    params.push(tanggal_dari);
  }
  if (tanggal_sampai) {
    conditions.push('p.tanggal_pesanan <= ?');
    params.push(tanggal_sampai);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  // Count query
  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM pesanan p
     JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
     ${whereClause}`,
    params
  );
  const total = countResult.total;

  // Data query
  const data = await query(
    `SELECT p.id_pesanan, p.no_pesanan, p.tanggal_pesanan, p.total_item, p.total_harga, p.status,
            (SELECT GROUP_CONCAT(DISTINCT pr.nama_produk ORDER BY pr.nama_produk SEPARATOR ', ')
             FROM detail_pesanan dp
             JOIN produk pr ON dp.id_produk = pr.id_produk
             WHERE dp.id_pesanan = p.id_pesanan) as nama_produk,
            p.id_pelanggan, pl.nama as nama_pelanggan,
            p.id_platform, plf.nama_platform,
            p.id_user, u.nama as nama_user,
            p.created_at
     FROM pesanan p
     JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
     JOIN platform plf ON p.id_platform = plf.id_platform
     JOIN users u ON p.id_user = u.id_user
     ${whereClause}
     ORDER BY p.tanggal_pesanan DESC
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
 * Ambil detail pesanan lengkap dengan item
 * @param {number} idPesanan - ID pesanan
 * @returns {Promise<Object|null>}
 */
export async function getDetailPesanan(idPesanan) {
  const pesanan = await queryOne(
    `SELECT p.id_pesanan, p.no_pesanan, p.tanggal_pesanan, p.total_item, p.total_harga, p.status,
            p.id_laporan_live, j.judul as judul_sesi_live, j.id_host, hu.nama as nama_host,
            p.id_pelanggan, pl.nama as nama_pelanggan, pl.no_hp as hp_pelanggan, pl.email as email_pelanggan, pl.kota as kota_pelanggan,
            p.id_platform, plf.nama_platform, plf.jenis as jenis_platform,
            p.id_user, u.nama as nama_user,
            p.created_at
     FROM pesanan p
     JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
     JOIN platform plf ON p.id_platform = plf.id_platform
     JOIN users u ON p.id_user = u.id_user
     LEFT JOIN laporan_live ll ON p.id_laporan_live = ll.id_laporan
     LEFT JOIN jadwal_live j ON ll.id_jadwal = j.id_jadwal
     LEFT JOIN users hu ON j.id_host = hu.id_user
     WHERE p.id_pesanan = ?`,
    [idPesanan]
  );

  if (!pesanan) {
    return null;
  }

  const items = await query(
    `SELECT dp.id_detail, dp.id_produk, pr.kode_sku, pr.nama_produk,
            dp.qty, dp.harga_satuan, dp.subtotal
     FROM detail_pesanan dp
     JOIN produk pr ON dp.id_produk = pr.id_produk
     WHERE dp.id_pesanan = ?
     ORDER BY dp.id_detail`,
    [idPesanan]
  );

  return {
    ...pesanan,
    nama_host: pesanan.nama_host || null,
    items,
  };
}

export default {
  TRANSISI_STATUS,
  STATUS_PESANAN,
  gabungItem,
  validasiTransisiStatus,
  generateNomorPesanan,
  buatPesanan,
  ubahStatusPesanan,
  getDaftarPesanan,
  getDetailPesanan,
};
