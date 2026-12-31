// Parser import Excel - fungsi murni tanpa database
import ExcelJS from 'exceljs';

/**
 * Alias kolom untuk normalisasi
 */
export const ALIAS_KOLOM = {
  // Pesanan
  sku: 'kode_sku',
  kode_produk: 'kode_sku',
  produk: 'kode_sku',
  jumlah: 'qty',
  qty: 'qty',
  jumlah_barang: 'qty',
  harga: 'harga_satuan',
  harga_satuan: 'harga_satuan',
  harga_barang: 'harga_satuan',
  customer: 'nama_pelanggan',
  pelanggan: 'nama_pelanggan',
  nama_customer: 'nama_pelanggan',
  host: 'nama_host',
  nama_host: 'nama_host',
  platform: 'nama_platform',
  nama_platform: 'nama_platform',
  tanggal: 'tanggal_pesanan',
  tgl: 'tanggal_pesanan',
  date: 'tanggal_pesanan',
  no_pesanan: 'no_pesanan',
  nomor_pesanan: 'no_pesanan',
  order_id: 'no_pesanan',
  no_hp: 'no_hp',
  telepon: 'no_hp',
  telp: 'no_hp',
  phone: 'no_hp',
  kota: 'kota',
  city: 'kota',
  alamat: 'kota',
  // Laporan Live
  jam_mulai: 'jam_mulai',
  start_time: 'jam_mulai',
  mulai: 'jam_mulai',
  jam_selesai: 'jam_selesai',
  end_time: 'jam_selesai',
  selesai: 'jam_selesai',
  judul: 'judul',
  title: 'judul',
  views: 'views',
  tayang: 'views',
  likes: 'likes',
  suka: 'likes',
  comments: 'comments',
  komentar: 'comments',
  shares: 'shares',
  share: 'shares',
  nama_produk: 'nama_produk',
  produk_live: 'nama_produk',
  qty_produk: 'qty_produk',
  qty_terjual: 'qty_produk',
  jumlah_produk: 'qty_produk',
  harga_jual: 'harga_jual_produk',
  harga_produk: 'harga_jual_produk',
  total_produk: 'produk_terjual',
  produk_terjual: 'produk_terjual',
  item_terjual: 'produk_terjual',
  total_penjualan: 'total_penjualan',
  penjualan: 'total_penjualan',
  revenue: 'total_penjualan',
  omzet: 'total_penjualan',
  peak_viewers: 'peak_viewers',
  peak_viewer: 'peak_viewers',
  penonton_puncak: 'peak_viewers',
  product_clicks: 'product_clicks',
  klik_produk: 'product_clicks',
  total_orders: 'total_orders',
  total_pesanan: 'total_orders',
  catatan: 'catatan',
  evaluasi: 'catatan',
  kendala: 'kendala',
  catatan_performa: 'catatan_performa',
};

/**
 * Kolom wajib per jenis import
 */
export const KOLOM_WAJIB = {
  pesanan: ['no_pesanan', 'tanggal_pesanan', 'nama_pelanggan', 'nama_platform', 'kode_sku', 'qty'],
  'laporan-live': ['tanggal', 'jam_mulai', 'nama_platform', 'views', 'likes', 'comments', 'shares', 'produk_terjual', 'total_penjualan'],
  'jadwal-live': ['tanggal', 'jam_mulai', 'jam_selesai', 'nama_host', 'nama_platform', 'judul'],
};

/**
 * Maksimal baris
 */
export const MAKSIMAL_BARIS = 20000;

/**
 * Normalisasi nama kolom
 * @param {string} header - Nama kolom asli
 * @returns {string} Nama kolom normalisasi
 */
export function normalisasiHeader(header) {
  if (!header || typeof header !== 'string') return '';

  let result = header
    .toLowerCase()
    .trim()
    .replace(/[\s\-_]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');

  // Cek alias
  if (ALIAS_KOLOM[result]) {
    return ALIAS_KOLOM[result];
  }

  return result;
}

/**
 * Parse tanggal dari berbagai format
 * @param {any} value - Nilai tanggal
 * @returns {string|null} Format YYYY-MM-DD atau null
 */
export function parseTanggal(value) {
  if (!value) return null;

  // Jika string
  if (typeof value === 'string') {
    const trimmed = value.trim();

    // Format YYYY-MM-DD atau YYYY-MM-DD HH:MM:SS
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      // Parse manual untuk hindari timezone issue
      const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (match) {
        const [, year, month, day] = match;
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        if (!isNaN(date)) {
          return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        }
      }
    }

    // Format DD/MM/YYYY atau DD-MM-YYYY
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (ddmmyyyy) {
      const [, day, month, year] = ddmmyyyy;
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      if (!isNaN(date)) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      }
    }
  }

  // Jika angka (Excel serial date)
  if (typeof value === 'number') {
    // Excel serial: days since 1900-01-01, epoch is Dec 31, 1899
    // Excel serial 1 = Jan 1, 1900
    const excelEpoch = new Date(Date.UTC(1899, 11, 31)); // Dec 31, 1899
    const date = new Date(excelEpoch.getTime() + value * 24 * 60 * 60 * 1000);
    if (!isNaN(date)) {
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    }
  }

  // Jika Date object
  if (value instanceof Date) {
    if (!isNaN(value)) {
      return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    }
  }

  // Jika object dengan valueOf
  if (value && typeof value.valueOf === 'function') {
    const date = new Date(value.valueOf());
    if (!isNaN(date)) {
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
  }

  return null;
}

/**
 * Parse jam dari berbagai format
 * @param {any} value - Nilai jam
 * @returns {string|null} Format HH:mm atau null
 */
export function parseJam(value) {
  if (!value) return null;

  // Jika string
  if (typeof value === 'string') {
    const trimmed = value.trim();

    // Format HH:MM atau HH:MM:SS atau H:MM
    if (/^\d{1,2}:\d{1,2}/.test(trimmed)) {
      const parts = trimmed.split(':');
      const hours = parseInt(parts[0], 10);
      const minutes = parseInt(parts[1], 10);
      if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      }
    }

    // Format jam Indonesia (07.00)
    const dotFormat = trimmed.match(/^(\d{1,2})\.(\d{2})$/);
    if (dotFormat) {
      const [, hours, minutes] = dotFormat;
      const h = parseInt(hours, 10);
      const m = parseInt(minutes, 10);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      }
    }
  }

  // Jika angka (pecahan hari)
  if (typeof value === 'number' && value > 0 && value < 1) {
    const totalMinutes = Math.round(value * 24 * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  return null;
}

/**
 * Parse angka dari berbagai format
 * @param {any} value - Nilai angka
 * @returns {number|null}
 */
export function parseAngka(value) {
  if (value === null || value === undefined || value === '') return null;

  // Jika sudah number
  if (typeof value === 'number') {
    return isNaN(value) ? null : value;
  }

  // Jika string
  if (typeof value === 'string') {
    const trimmed = value.trim();

    if (trimmed === '') return null;

    // Hapus format Rupiah
    let cleaned = trimmed.replace(/^Rp\.?\s*/i, '');

    // Hapus pemisah ribuan (titik) dan ganti desimal (koma)
    // Pola: 1.234.567 (Indonesia) atau 1,234,567 (English)
    if (/^\d{1,3}(\.\d{3})*(,\d+)?$/.test(cleaned)) {
      // Format Indonesia: 1.234.567,89
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(,\d{3})*(\.\d+)?$/.test(cleaned)) {
      // Format English: 1,234,567.89
      cleaned = cleaned.replace(/,/g, '');
    } else {
      // Format lain: hapus semua kecuali digit, koma, titik
      cleaned = cleaned.replace(/[^\d.,\-]/g, '');
      // Kalau ada lebih dari satu koma/titik, ambil yang terakhir sebagai desimal
      const lastComma = cleaned.lastIndexOf(',');
      const lastDot = cleaned.lastIndexOf('.');
      if (lastComma > lastDot) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else if (lastDot > -1) {
        cleaned = cleaned.replace(/,/g, '');
      }
    }

    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? null : parsed;
  }

  return null;
}

/**
 * Baca workbook dari buffer
 * @param {Buffer} buffer - Buffer file Excel
 * @param {Object} spec - Spesifikasi kolom
 * @returns {Promise<{headers: string[], rows: any[][], errors: Object[]}>}
 */
export async function bacaWorkbook(buffer, spec = {}) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet(1);
  if (!worksheet) {
    throw new Error('Tidak ada sheet dalam file');
  }

  const headers = [];
  const rows = [];
  let dataRowIndex = 0;
  const jenis = spec.jenis || 'pesanan';

  // Baca header
  const headerRow = worksheet.getRow(1);
  for (let col = 1; col <= headerRow.actualCellCount; col++) {
    const cell = headerRow.getCell(col);
    const value = getCellValue(cell);
    const rawHeader = String(value || '').toLowerCase().trim().replace(/[\s\-_]+/g, '_');
    let normalized = normalisasiHeader(String(value || ''));
    if (jenis !== 'pesanan' && rawHeader === 'tanggal') normalized = 'tanggal';
    headers.push(normalized);
  }

  // Validasi kolom wajib
  const wajib = KOLOM_WAJIB[jenis] || [];
  const kolomKurang = wajib.filter(kolom => !headers.includes(kolom));

  if (kolomKurang.length > 0) {
    return {
      headers,
      rows: [],
      errors: [{ baris: 0, pesan: `Kolom wajib kurang: ${kolomKurang.join(', ')}` }],
    };
  }

  // Baca baris data
  const errors = [];
  let emptyRowCount = 0;

  for (let rowNum = 2; rowNum <= worksheet.actualRowCount; rowNum++) {
    const row = worksheet.getRow(rowNum);
    const rowData = [];

    // Skip baris kosong
    let isEmpty = true;
    for (let col = 1; col <= headers.length; col++) {
      const cell = row.getCell(col);
      const value = getCellValue(cell);
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        isEmpty = false;
        break;
      }
    }

    if (isEmpty) {
      emptyRowCount++;
      continue;
    }

    dataRowIndex++;

    // Cek maksimal baris
    if (dataRowIndex > MAKSIMAL_BARIS) {
      errors.push({ baris: dataRowIndex, pesan: `Maksimal ${MAKSIMAL_BARIS} baris` });
      break;
    }

    for (let col = 1; col <= headers.length; col++) {
      const cell = row.getCell(col);
      const value = getCellValue(cell);
      rowData.push(value);
    }

    rows.push(rowData);
  }

  return { headers, rows, errors };
}

/**
 * Ambil nilai dari cell ExcelJS
 * @param {ExcelJS.Cell} cell
 * @returns {any}
 */
function getCellValue(cell) {
  if (!cell || cell.value === null || cell.value === undefined) {
    return null;
  }

  // Hyperlink
  if (cell.value && typeof cell.value === 'object' && 'text' in cell.value) {
    return cell.value.text;
  }

  // Rich text
  if (cell.value && typeof cell.value === 'object' && cell.value.richText) {
    return cell.value.richText.map(t => t.text).join('');
  }

  // Formula
  if (typeof cell.value === 'object' && cell.value.formula) {
    // Untuk formula tanggal, coba ambil hasil cached
    if (cell.value.result !== undefined) {
      return cell.value.result;
    }
    return cell.value.formula;
  }

  return cell.value;
}

/**
 * Konversi baris ke objek berdasarkan header
 * @param {string[]} headers
 * @param {any[]} row
 * @returns {Object}
 */
export function barisKeObjek(headers, row) {
  const obj = {};
  for (let i = 0; i < headers.length && i < row.length; i++) {
    obj[headers[i]] = row[i];
  }
  return obj;
}

/**
 * Validasi dan siapkan data pesanan
 * @param {Object[]} barisData - Array objek data
 * @returns {{data: Object[], errors: Object[]}}
 */
export function siapkanPesanan(barisData) {
  const data = [];
  const errors = [];

  for (let i = 0; i < barisData.length; i++) {
    const row = barisData[i];
    const nomorBaris = i + 2; // +2 karena baris 1 header
    const rowErrors = [];

    // Validasi kolom wajib
    if (!row.no_pesanan) {
      rowErrors.push('no_pesanan wajib ada');
    }
    if (!parseTanggal(row.tanggal_pesanan)) {
      rowErrors.push('tanggal_pesanan tidak valid');
    }
    if (!row.nama_pelanggan) {
      rowErrors.push('nama_pelanggan wajib ada');
    }
    if (!row.nama_platform) {
      rowErrors.push('nama_platform wajib ada');
    }
    if (!row.kode_sku) {
      rowErrors.push('kode_sku wajib ada');
    }
    if (row.qty === null || row.qty === undefined || row.qty === '') {
      rowErrors.push('qty wajib ada');
    } else {
      const qty = parseAngka(row.qty);
      if (qty === null || qty < 1) {
        rowErrors.push('qty harus angka positif');
      }
    }

    // Validasi opsional
    if (row.harga_satuan !== null && row.harga_satuan !== undefined && row.harga_satuan !== '') {
      const harga = parseAngka(row.harga_satuan);
      if (harga === null || harga < 0) {
        rowErrors.push('harga_satuan harus angka non-negatif');
      }
    }

    if (rowErrors.length > 0) {
      errors.push({ baris: nomorBaris, pesan: rowErrors.join('; ') });
      continue;
    }

    data.push({
      no_pesanan: String(row.no_pesanan).trim(),
      tanggal_pesanan: parseTanggal(row.tanggal_pesanan),
      nama_pelanggan: String(row.nama_pelanggan).trim(),
      nama_platform: String(row.nama_platform).trim(),
      kode_sku: String(row.kode_sku).trim(),
      qty: Math.floor(parseAngka(row.qty)),
      no_hp: row.no_hp ? String(row.no_hp).trim() : null,
      kota: row.kota ? String(row.kota).trim() : null,
      harga_satuan: row.harga_satuan ? parseAngka(row.harga_satuan) : null,
    });
  }

  return { data, errors };
}

/**
 * Validasi dan siapkan data laporan live
 * @param {Object[]} barisData - Array objek data
 * @returns {{data: Object[], errors: Object[]}}
 */
export function siapkanLaporanLive(barisData) {
  const data = [];
  const errors = [];

  for (let i = 0; i < barisData.length; i++) {
    const row = barisData[i];
    const nomorBaris = i + 2; // +2 karena baris 1 header
    const rowErrors = [];

    // Validasi kolom wajib
    if (!parseTanggal(row.tanggal)) {
      rowErrors.push('tanggal tidak valid');
    }
    if (!parseJam(row.jam_mulai)) {
      rowErrors.push('jam_mulai tidak valid');
    }
    if (!row.nama_platform) {
      rowErrors.push('nama_platform wajib ada');
    }

    // Angka wajib non-negatif
    const views = parseAngka(row.views);
    const likes = parseAngka(row.likes);
    const comments = parseAngka(row.comments);
    const shares = parseAngka(row.shares);
    const produkTerjual = parseAngka(row.produk_terjual);
    const totalPenjualan = parseAngka(row.total_penjualan);
    const qtyProduk = row.qty_produk === undefined || row.qty_produk === '' ? null : parseAngka(row.qty_produk);
    const hargaJualProduk = row.harga_jual_produk === undefined || row.harga_jual_produk === '' ? null : parseAngka(row.harga_jual_produk);
    const namaProduk = String(row.nama_produk || '').trim();
    const hasProductDetail = Boolean(namaProduk || (qtyProduk != null && qtyProduk > 0) || hargaJualProduk != null);

    if (views === null || views < 0) {
      rowErrors.push('views harus angka non-negatif');
    }
    if (likes === null || likes < 0) {
      rowErrors.push('likes harus angka non-negatif');
    }
    if (comments === null || comments < 0) {
      rowErrors.push('comments harus angka non-negatif');
    }
    if (shares === null || shares < 0) {
      rowErrors.push('shares harus angka non-negatif');
    }
    if (produkTerjual === null || produkTerjual < 0) {
      rowErrors.push('produk_terjual harus angka non-negatif');
    }
    if (totalPenjualan === null || totalPenjualan < 0) {
      rowErrors.push('total_penjualan harus angka non-negatif');
    }
    if (produkTerjual === 0 && totalPenjualan > 0) rowErrors.push('total_penjualan harus 0 jika tidak ada produk terjual');
    if (produkTerjual > 0 && !hasProductDetail) rowErrors.push('Rincian produk wajib diisi jika ada penjualan');
    if (hasProductDetail) {
      if (!namaProduk) rowErrors.push('nama_produk wajib diisi untuk rincian produk');
      if (qtyProduk === null || qtyProduk < 1 || !Number.isInteger(qtyProduk)) rowErrors.push('qty_produk harus bilangan bulat minimal 1');
      if (hargaJualProduk === null || hargaJualProduk < 0) rowErrors.push('harga_jual harus angka non-negatif');
    }
    for (const [field, value] of [
      ['peak_viewers', row.peak_viewers],
      ['product_clicks', row.product_clicks],
      ['total_orders', row.total_orders],
    ]) {
      if (value !== undefined && value !== null && value !== '') {
        const parsed = parseAngka(value);
        if (parsed === null || parsed < 0 || !Number.isInteger(parsed)) rowErrors.push(`${field} harus bilangan bulat non-negatif`);
      }
    }

    // Validasi jam_selesai opsional
    let jamSelesai = null;
    if (row.jam_selesai) {
      jamSelesai = parseJam(row.jam_selesai);
      if (!jamSelesai) {
        rowErrors.push('jam_selesai tidak valid');
      }
    }

    if (rowErrors.length > 0) {
      errors.push({ baris: nomorBaris, pesan: rowErrors.join('; ') });
      continue;
    }

    data.push({
      tanggal: parseTanggal(row.tanggal),
      jam_mulai: parseJam(row.jam_mulai),
      jam_selesai: jamSelesai,
      nama_platform: String(row.nama_platform).trim(),
      judul: row.judul ? String(row.judul).trim() : null,
      views: Math.floor(views || 0),
      likes: Math.floor(likes || 0),
      comments: Math.floor(comments || 0),
      shares: Math.floor(shares || 0),
      produk_terjual: Math.floor(produkTerjual || 0),
      total_penjualan: totalPenjualan || 0,
      peak_viewers: row.peak_viewers === undefined || row.peak_viewers === '' ? null : parseAngka(row.peak_viewers),
      product_clicks: row.product_clicks === undefined || row.product_clicks === '' ? null : parseAngka(row.product_clicks),
      total_orders: row.total_orders === undefined || row.total_orders === '' ? 0 : parseAngka(row.total_orders),
      catatan: row.catatan ? String(row.catatan).trim() : null,
      kendala: row.kendala ? String(row.kendala).trim() : null,
      catatan_performa: row.catatan_performa ? String(row.catatan_performa).trim() : null,
      nama_produk: hasProductDetail ? namaProduk : null,
      qty_produk: hasProductDetail ? qtyProduk : null,
      harga_jual_produk: hasProductDetail ? hargaJualProduk : null,
    });
  }

  return { data, errors };
}

/** Validasi dan siapkan baris jadwal live dari Excel. */
export function siapkanJadwalLive(barisData) {
  const data = [];
  const errors = [];
  for (let i = 0; i < barisData.length; i += 1) {
    const row = barisData[i];
    const nomorBaris = i + 2;
    const rowErrors = [];
    const tanggal = parseTanggal(row.tanggal);
    const jamMulai = parseJam(row.jam_mulai);
    const jamSelesai = parseJam(row.jam_selesai);
    const namaHost = String(row.nama_host || '').trim();
    const namaPlatform = String(row.nama_platform || '').trim();
    const judul = String(row.judul || '').trim();

    if (!tanggal) rowErrors.push('tanggal tidak valid');
    if (!jamMulai) rowErrors.push('jam_mulai tidak valid');
    if (!jamSelesai) rowErrors.push('jam_selesai tidak valid');
    if (jamMulai && jamSelesai && jamSelesai <= jamMulai) rowErrors.push('jam_selesai harus setelah jam_mulai');
    if (!namaHost) rowErrors.push('nama_host wajib diisi');
    if (!namaPlatform) rowErrors.push('nama_platform wajib diisi');
    if (!judul || judul.length > 150) rowErrors.push('judul wajib diisi dan maksimal 150 karakter');

    if (rowErrors.length) errors.push({ baris: nomorBaris, pesan: rowErrors.join('; ') });
    else data.push({ tanggal, jam_mulai: jamMulai, jam_selesai: jamSelesai, nama_host: namaHost, nama_platform: namaPlatform, judul });
  }
  return { data, errors };
}

/**
 * Buat template Excel
 * @param {string} jenis - Jenis template: 'pesanan' atau 'laporan-live'
 * @returns {Promise<Buffer>}
 */
export async function buatTemplate(jenis) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Data');

  // Style untuk header
  const headerStyle = {
    font: { bold: true },
    fill: {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E1F2' },
    },
  };

  if (jenis === 'pesanan') {
    // Header pesanan
    const headers = [
      'no_pesanan', 'tanggal_pesanan', 'nama_pelanggan', 'nama_platform',
      'kode_sku', 'qty', 'harga_satuan', 'no_hp', 'kota'
    ];
    const contoh = [
      'ORD-20240101-001', '2024-01-01', 'Budi Santoso', 'Tokopedia',
      'SKU001', 2, 5000000, '081234567890', 'Jakarta'
    ];

    // Header row
    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell(cell => {
      cell.style = headerStyle;
    });

    // Contoh row
    const contohRow = worksheet.addRow(contoh);
    contohRow.eachCell(cell => {
      cell.numFmt = '@'; // Text format
    });

  } else if (jenis === 'laporan-live') {
    // Header laporan live
    const headers = [
      'tanggal', 'jam_mulai', 'jam_selesai', 'nama_platform', 'judul',
      'views', 'likes', 'comments', 'shares', 'peak_viewers', 'product_clicks', 'total_orders',
      'total_produk', 'total_penjualan', 'catatan', 'kendala', 'catatan_performa',
      'nama_produk', 'qty_produk', 'harga_jual'
    ];
    const contoh = [
      '2024-01-01', '10:00', '12:00', 'Shopee', 'Flash Sale Laptop',
      5000, 300, 150, 50, 2000, 500, 20, 25, 125000000, '', '', '', 'Laptop XYZ', 25, 5000000
    ];

    // Header row
    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell(cell => {
      cell.style = headerStyle;
    });

    // Contoh row
    worksheet.addRow(contoh);
  } else if (jenis === 'jadwal-live') {
    const headers = ['tanggal', 'jam_mulai', 'jam_selesai', 'nama_host', 'nama_platform', 'judul'];
    const contoh = ['2026-12-10', '10:00', '12:00', 'Nama Host', 'TikTok', 'Live Produk Unggulan'];
    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell(cell => { cell.style = headerStyle; });
    worksheet.addRow(contoh);
  }

  // Freeze header
  worksheet.views = [
    { state: 'frozen', xSplit: 0, ySplit: 1 }
  ];

  // Auto-fit column widths
  worksheet.columns.forEach(column => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, cell => {
      const length = cell.value ? String(cell.value).length : 10;
      if (length > maxLength) {
        maxLength = length;
      }
    });
    column.width = Math.min(Math.max(maxLength + 2, 10), 50);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export default {
  ALIAS_KOLOM,
  KOLOM_WAJIB,
  MAKSIMAL_BARIS,
  normalisasiHeader,
  parseTanggal,
  parseJam,
  parseAngka,
  bacaWorkbook,
  barisKeObjek,
  siapkanPesanan,
  siapkanLaporanLive,
  buatTemplate,
};
