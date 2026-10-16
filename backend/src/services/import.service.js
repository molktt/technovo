// Service import - operasi database untuk import
import { query, queryOne, withTransaction } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import {
  bacaWorkbook,
  barisKeObjek,
  siapkanPesanan,
  siapkanLaporanLive,
} from './import.parser.js';
import { buatJadwal, buatLaporan } from './laporanLive.service.js';

/**
 * Cari atau buat pelanggan berdasarkan no_hp atau nama
 * @param {Object} connection - Koneksi transaksi
 * @param {string} nama - Nama pelanggan
 * @param {string|null} noHp - Nomor HP
 * @returns {Promise<number>} ID pelanggan
 */
async function cariBuatPelanggan(connection, nama, noHp) {
  // Cari berdasarkan no_hp dulu
  if (noHp) {
    const [existingByHp] = await connection.execute(
      'SELECT id_pelanggan FROM pelanggan WHERE no_hp = ?',
      [noHp]
    );
    if (existingByHp.length > 0) {
      return existingByHp[0].id_pelanggan;
    }
  }

  // Cari berdasarkan nama
  const [existingByNama] = await connection.execute(
    'SELECT id_pelanggan FROM pelanggan WHERE nama = ?',
    [nama]
  );
  if (existingByNama.length > 0) {
    return existingByNama[0].id_pelanggan;
  }

  // Buat baru
  const [result] = await connection.execute(
    'INSERT INTO pelanggan (nama, no_hp) VALUES (?, ?)',
    [nama, noHp]
  );
  return result.insertId;
}

/**
 * Import pesanan dari file Excel
 * @param {Buffer} buffer - Buffer file Excel
 * @param {Object} options - Opsi import
 * @param {number} options.idUser - ID user yang import
 * @param {boolean} options.potongStok - Apakah potong stok
 * @returns {Promise<Object>}
 */
export async function importPesanan(buffer, options = {}) {
  const { idUser, potongStok = true } = options;

  // Parse file
  const parseResult = await bacaWorkbook(buffer, { jenis: 'pesanan' });
  if (parseResult.errors.length > 0) {
    return {
      total_baris: 0,
      baris_berhasil: 0,
      baris_gagal: parseResult.errors.length,
      errors: parseResult.errors.slice(0, 200),
      status: 'gagal',
    };
  }

  // Konversi baris ke objek
  const barisData = parseResult.rows.map(row => barisKeObjek(parseResult.headers, row));

  // Validasi data
  const { data, errors } = siapkanPesanan(barisData);
  if (errors.length > 0) {
    return {
      total_baris: barisData.length,
      baris_berhasil: 0,
      baris_gagal: errors.length,
      errors: errors.slice(0, 200),
      status: 'gagal',
    };
  }

  // Group berdasarkan no_pesanan
  const pesananMap = new Map();
  for (const item of data) {
    if (!pesananMap.has(item.no_pesanan)) {
      pesananMap.set(item.no_pesanan, {
        no_pesanan: item.no_pesanan,
        tanggal_pesanan: item.tanggal_pesanan,
        nama_pelanggan: item.nama_pelanggan,
        nama_platform: item.nama_platform,
        no_hp: item.no_hp,
        kota: item.kota,
        items: [],
      });
    }
    pesananMap.get(item.no_pesanan).items.push({
      kode_sku: item.kode_sku,
      qty: item.qty,
      harga_satuan: item.harga_satuan,
    });
  }

  let barisBerhasil = 0;
  let barisGagal = 0;
  const allErrors = [];

  // Proses setiap pesanan dalam transaksi sendiri
  for (const [noPesanan, pesanan] of pesananMap) {
    try {
      await withTransaction(async (connection) => {
        // Cek apakah no_pesanan sudah ada
        const [existing] = await connection.execute(
          'SELECT id_pesanan FROM pesanan WHERE no_pesanan = ?',
          [noPesanan]
        );

        if (existing.length > 0) {
          throw new Error(`Pesanan ${noPesanan} sudah ada`);
        }

        // Cari/buat platform
        const [platformRows] = await connection.execute(
          'SELECT id_platform FROM platform WHERE nama_platform = ? AND status = ?',
          [pesanan.nama_platform, 'aktif']
        );

        if (platformRows.length === 0) {
          throw new Error(`Platform "${pesanan.nama_platform}" tidak ditemukan`);
        }
        const idPlatform = platformRows[0].id_platform;

        // Cari/buat pelanggan
        const idPelanggan = await cariBuatPelanggan(connection, pesanan.nama_pelanggan, pesanan.no_hp);

        // Insert pesanan
        const [pesananResult] = await connection.execute(
          `INSERT INTO pesanan (no_pesanan, id_pelanggan, id_platform, id_user, tanggal_pesanan, status)
           VALUES (?, ?, ?, ?, ?, 'selesai')`,
          [pesanan.no_pesanan, idPelanggan, idPlatform, idUser, pesanan.tanggal_pesanan]
        );
        const idPesanan = pesananResult.insertId;

        // Insert detail dan potong stok
        let totalItem = 0;
        let totalHarga = 0;

        for (const item of pesanan.items) {
          // Cari produk
          const [produkRows] = await connection.execute(
            'SELECT id_produk, harga_jual, stok FROM produk WHERE kode_sku = ? AND status = ?',
            [item.kode_sku, 'aktif']
          );

          if (produkRows.length === 0) {
            throw new Error(`Produk "${item.kode_sku}" tidak ditemukan`);
          }

          const produk = produkRows[0];
          const hargaSatuan = item.harga_satuan || Number(produk.harga_jual);

          // Potong stok jika diminta
          if (potongStok) {
            if (produk.stok < item.qty) {
              throw new Error(`Stok tidak cukup untuk ${item.kode_sku}`);
            }
            await connection.execute(
              'UPDATE produk SET stok = stok - ? WHERE id_produk = ?',
              [item.qty, produk.id_produk]
            );
          }

          // Insert detail
          const subtotal = hargaSatuan * item.qty;
          await connection.execute(
            `INSERT INTO detail_pesanan (id_pesanan, id_produk, qty, harga_satuan, subtotal)
             VALUES (?, ?, ?, ?, ?)`,
            [idPesanan, produk.id_produk, item.qty, hargaSatuan, subtotal]
          );

          totalItem += item.qty;
          totalHarga += subtotal;
        }

        // Update total pesanan
        await connection.execute(
          'UPDATE pesanan SET total_item = ?, total_harga = ? WHERE id_pesanan = ?',
          [totalItem, totalHarga, idPesanan]
        );

        // Hitung baris berhasil
        barisBerhasil += pesanan.items.length;
      });
    } catch (error) {
      barisGagal += pesanan.items.length;
      allErrors.push({
        baris: -1, // Tidak bisa tentukan baris
        pesan: `Pesanan ${noPesanan}: ${error.message}`,
      });
    }
  }

  // Simpan riwayat import
  const status = barisBerhasil > 0 && barisGagal > 0 ? 'sebagian' :
                 barisBerhasil > 0 ? 'berhasil' : 'gagal';

  await query(
    `INSERT INTO riwayat_import (id_user, jenis_data, total_baris, baris_berhasil, baris_gagal, status)
     VALUES (?, 'pesanan', ?, ?, ?, ?)`,
    [idUser, data.length, barisBerhasil, barisGagal, status]
  );

  return {
    total_baris: data.length,
    baris_berhasil: barisBerhasil,
    baris_gagal: barisGagal,
    errors: allErrors.slice(0, 200),
    status,
  };
}

/**
 * Import laporan live dari file Excel
 * @param {Buffer} buffer - Buffer file Excel
 * @param {Object} options - Opsi import
 * @param {number} options.idUser - ID user (host)
 * @param {number} options.idHost - ID host
 * @returns {Promise<Object>}
 */
export async function importLaporanLive(buffer, options = {}) {
  const { idUser, idHost } = options;

  // Parse file
  const parseResult = await bacaWorkbook(buffer, { jenis: 'laporan-live' });
  if (parseResult.errors.length > 0) {
    return {
      total_baris: 0,
      baris_berhasil: 0,
      baris_gagal: parseResult.errors.length,
      errors: parseResult.errors.slice(0, 200),
      status: 'gagal',
    };
  }

  // Konversi baris ke objek
  const barisData = parseResult.rows.map(row => barisKeObjek(parseResult.headers, row));

  // Validasi data
  const { data, errors } = siapkanLaporanLive(barisData);
  if (errors.length > 0) {
    return {
      total_baris: barisData.length,
      baris_berhasil: 0,
      baris_gagal: errors.length,
      errors: errors.slice(0, 200),
      status: 'gagal',
    };
  }

  let barisBerhasil = 0;
  let barisGagal = 0;
  const allErrors = [];

  // Proses setiap baris dalam transaksi
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const nomorBaris = i + 2;

    try {
      await withTransaction(async (connection) => {
        // Cari platform
        const [platformRows] = await connection.execute(
          'SELECT id_platform FROM platform WHERE nama_platform = ? AND status = ? AND jenis IN (?, ?)',
          [row.nama_platform, 'aktif', 'live', 'keduanya']
        );

        if (platformRows.length === 0) {
          throw new Error(`Platform "${row.nama_platform}" tidak ditemukan atau bukan platform live`);
        }
        const idPlatform = platformRows[0].id_platform;

        // Cek jam_selesai wajib untuk laporan langsung
        if (!row.jam_selesai) {
          throw new Error('jam_selesai wajib untuk import laporan');
        }

        // Cek bentrok
        const [bentrok] = await connection.execute(
          `SELECT id_jadwal, judul FROM jadwal_live
           WHERE id_host = ? AND tanggal = ? AND status != 'dibatalkan'
           HAVING NOT (jam_selesai <= ? OR jam_mulai >= ?)`,
          [idHost, row.tanggal, row.jam_mulai, row.jam_selesai]
        );

        if (bentrok.length > 0) {
          throw new Error(`Bentrok dengan jadwal "${bentrok[0].judul}"`);
        }

        // Cek apakah sudah ada laporan untuk jadwal yang sama
        // Cari jadwal yang cocok
        const [jadwalRows] = await connection.execute(
          `SELECT j.id_jadwal, j.status,
                  (SELECT COUNT(*) FROM laporan_live WHERE id_jadwal = j.id_jadwal) as ada_laporan
           FROM jadwal_live j
           WHERE j.id_host = ? AND j.tanggal = ? AND j.jam_mulai = ?`,
          [idHost, row.tanggal, row.jam_mulai]
        );

        if (jadwalRows.length > 0 && jadwalRows[0].ada_laporan > 0) {
          throw new Error('Sesi ini sudah memiliki laporan');
        }

        let idJadwal;
        if (jadwalRows.length > 0) {
          idJadwal = jadwalRows[0].id_jadwal;
          // Update status jadwal
          await connection.execute(
            "UPDATE jadwal_live SET status = 'selesai', jam_selesai = ? WHERE id_jadwal = ?",
            [row.jam_selesai, idJadwal]
          );
        } else {
          // Buat jadwal baru
          const [jadwalResult] = await connection.execute(
            `INSERT INTO jadwal_live (id_host, id_platform, judul, tanggal, jam_mulai, jam_selesai, status)
             VALUES (?, ?, ?, ?, ?, ?, 'selesai')`,
            [
              idHost,
              idPlatform,
              row.judul || `Live ${row.tanggal} ${row.jam_mulai}`,
              row.tanggal,
              row.jam_mulai,
              row.jam_selesai
            ]
          );
          idJadwal = jadwalResult.insertId;
        }

        // Cek apakah sudah ada laporan
        const [existingLaporan] = await connection.execute(
          'SELECT id_laporan FROM laporan_live WHERE id_jadwal = ?',
          [idJadwal]
        );

        if (existingLaporan.length > 0) {
          // Update laporan
          await connection.execute(
            `UPDATE laporan_live SET views = ?, likes = ?, comments = ?, shares = ?,
             produk_terjual = ?, total_penjualan = ?
             WHERE id_jadwal = ?`,
            [
              row.views, row.likes, row.comments, row.shares,
              row.produk_terjual, row.total_penjualan, idJadwal
            ]
          );
        } else {
          // Insert laporan
          await connection.execute(
            `INSERT INTO laporan_live (id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              idJadwal, row.views, row.likes, row.comments, row.shares,
              row.produk_terjual, row.total_penjualan
            ]
          );
        }

        // Hitung bonus (panggil fungsi bonus service)
        // Ini akan di-handle oleh buatLaporan yang sudah ada

        barisBerhasil++;
      });
    } catch (error) {
      barisGagal++;
      allErrors.push({
        baris: nomorBaris,
        pesan: error.message,
      });
    }
  }

  // Simpan riwayat import
  const status = barisBerhasil > 0 && barisGagal > 0 ? 'sebagian' :
                 barisBerhasil > 0 ? 'berhasil' : 'gagal';

  await query(
    `INSERT INTO riwayat_import (id_user, jenis_data, total_baris, baris_berhasil, baris_gagal, status)
     VALUES (?, 'laporan_live', ?, ?, ?, ?)`,
    [idUser, data.length, barisBerhasil, barisGagal, status]
  );

  return {
    total_baris: data.length,
    baris_berhasil: barisBerhasil,
    baris_gagal: barisGagal,
    errors: allErrors.slice(0, 200),
    status,
  };
}

/**
 * Ambil riwayat import
 * @param {number|null} userId - ID user (null untuk semua)
 * @param {Object} options - Opsi query
 * @returns {Promise<{data: Array, meta: Object}>}
 */
export async function getRiwayatImport(userId = null, options = {}) {
  const { page = 1, limit = 20 } = options;
  const offset = (page - 1) * limit;

  const conditions = ['1=1'];
  const params = [];

  if (userId) {
    conditions.push('id_user = ?');
    params.push(userId);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countResult] = await query(
    `SELECT COUNT(*) as total FROM riwayat_import ${whereClause}`,
    params
  );
  const total = countResult.total;

  const data = await query(
    `SELECT r.id_import, r.id_user, u.nama as nama_user, r.jenis_data,
            r.total_baris, r.baris_berhasil, r.baris_gagal, r.status, r.created_at
     FROM riwayat_import r
     JOIN users u ON r.id_user = u.id_user
     ${whereClause}
     ORDER BY r.created_at DESC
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
  importPesanan,
  importLaporanLive,
  getRiwayatImport,
};
