// Service import - pemrosesan pesanan, laporan live, dan jadwal dari spreadsheet.
import { query, queryOne, withTransaction } from '../config/db.js';
import { HttpError } from '../utils/httpError.js';
import { bacaWorkbook, barisKeObjek, siapkanPesanan, siapkanLaporanLive, siapkanJadwalLive } from './import.parser.js';
import { buatJadwal } from './laporanLive.service.js';
import { ubahStok } from './stok.service.js';
import { hitungDanSimpanBonus } from './bonus.service.js';

async function cariBuatPelanggan(connection, nama, noHp, kota) {
  if (noHp) {
    const [byPhone] = await connection.execute('SELECT id_pelanggan FROM pelanggan WHERE no_hp = ?', [noHp]);
    if (byPhone.length) return byPhone[0].id_pelanggan;
  }
  const [byName] = await connection.execute('SELECT id_pelanggan FROM pelanggan WHERE nama = ?', [nama]);
  if (byName.length) return byName[0].id_pelanggan;
  const [created] = await connection.execute('INSERT INTO pelanggan (nama, no_hp, kota) VALUES (?, ?, ?)', [nama, noHp || null, kota || null]);
  return created.insertId;
}

export async function importPesanan(buffer, options = {}) {
  const parsed = await bacaWorkbook(buffer, { jenis: 'pesanan' });
  if (parsed.errors.length) return { total_baris: 0, baris_berhasil: 0, baris_gagal: parsed.errors.length, errors: parsed.errors.slice(0, 200), status: 'gagal' };
  const rows = parsed.rows.map(row => barisKeObjek(parsed.headers, row));
  const { data, errors } = siapkanPesanan(rows);
  if (errors.length) return { total_baris: rows.length, baris_berhasil: 0, baris_gagal: errors.length, errors: errors.slice(0, 200), status: 'gagal' };
  return importPesananDariBaris(data, options);
}

/** Menyimpan baris kanonik; dipakai oleh import template dan profil marketplace. */
export async function importPesananDariBaris(data, options = {}) {
  const { idUser, potongStok = true, status_awal = 'selesai', namaFile = null, gunakanHargaProdukJikaKosong = true, id_laporan_live = null } = options;
  if (id_laporan_live && !(await queryOne('SELECT id_laporan FROM laporan_live WHERE id_laporan = ?', [id_laporan_live]))) throw HttpError.notFound('Sesi laporan live');
  const grouped = new Map();
  for (const row of data) {
    if (!grouped.has(row.no_pesanan)) grouped.set(row.no_pesanan, { ...row, items: [] });
    grouped.get(row.no_pesanan).items.push(row);
  }
  let successful = 0; let failed = 0; const errors = [];
  for (const [orderNo, order] of grouped) {
    try {
      await withTransaction(async connection => {
        const [existing] = await connection.execute('SELECT id_pesanan FROM pesanan WHERE no_pesanan = ?', [orderNo]);
        if (existing.length) throw new Error(`Pesanan ${orderNo} sudah ada`);
        const [platforms] = await connection.execute('SELECT id_platform FROM platform WHERE nama_platform = ? AND status = ?', [order.nama_platform, 'aktif']);
        if (!platforms.length) throw new Error(`Platform "${order.nama_platform}" tidak ditemukan`);
        const customerId = await cariBuatPelanggan(connection, order.nama_pelanggan, order.no_hp, order.kota);
        const [inserted] = await connection.execute(
          `INSERT INTO pesanan (no_pesanan, id_pelanggan, id_platform, id_user, id_laporan_live, tanggal_pesanan, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [orderNo, customerId, platforms[0].id_platform, idUser, id_laporan_live, order.tanggal_pesanan, status_awal]
        );
        let totalUnits = 0; let totalSales = 0;
        for (const item of order.items) {
          if (item.qty <= 0) continue;
          const [products] = await connection.execute('SELECT id_produk, harga_jual FROM produk WHERE kode_sku = ? AND status = ?', [item.kode_sku, 'aktif']);
          if (!products.length) throw new Error(`Produk "${item.kode_sku}" tidak ditemukan`);
          const product = products[0];
          const price = gunakanHargaProdukJikaKosong ? (item.harga_satuan || Number(product.harga_jual)) : Number(item.harga_satuan);
          if (potongStok) await ubahStok({ id_produk: product.id_produk, id_user: idUser, tipe: 'keluar', jumlah: item.qty, keterangan: 'Pengurangan stok dari import pesanan', connection });
          const subtotal = price * item.qty;
          await connection.execute('INSERT INTO detail_pesanan (id_pesanan, id_produk, qty, harga_satuan, subtotal) VALUES (?, ?, ?, ?, ?)', [inserted.insertId, product.id_produk, item.qty, price, subtotal]);
          totalUnits += item.qty; totalSales += subtotal;
        }
        await connection.execute('UPDATE pesanan SET total_item = ?, total_harga = ? WHERE id_pesanan = ?', [totalUnits, totalSales, inserted.insertId]);
        if (status_awal === 'selesai' && id_laporan_live) await hitungDanSimpanBonus(id_laporan_live, connection);
      });
      successful += order.items.length;
    } catch (error) {
      failed += order.items.length;
      errors.push({ baris: -1, pesan: `Pesanan ${orderNo}: ${error.message}` });
    }
  }
  const status = successful && failed ? 'sebagian' : successful ? 'berhasil' : 'gagal';
  await query(
    `INSERT INTO riwayat_import (id_user, jenis_data, nama_file, total_baris, baris_berhasil, baris_gagal, status)
     VALUES (?, 'pesanan', ?, ?, ?, ?, ?)`,
    [idUser, namaFile, data.length, successful, failed, status]
  );
  return { total_baris: data.length, baris_berhasil: successful, baris_gagal: failed, errors: errors.slice(0, 200), status };
}

export async function tandaiPesananNonBonus(noPesanan) {
  const existing = await queryOne('SELECT id_pesanan, id_laporan_live, status FROM pesanan WHERE no_pesanan = ?', [noPesanan]);
  if (!existing || existing.status === 'dibatalkan') return false;
  await withTransaction(async connection => {
    await connection.execute("UPDATE pesanan SET status = 'dibatalkan' WHERE id_pesanan = ?", [existing.id_pesanan]);
    if (existing.id_laporan_live) await hitungDanSimpanBonus(existing.id_laporan_live, connection);
  });
  return true;
}

export async function hubungkanPesananKeLaporanLive(noPesanan, idLaporanLive) {
  if (!(await queryOne('SELECT id_laporan FROM laporan_live WHERE id_laporan = ?', [idLaporanLive]))) throw HttpError.notFound('Sesi laporan live');
  return await withTransaction(async connection => {
    const [orders] = await connection.execute('SELECT id_pesanan, id_laporan_live FROM pesanan WHERE no_pesanan = ? FOR UPDATE', [noPesanan]);
    if (!orders.length) return false;
    const previousId = orders[0].id_laporan_live;
    if (previousId === idLaporanLive) return true;
    await connection.execute('UPDATE pesanan SET id_laporan_live = ? WHERE id_pesanan = ?', [idLaporanLive, orders[0].id_pesanan]);
    if (previousId) await hitungDanSimpanBonus(previousId, connection);
    await hitungDanSimpanBonus(idLaporanLive, connection);
    return true;
  });
}

export async function importLaporanLive(buffer, options = {}) {
  const { idUser, idHost } = options;
  const parsed = await bacaWorkbook(buffer, { jenis: 'laporan-live' });
  if (parsed.errors.length) return { total_baris: 0, baris_berhasil: 0, baris_gagal: parsed.errors.length, errors: parsed.errors.slice(0, 200), status: 'gagal' };
  const rows = parsed.rows.map(row => barisKeObjek(parsed.headers, row));
  const { data, errors: validationErrors } = siapkanLaporanLive(rows);
  if (validationErrors.length) return { total_baris: rows.length, baris_berhasil: 0, baris_gagal: validationErrors.length, errors: validationErrors.slice(0, 200), status: 'gagal' };
  const grouped = new Map();
  for (const [index, row] of data.entries()) {
    const key = [row.tanggal, row.jam_mulai, row.nama_platform].join('|');
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push({ ...row, nomorBaris: index + 2 });
  }
  let successful = 0; let failed = 0; const allErrors = [];
  for (const sessionRows of grouped.values()) {
    const row = sessionRows[0]; const productRows = sessionRows.filter(item => item.nama_produk);
    try {
      await withTransaction(async connection => {
        for (const field of ['jam_selesai','judul','views','likes','comments','shares','peak_viewers','product_clicks','total_orders','produk_terjual','total_penjualan','catatan','kendala','catatan_performa']) {
          if (sessionRows.some(item => String(item[field] ?? '') !== String(row[field] ?? ''))) throw new Error(`Nilai ${field} harus sama pada semua baris produk untuk satu sesi`);
        }
        const [platforms] = await connection.execute('SELECT id_platform FROM platform WHERE nama_platform = ? AND status = ? AND jenis IN (?, ?)', [row.nama_platform, 'aktif', 'live', 'keduanya']);
        if (!platforms.length) throw new Error(`Platform "${row.nama_platform}" tidak ditemukan atau bukan platform live`);
        if (!row.jam_selesai) throw new Error('jam_selesai wajib untuk import laporan');
        const [conflicts] = await connection.execute(
          `SELECT id_jadwal, judul FROM jadwal_live WHERE id_host = ? AND tanggal = ? AND status != 'dibatalkan'
           AND jam_mulai != ? AND jam_selesai > ? AND jam_mulai < ?`,
          [idHost, row.tanggal, row.jam_mulai, row.jam_mulai, row.jam_selesai]
        );
        if (conflicts.length) throw new Error(`Bentrok dengan jadwal "${conflicts[0].judul}"`);
        const [schedules] = await connection.execute(
          `SELECT j.id_jadwal, j.id_platform, j.status, (SELECT COUNT(*) FROM laporan_live WHERE id_jadwal = j.id_jadwal) AS ada_laporan
           FROM jadwal_live j WHERE j.id_host = ? AND j.tanggal = ? AND j.jam_mulai = ?`,
          [idHost, row.tanggal, row.jam_mulai]
        );
        if (!schedules.length) throw new Error('Jadwal belum tersedia. Minta Leader membuat jadwal terlebih dahulu.');
        if (schedules[0].id_platform !== platforms[0].id_platform) throw new Error('Platform pada file tidak cocok dengan platform jadwal');
        if (schedules[0].ada_laporan) throw new Error('Sesi ini sudah memiliki laporan');
        const idSchedule = schedules[0].id_jadwal;
        const detail = [];
        for (const item of productRows) {
          const [products] = await connection.execute("SELECT id_produk FROM produk WHERE nama_produk = ? AND status = 'aktif'", [item.nama_produk]);
          if (!products.length) throw new Error(`Produk "${item.nama_produk}" tidak ditemukan atau tidak aktif`);
          detail.push({ ...item, produk_id: products[0].id_produk });
        }
        const totalQty = detail.reduce((sum, item) => sum + item.qty_produk, 0);
        const totalCents = detail.reduce((sum, item) => sum + Math.round(item.harga_jual_produk * 100) * item.qty_produk, 0);
        if (totalQty !== row.produk_terjual) throw new Error('Jumlah qty produk tidak sama dengan total_produk sesi');
        if (row.total_penjualan > 0 && totalCents !== Math.round(row.total_penjualan * 100)) throw new Error('Total harga rincian produk tidak sama dengan total_penjualan sesi');
        const [report] = await connection.execute(
          `INSERT INTO laporan_live (id_jadwal, views, likes, comments, shares, produk_terjual, total_penjualan, peak_viewers, product_clicks, total_orders, catatan, kendala, catatan_performa)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [idSchedule, row.views, row.likes, row.comments, row.shares, row.produk_terjual, row.total_penjualan, row.peak_viewers, row.product_clicks, row.total_orders, row.catatan, row.kendala, row.catatan_performa]
        );
        for (const item of detail) await connection.execute(
          'INSERT INTO detail_produk_live (laporan_live_id, produk_id, qty_terjual, harga_jual, subtotal) VALUES (?, ?, ?, ?, ?)',
          [report.insertId, item.produk_id, item.qty_produk, item.harga_jual_produk, item.qty_produk * item.harga_jual_produk]
        );
        await connection.execute("UPDATE jadwal_live SET status = 'selesai', jam_selesai = ? WHERE id_jadwal = ?", [row.jam_selesai, idSchedule]);
        await hitungDanSimpanBonus(report.insertId, connection);
      });
      successful += sessionRows.length;
    } catch (error) {
      failed += sessionRows.length;
      sessionRows.forEach(item => allErrors.push({ baris: item.nomorBaris, pesan: error.message }));
    }
  }
  const status = successful && failed ? 'sebagian' : successful ? 'berhasil' : 'gagal';
  await query(`INSERT INTO riwayat_import (id_user, jenis_data, nama_file, total_baris, baris_berhasil, baris_gagal, status) VALUES (?, 'laporan_live', ?, ?, ?, ?, ?)`, [idUser, options.namaFile || null, data.length, successful, failed, status]);
  return { total_baris: data.length, baris_berhasil: successful, baris_gagal: failed, errors: allErrors.slice(0, 200), status };
}

export async function importJadwalLive(buffer, { idUser, namaFile } = {}) {
  const parsed = await bacaWorkbook(buffer, { jenis: 'jadwal-live' });
  if (parsed.errors.length) return { total_baris: 0, baris_berhasil: 0, baris_gagal: parsed.errors.length, errors: parsed.errors.slice(0, 200), status: 'gagal' };
  const rows = parsed.rows.map(row => barisKeObjek(parsed.headers, row));
  const { data, errors } = siapkanJadwalLive(rows);
  if (errors.length) return { total_baris: rows.length, baris_berhasil: 0, baris_gagal: errors.length, errors: errors.slice(0, 200), status: 'gagal' };
  let successful = 0; let failed = 0; const allErrors = [];
  for (let i = 0; i < data.length; i += 1) {
    const row = data[i];
    try {
      const hosts = await query("SELECT id_user FROM users WHERE nama = ? AND role = 'host' AND status = 'aktif'", [row.nama_host]);
      if (hosts.length !== 1) throw new Error(hosts.length ? `Nama host "${row.nama_host}" tidak unik` : `Host "${row.nama_host}" tidak ditemukan atau tidak aktif`);
      const platforms = await query("SELECT id_platform FROM platform WHERE nama_platform = ? AND status = 'aktif' AND jenis IN ('live', 'keduanya')", [row.nama_platform]);
      if (platforms.length !== 1) throw new Error(platforms.length ? `Nama platform "${row.nama_platform}" tidak unik` : `Platform live "${row.nama_platform}" tidak ditemukan atau tidak aktif`);
      await buatJadwal({ id_host: hosts[0].id_user, id_platform: platforms[0].id_platform, judul: row.judul, tanggal: row.tanggal, jam_mulai: row.jam_mulai, jam_selesai: row.jam_selesai });
      successful += 1;
    } catch (error) { failed += 1; allErrors.push({ baris: i + 2, pesan: error.message }); }
  }
  const status = successful && failed ? 'sebagian' : successful ? 'berhasil' : 'gagal';
  await query(`INSERT INTO riwayat_import (id_user, jenis_data, nama_file, total_baris, baris_berhasil, baris_gagal, status) VALUES (?, 'jadwal_live', ?, ?, ?, ?, ?)`, [idUser, namaFile || null, data.length, successful, failed, status]);
  return { total_baris: data.length, baris_berhasil: successful, baris_gagal: failed, errors: allErrors.slice(0, 200), status };
}

export async function getRiwayatImport(userId = null, options = {}) {
  const { page = 1, limit = 20 } = options; const offset = (page - 1) * limit;
  const conditions = ['1=1']; const params = [];
  if (userId) { conditions.push('r.id_user = ?'); params.push(userId); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const [count] = await query(`SELECT COUNT(*) AS total FROM riwayat_import r ${where}`, params);
  const data = await query(
    `SELECT r.id_import, r.id_user, u.nama AS nama_user, r.jenis_data, r.nama_file, r.total_baris, r.baris_berhasil, r.baris_gagal, r.status, r.created_at
     FROM riwayat_import r JOIN users u ON r.id_user = u.id_user ${where} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  return { data, meta: { page, limit, total: count.total, total_pages: Math.ceil(count.total / limit) } };
}

export default { importPesanan, importPesananDariBaris, importLaporanLive, importJadwalLive, tandaiPesananNonBonus, hubungkanPesananKeLaporanLive, getRiwayatImport };
