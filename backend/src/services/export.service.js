// Service export - generate file Excel untuk export
import ExcelJS from 'exceljs';
import { query, queryOne } from '../config/db.js';

/**
 * Style untuk header Excel
 */
const headerStyle = {
  font: { bold: true, color: { argb: 'FFFFFFFF' } },
  fill: {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF4472C4' },
  },
  alignment: { vertical: 'middle', wrapText: true },
  border: {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  },
};

/**
 * Style untuk cell data
 */
const cellStyle = {
  border: {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  },
};

/**
 * Format angka dengan pemisah ribuan
 */
const numberFormat = '#,##0';

/**
 * Format angka desimal
 */
const decimalFormat = '#,##0.00';

/**
 * Format tanggal
 */
const dateFormat = 'yyyy-mm-dd';

/**
 * Format datetime
 */
const datetimeFormat = 'yyyy-mm-dd hh:mm';

/**
 * Tambahkan header row dengan styling
 */
function addHeaderRow(worksheet, headers) {
  const row = worksheet.addRow(headers);
  row.eachCell(cell => {
    cell.style = headerStyle;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  return row;
}

/**
 * Set column widths berdasarkan konten
 */
function autoFitColumns(worksheet, minWidth = 10, maxWidth = 50) {
  worksheet.columns.forEach(column => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, cell => {
      const length = cell.value ? String(cell.value).length : 10;
      if (length > maxLength) {
        maxLength = length;
      }
    });
    column.width = Math.min(Math.max(maxLength + 2, minWidth), maxWidth);
  });
}

/**
 * Set freeze pane
 */
function setFreezePane(worksheet) {
  worksheet.views = [
    { state: 'frozen', xSplit: 0, ySplit: 1 }
  ];
}

/**
 * Export data live
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportLive(options = {}) {
  const { dari, sampai, id_platform } = options;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Laporan Live');

  // Header
  const headers = [
    'ID', 'Judul', 'Tanggal', 'Jam Mulai', 'Jam Selesai',
    'Platform', 'Host', 'Views', 'Likes', 'Comments', 'Shares',
    'Produk Terjual', 'Total Penjualan', 'Created At'
  ];
  addHeaderRow(worksheet, headers);

  // Query data
  const conditions = ['1=1'];
  const params = [];

  if (dari) {
    conditions.push('j.tanggal >= ?');
    params.push(dari);
  }
  if (sampai) {
    conditions.push('j.tanggal <= ?');
    params.push(sampai);
  }
  if (id_platform) {
    conditions.push('j.id_platform = ?');
    params.push(id_platform);
  }

  const data = await query(`
    SELECT l.id_laporan, j.judul, j.tanggal, j.jam_mulai, j.jam_selesai,
           p.nama_platform, u.nama as nama_host,
           l.views, l.likes, l.comments, l.shares,
           l.produk_terjual, l.total_penjualan, l.created_at
    FROM laporan_live l
    JOIN jadwal_live j ON l.id_jadwal = j.id_jadwal
    JOIN platform p ON j.id_platform = p.id_platform
    JOIN users u ON j.id_host = u.id_user
    WHERE ${conditions.join(' AND ')}
    ORDER BY j.tanggal DESC, j.jam_mulai DESC
  `, params);

  // Data rows
  for (const row of data) {
    const wsRow = worksheet.addRow([
      row.id_laporan,
      row.judul,
      row.tanggal,
      row.jam_mulai,
      row.jam_selesai,
      row.nama_platform,
      row.nama_host,
      row.views,
      row.likes,
      row.comments,
      row.shares,
      row.produk_terjual,
      Number(row.total_penjualan),
      row.created_at,
    ]);

    // Format angka
    wsRow.getCell(12).numFmt = numberFormat;
    wsRow.getCell(13).numFmt = decimalFormat;
    wsRow.getCell(14).numFmt = datetimeFormat;
  }

  // Styling
  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export data marketplace
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportMarketplace(options = {}) {
  const { dari, sampai, id_platform } = options;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Pesanan');

  // Header
  const headers = [
    'ID', 'No Pesanan', 'Tanggal', 'Platform', 'Pelanggan',
    'Total Item', 'Total Harga', 'Status', 'Admin', 'Created At'
  ];
  addHeaderRow(worksheet, headers);

  // Query data
  const conditions = ['p.status != ?'];
  const params = ['dibatalkan'];

  if (dari) {
    conditions.push('DATE(p.tanggal_pesanan) >= ?');
    params.push(dari);
  }
  if (sampai) {
    conditions.push('DATE(p.tanggal_pesanan) <= ?');
    params.push(sampai);
  }
  if (id_platform) {
    conditions.push('p.id_platform = ?');
    params.push(id_platform);
  }

  const data = await query(`
    SELECT p.id_pesanan, p.no_pesanan, p.tanggal_pesanan,
           pl.nama_platform, pel.nama as nama_pelanggan,
           p.total_item, p.total_harga, p.status,
           u.nama as nama_admin, p.created_at
    FROM pesanan p
    JOIN platform pl ON p.id_platform = pl.id_platform
    JOIN pelanggan pel ON p.id_pelanggan = pel.id_pelanggan
    JOIN users u ON p.id_user = u.id_user
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.tanggal_pesanan DESC
  `, params);

  // Data rows
  for (const row of data) {
    const wsRow = worksheet.addRow([
      row.id_pesanan,
      row.no_pesanan,
      row.tanggal_pesanan,
      row.nama_platform,
      row.nama_pelanggan,
      row.total_item,
      Number(row.total_harga),
      row.status,
      row.nama_admin,
      row.created_at,
    ]);

    // Format
    wsRow.getCell(7).numFmt = decimalFormat;
    wsRow.getCell(10).numFmt = datetimeFormat;
  }

  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export data stok
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportStok(options = {}) {
  const { id_kategori, status } = options;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Stok');

  // Header
  const headers = [
    'ID', 'Kode SKU', 'Nama Produk', 'Kategori', 'Kondisi',
    'Harga Jual', 'Stok', 'Stok Minimum', 'Status'
  ];
  addHeaderRow(worksheet, headers);

  // Query data
  const conditions = ['1=1'];
  const params = [];

  if (id_kategori) {
    conditions.push('pr.id_kategori = ?');
    params.push(id_kategori);
  }
  if (status) {
    conditions.push('pr.status = ?');
    params.push(status);
  }

  const data = await query(`
    SELECT pr.id_produk, pr.kode_sku, pr.nama_produk,
           k.nama_kategori, kn.nama_kondisi,
           pr.harga_jual, pr.stok, pr.stok_minimum, pr.status
    FROM produk pr
    LEFT JOIN kategori_produk k ON pr.id_kategori = k.id_kategori
    LEFT JOIN kondisi_produk kn ON pr.id_kondisi = kn.id_kondisi
    WHERE ${conditions.join(' AND ')}
    ORDER BY pr.stok ASC, pr.nama_produk
  `, params);

  // Data rows
  for (const row of data) {
    const wsRow = worksheet.addRow([
      row.id_produk,
      row.kode_sku,
      row.nama_produk,
      row.nama_kategori || '-',
      row.nama_kondisi || '-',
      Number(row.harga_jual),
      row.stok,
      row.stok_minimum,
      row.status,
    ]);

    // Conditional formatting untuk stok
    wsRow.getCell(7).numFmt = numberFormat;

    // Warna cell berdasarkan stok
    if (row.stok === 0) {
      wsRow.getCell(7).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFF6B6B' }, // Merah
      };
    } else if (row.stok <= row.stok_minimum) {
      wsRow.getCell(7).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFE066' }, // Kuning
      };
    }

    wsRow.getCell(6).numFmt = decimalFormat;
    wsRow.getCell(8).numFmt = numberFormat;
  }

  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export bonus host
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportBonus(options = {}) {
  const { periode, id_host } = options;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Bonus Host');

  // Header
  const headers = [
    'ID', 'Host', 'Periode', 'Jumlah Bonus', 'Status', 'Created At'
  ];
  addHeaderRow(worksheet, headers);

  // Query data
  const conditions = ['1=1'];
  const params = [];

  if (periode) {
    conditions.push('b.periode = ?');
    params.push(periode);
  }
  if (id_host) {
    conditions.push('b.id_host = ?');
    params.push(id_host);
  }

  const data = await query(`
    SELECT b.id_bonus, u.nama as nama_host, b.periode,
           b.jumlah_bonus, b.status, b.created_at
    FROM bonus_host b
    JOIN users u ON b.id_host = u.id_user
    WHERE ${conditions.join(' AND ')}
    ORDER BY b.periode DESC, b.created_at DESC
  `, params);

  // Data rows
  for (const row of data) {
    const wsRow = worksheet.addRow([
      row.id_bonus,
      row.nama_host,
      row.periode,
      Number(row.jumlah_bonus),
      row.status,
      row.created_at,
    ]);

    wsRow.getCell(4).numFmt = decimalFormat;
    wsRow.getCell(6).numFmt = datetimeFormat;
  }

  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export analisis (RFM, Aturan Asosiasi, Rekomendasi)
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportAnalisis(options = {}) {
  const { id_run } = options;

  const workbook = new ExcelJS.Workbook();

  // Ambil data run
  let runId = id_run;
  if (!runId) {
    const [latestRun] = await query(
      `SELECT id_run FROM analisis_run WHERE status = 'selesai' ORDER BY finished_at DESC LIMIT 1`
    );
    if (latestRun) {
      runId = latestRun.id_run;
    }
  }

  if (!runId) {
    throw new Error('Tidak ada hasil analisis');
  }

  // Sheet 1: RFM
  const rfmSheet = workbook.addWorksheet('Segmentasi RFM');
  addHeaderRow(rfmSheet, [
    'ID', 'Pelanggan', 'Recency', 'Frequency', 'Monetary',
    'Skor R', 'Skor F', 'Skor M', 'Segmen'
  ]);

  const rfmData = await query(`
    SELECT s.id_segmentasi, p.nama, s.recency, s.frequency, s.monetary,
           s.skor_r, s.skor_f, s.skor_m, s.segmen
    FROM segmentasi_rfm s
    JOIN pelanggan p ON s.id_pelanggan = p.id_pelanggan
    WHERE s.id_run = ?
    ORDER BY s.skor_r DESC, s.skor_f DESC, s.skor_m DESC
  `, [runId]);

  for (const row of rfmData) {
    const wsRow = rfmSheet.addRow([
      row.id_segmentasi,
      row.nama,
      row.recency,
      row.frequency,
      Number(row.monetary),
      row.skor_r,
      row.skor_f,
      row.skor_m,
      row.segmen,
    ]);
    wsRow.getCell(5).numFmt = decimalFormat;
  }
  setFreezePane(rfmSheet);
  autoFitColumns(rfmSheet);

  // Sheet 2: Aturan Asosiasi
  const aturanSheet = workbook.addWorksheet('Aturan Asosiasi');
  addHeaderRow(aturanSheet, [
    'ID', 'Segmen', 'Antecedent', 'Consequent', 'Support',
    'Confidence', 'Lift', 'Jumlah Transaksi'
  ]);

  const aturanData = await query(`
    SELECT a.id_aturan, a.segmen, a.antecedent, a.consequent,
           a.support, a.confidence, a.lift, a.jumlah_transaksi
    FROM aturan_asosiasi a
    WHERE a.id_run = ?
    ORDER BY a.confidence DESC
  `, [runId]);

  for (const row of aturanData) {
    const antecedent = JSON.parse(row.antecedent || '[]');
    const consequent = JSON.parse(row.consequent || '[]');

    // Cari nama produk untuk antecedent
    const antecedentNames = [];
    for (const item of antecedent) {
      const [produk] = await query(
        'SELECT nama_produk FROM produk WHERE id_produk = ?',
        [item.id_produk]
      );
      if (produk) {
        antecedentNames.push(produk.nama_produk);
      }
    }

    const consequentNames = [];
    for (const item of consequent) {
      const [produk] = await query(
        'SELECT nama_produk FROM produk WHERE id_produk = ?',
        [item.id_produk]
      );
      if (produk) {
        consequentNames.push(produk.nama_produk);
      }
    }

    const wsRow = aturanSheet.addRow([
      row.id_aturan,
      row.segmen,
      antecedentNames.join(', '),
      consequentNames.join(', '),
      Number(row.support),
      Number(row.confidence),
      Number(row.lift),
      row.jumlah_transaksi,
    ]);
    wsRow.getCell(5).numFmt = '0.00000';
    wsRow.getCell(6).numFmt = '0.00000';
    wsRow.getCell(7).numFmt = '0.0000';
  }
  setFreezePane(aturanSheet);
  autoFitColumns(aturanSheet);

  // Sheet 3: Rekomendasi
  const rekomSheet = workbook.addWorksheet('Rekomendasi');
  addHeaderRow(rekomSheet, [
    'ID', 'Jenis', 'Judul', 'Deskripsi Aksi', 'Segmen Target',
    'Prioritas', 'Dasar Data', 'Created At'
  ]);

  const rekomData = await query(`
    SELECT id_rekomendasi, jenis, judul, deskripsi_aksi, segmen_target,
           prioritas, dasar_data, created_at
    FROM rekomendasi
    WHERE id_run = ?
    ORDER BY FIELD(prioritas, 'tinggi', 'sedang', 'rendah'), created_at DESC
  `, [runId]);

  for (const row of rekomData) {
    const wsRow = rekomSheet.addRow([
      row.id_rekomendasi,
      row.jenis,
      row.judul,
      row.deskripsi_aksi,
      row.segmen_target || '-',
      row.prioritas,
      row.dasar_data,
      row.created_at,
    ]);
    wsRow.getCell(8).numFmt = datetimeFormat;
  }
  setFreezePane(rekomSheet);
  autoFitColumns(rekomSheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export laporan live menggunakan service laporan
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportLaporanLive(options = {}) {
  const { getLaporanLive } = await import('./laporan.service.js');
  const data = await getLaporanLive(options);

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Laporan Live');

  // Ringkasan
  const ringkasan = data.ringkasan;
  worksheet.addRow(['LAPORAN LIVE SHOPPING']).font = { bold: true, size: 14 };
  worksheet.addRow(['']);
  worksheet.addRow(['Jumlah Sesi', ringkasan.jumlah_sesi]);
  worksheet.addRow(['Total Penjualan', ringkasan.total_penjualan]);
  worksheet.addRow(['Total Produk', ringkasan.total_produk]);
  worksheet.addRow(['Rata-rata Penjualan', ringkasan.rata_penjualan]);
  worksheet.addRow(['']);

  // Header data
  const headers = [
    'ID', 'Judul', 'Tanggal', 'Jam', 'Platform', 'Host',
    'Views', 'Likes', 'Comments', 'Shares', 'Produk Terjual', 'Total Penjualan'
  ];
  worksheet.addRow(headers);
  const headerRow = worksheet.lastRow;
  headerRow.eachCell(cell => {
    cell.style = headerStyle;
  });

  // Data
  for (const row of data.daftar) {
    const wsRow = worksheet.addRow([
      row.id_laporan,
      row.judul,
      row.tanggal,
      `${row.jam_mulai} - ${row.jam_selesai}`,
      row.platform,
      row.nama_host,
      row.views,
      row.likes,
      row.comments,
      row.shares,
      row.produk_terjual,
      Number(row.total_penjualan),
    ]);
    wsRow.getCell(12).numFmt = decimalFormat;
  }

  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Export laporan marketplace
 * @param {Object} options
 * @returns {Promise<Buffer>}
 */
export async function exportLaporanMarketplace(options = {}) {
  const { getLaporanMarketplace } = await import('./laporan.service.js');
  const data = await getLaporanMarketplace(options);

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Pesanan Marketplace');

  // Ringkasan
  const ringkasan = data.ringkasan;
  worksheet.addRow(['LAPORAN MARKETPLACE']).font = { bold: true, size: 14 };
  worksheet.addRow(['']);
  worksheet.addRow(['Jumlah Pesanan', ringkasan.jumlah_pesanan]);
  worksheet.addRow(['Total Penjualan', ringkasan.total_penjualan]);
  worksheet.addRow(['Total Item', ringkasan.total_item]);
  worksheet.addRow(['Rata-rata Penjualan', ringkasan.rata_penjualan]);
  worksheet.addRow(['']);

  // Header data
  const headers = [
    'ID', 'No Pesanan', 'Tanggal', 'Platform', 'Pelanggan',
    'Total Item', 'Total Harga', 'Status', 'Admin'
  ];
  worksheet.addRow(headers);
  const headerRow = worksheet.lastRow;
  headerRow.eachCell(cell => {
    cell.style = headerStyle;
  });

  // Data
  for (const row of data.daftar) {
    const wsRow = worksheet.addRow([
      row.id_pesanan,
      row.no_pesanan,
      row.tanggal_pesanan,
      row.nama_platform,
      row.nama_pelanggan,
      row.total_item,
      Number(row.total_harga),
      row.status,
      row.nama_admin,
    ]);
    wsRow.getCell(7).numFmt = decimalFormat;
  }

  setFreezePane(worksheet);
  autoFitColumns(worksheet);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export default {
  exportLive,
  exportMarketplace,
  exportStok,
  exportBonus,
  exportAnalisis,
  exportLaporanLive,
  exportLaporanMarketplace,
};
