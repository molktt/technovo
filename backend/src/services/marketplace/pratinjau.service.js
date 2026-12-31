import ExcelJS from 'exceljs';
import { query } from '../../config/db.js';
import { getProfile } from './registry.js';
import { cellValue, parseMarketplaceDate, safeUsername } from './normalize.js';
import { resolveSku, bacaSkuMap } from './skuMap.js';
import { alasanKriteria, distribusiStatus } from './kriteria.js';
import { isValidTiktokOrderId } from './profiles/tiktok.js';

const MAX_SHEETS = 5; const MAX_ROWS = 20000;
const dateAmbiguous = s => {
  const m = String(s ?? '').match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/);
  if (!m) return false;
  const a = Number(m[1]); const b = Number(m[2]);
  return a <= 12 && b <= 12 && a !== b;
};

export async function bacaMarketplace(buffer, opts = {}) {
  const profile = getProfile(opts.profil);
  if (!profile) throw new Error('Profil marketplace tidak valid');
  const priceBases = profile.id === 'tiktok' ? ['harga_awal', 'setelah_diskon_penjual', 'setelah_semua_diskon'] : ['harga_awal', 'setelah_diskon'];
  if (opts.basis_harga && !priceBases.includes(opts.basis_harga)) throw new Error('Basis harga tidak sesuai dengan profil marketplace');
  if (opts.mode_kriteria && !['selesai', 'status'].includes(opts.mode_kriteria)) throw new Error('Mode kriteria harus selesai atau status');
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buffer);
  if (wb.worksheets.length > MAX_SHEETS) throw new Error('Jumlah sheet pada file melebihi batas');
  const ws = wb.worksheets[0];
  if (!ws || ws.name !== profile.sheet) throw new Error(`Sheet yang diharapkan: ${profile.sheet}`);
  if (ws.actualRowCount > MAX_ROWS + 1) throw new Error(`Maksimal ${MAX_ROWS} baris data`);
  const head = ws.getRow(profile.headerRow);
  const colByName = new Map();
  for (let c = 1; c <= head.actualCellCount; c++) {
    const v = String(cellValue(head.getCell(c)) ?? '').trim();
    if (profile.headers.includes(v)) colByName.set(v, c);
  }
  const required = profile.id === 'shopee' ? ['No. Pesanan','Waktu Pesanan Dibuat','Jumlah','Username (Pembeli)'] : ['Order ID','Order Status','Created Time','Seller SKU','Quantity','Buyer Username'];
  const missing = required.filter(x => !colByName.has(x));
  if (missing.length) throw new Error(`Kolom wajib tidak ditemukan: ${missing.join(', ')}`);
  const skuMap = await bacaSkuMap(opts.pemetaanBuffer);
  const rows = []; const skipped = {}; let skippedLines = 0; const dateAmbiguousRows = []; const tiktokDates = [];
  for (let n = profile.headerRow + 1; n <= ws.actualRowCount; n++) {
    const excelRow = ws.getRow(n); const raw = {};
    // Hanya kolom allowlist profil yang diakses; kolom identitas/alamat yang dilarang tidak dibaca.
    for (const name of profile.headers) {
      if ((name === 'No. Telepon' || name === 'Phone #') && !opts.gunakan_no_hp) continue;
      if (colByName.has(name)) raw[name] = cellValue(excelRow.getCell(colByName.get(name)));
    }
    if (profile.id === 'tiktok') {
      const cell = excelRow.getCell(colByName.get('Order ID'));
      if (!String(raw['Order ID'] ?? '').trim()) { skippedLines++; skipped['baris nondata/deskripsi'] = (skipped['baris nondata/deskripsi'] || 0) + 1; continue; }
      if (!isValidTiktokOrderId(raw['Order ID'], cell)) { skippedLines++; skipped['Order ID bukan deretan angka panjang'] = (skipped['Order ID bukan deretan angka panjang'] || 0) + 1; continue; }
      if (raw['Created Time']) tiktokDates.push({ row: n, value: raw['Created Time'] });
    }
    const canonical = profile.parseRow(raw, opts);
    canonical.kode_sku = resolveSku(canonical.kode_sku, skuMap);
    canonical._baris = n;
    if (canonical.qty < 0) { skipped['jumlah retur melebihi jumlah pesanan'] = (skipped['jumlah retur melebihi jumlah pesanan'] || 0) + 1; continue; }
    if (canonical.qty === 0 && !/return|refund|retur|pengembalian/i.test(`${canonical.status_marketplace || ''} ${canonical.jenis_retur || ''}`)) { skipped['qty tidak valid'] = (skipped['qty tidak valid'] || 0) + 1; continue; }
    if (!Number.isFinite(canonical.harga_satuan) || canonical.harga_satuan < 0) { skipped['harga tidak valid'] = (skipped['harga tidak valid'] || 0) + 1; continue; }
    if (!canonical.no_pesanan || !canonical.nama_pelanggan || !canonical.tanggal_pesanan) {
      skipped['data wajib tidak valid'] = (skipped['data wajib tidak valid'] || 0) + 1; continue;
    }
    rows.push({ ...canonical, _rawProduct: raw['Nama Produk'] ?? raw['Product Name'], _rawVariation: raw['Nama Variasi'] ?? raw.Variation });
  }
  if (profile.id === 'tiktok' && !opts.format_tanggal) {
    const values = tiktokDates.map(x => x.value);
    const dmyValid = values.every(value => parseMarketplaceDate(value, 'dmy') !== null);
    const mdyValid = values.every(value => parseMarketplaceDate(value, 'mdy') !== null);
    if (values.length && dmyValid && mdyValid) {
      for (const x of tiktokDates) if (dateAmbiguous(x.value)) dateAmbiguousRows.push(x.row);
    }
  } else if (profile.id === 'tiktok') {
    for (const x of tiktokDates) if (dateAmbiguous(x.value)) dateAmbiguousRows.push(x.row);
  }
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.no_pesanan)) groups.set(row.no_pesanan, []);
    groups.get(row.no_pesanan).push(row);
  }
  const inconsistencies = []; const accepted = []; const ignored = []; const nonBonusOrders = [];
  for (const [orderNo, items] of groups) {
    const first = items[0];
    if (items.some(x => x.tanggal_pesanan !== first.tanggal_pesanan || x.nama_pelanggan !== first.nama_pelanggan || x.nama_platform !== first.nama_platform)) {
      inconsistencies.push({ baris: items.map(x => x._baris), alasan: 'atribut pesanan tidak konsisten' }); continue;
    }
    // Jumlah pesananan dihitung dari seluruh baris pesanan, bukan hanya baris pertama,
    // supaya pesanan yang sebagian barangnya diretur tetap terhitung sebagai penjualan.
    const qtyPesanan = items.reduce((sum, x) => sum + (Number(x.qty) || 0), 0);
    const reason = alasanKriteria({ ...first, qty: qtyPesanan }, opts.mode_kriteria || 'selesai', opts.status_diimpor || []);
    if (reason) { skipped[reason] = (skipped[reason] || 0) + items.length; ignored.push({ no_pesanan: orderNo, alasan: reason, jumlah_baris: items.length }); if (reason === 'dibatalkan' || reason === 'seluruhnya retur') nonBonusOrders.push({ no_pesanan: orderNo, alasan: reason }); continue; }
    accepted.push({ no_pesanan: orderNo, items });
  }
  for (const x of inconsistencies) { skipped[x.alasan] = (skipped[x.alasan] || 0) + x.baris.length; ignored.push({ no_pesanan: null, alasan: x.alasan, jumlah_baris: x.baris.length }); }
  const skuRows = await query('SELECT kode_sku FROM produk WHERE status = ?', ['aktif']);
  const skuLookup = new Map(skuRows.map(x => [String(x.kode_sku).trim().replace(/\s+/g, '').toLowerCase(), x.kode_sku]));
  const skuUnmatched = new Map(); const excludedOrders = new Set();
  for (const order of accepted) for (const item of order.items) {
    if (item.qty <= 0) continue;
    const key = String(item.kode_sku).trim().replace(/\s+/g, '').toLowerCase();
    if (!skuLookup.has(key)) {
      excludedOrders.add(order.no_pesanan);
      const entry = skuUnmatched.get(key) || { kode_sku: item.kode_sku, jumlah_baris: 0, orders: new Set(), nilai_penjualan: 0, nama_produk: item._rawProduct || null, variasi: item._rawVariation || null };
      entry.jumlah_baris++; entry.orders.add(order.no_pesanan); entry.nilai_penjualan += (item.harga_satuan || 0) * item.qty; skuUnmatched.set(key, entry);
    } else item.kode_sku = skuLookup.get(key);
  }
  const mismatchedOrders = accepted.filter(x => excludedOrders.has(x.no_pesanan));
  if (mismatchedOrders.length) skipped['pesanan mengandung SKU tidak cocok'] = mismatchedOrders.reduce((n, x) => n + x.items.length, 0);
  const orderNos = accepted.map(x => x.no_pesanan);
  let exists = [];
  if (orderNos.length) {
    const placeholders = orderNos.map(() => '?').join(',');
    exists = await query(`SELECT no_pesanan FROM pesanan WHERE no_pesanan IN (${placeholders})`, orderNos);
  }
  const existingSet = new Set(exists.map(x => x.no_pesanan));
  const platformNames = [...new Set(accepted.map(x => x.items[0].nama_platform))];
  const platforms = platformNames.length ? await query(`SELECT nama_platform FROM platform WHERE status = ? AND nama_platform IN (${platformNames.map(() => '?').join(',')})`, ['aktif', ...platformNames]) : [];
  const knownPlatforms = new Set(platforms.map(x => x.nama_platform));
  for (const o of accepted) if (!existingSet.has(o.no_pesanan) && !knownPlatforms.has(o.items[0].nama_platform)) { skipped['platform belum ada di master'] = (skipped['platform belum ada di master'] || 0) + o.items.length; ignored.push({ no_pesanan: o.no_pesanan, alasan: 'platform belum ada di master', jumlah_baris: o.items.length }); }
  const importable = accepted.filter(x => !excludedOrders.has(x.no_pesanan) && !existingSet.has(x.no_pesanan) && knownPlatforms.has(x.items[0].nama_platform));
  const alreadyExisting = accepted.filter(x => existingSet.has(x.no_pesanan));
  const dates = accepted.map(x => x.items[0].tanggal_pesanan).sort();
  const samples = accepted.slice(0, 5).map(x => ({ no_pesanan: x.no_pesanan, username: safeUsername(x.items[0].nama_pelanggan), tanggal_pesanan: x.items[0].tanggal_pesanan, nama_platform: x.items[0].nama_platform, jumlah_item: x.items.length }));
  const unmatchedList = [...skuUnmatched.values()].map(x => ({ ...x, jumlah_pesanan: x.orders.size, orders: undefined }));
  if (unmatchedList.length) ignored.push({ no_pesanan: null, alasan: 'SKU tidak cocok', jumlah_baris: unmatchedList.reduce((sum, x) => sum + x.jumlah_baris, 0) });
  return { profil: { id: profile.id, label: profile.label }, sheet: ws.name, pemetaan_kolom: [...colByName.keys()], jumlah_baris_mentah: Math.max(0, ws.actualRowCount - 1), baris_dilewati: { jumlah_baris_nondata: skippedLines, alasan: skipped, pesanan: ignored }, distribusi_status: distribusiStatus(rows), jumlah_pesanan_lolos: accepted.length, pesanan_sudah_ada: alreadyExisting.length, sku_tidak_cocok: unmatchedList, platform_belum_ada: [...new Set(accepted.filter(x => !knownPlatforms.has(x.items[0].nama_platform)).map(x => x.items[0].nama_platform))], rentang_tanggal: dates.length ? { dari: dates[0], sampai: dates.at(-1) } : null, peringatan_ambiguitas_tanggal: dateAmbiguousRows.length ? { jumlah_baris: dateAmbiguousRows.length, baris: dateAmbiguousRows.slice(0, 100), pesan: 'Format tanggal bisa dibaca sebagai hari/bulan atau bulan/hari; konfirmasi format sebelum impor.' } : null, contoh: samples, _orders: importable, _alreadyExisting: alreadyExisting, _nonBonusOrders: nonBonusOrders, _skippedRows: skippedLines };
}
