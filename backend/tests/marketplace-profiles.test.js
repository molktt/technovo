import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import shopee, { shopeeHeaders, parseShopeeRow } from '../src/services/marketplace/profiles/shopee.js';
import tiktok, { tiktokHeaders, parseTiktokRow, isValidTiktokOrderId } from '../src/services/marketplace/profiles/tiktok.js';
import { keySku, safeUsername } from '../src/services/marketplace/normalize.js';
import { buatSkuMap, resolveSku } from '../src/services/marketplace/skuMap.js';
import { alasanKriteria } from '../src/services/marketplace/kriteria.js';

function workbookRow(headers, data) { return headers.map(header => data[header] ?? null); }

describe('Profil marketplace', () => {
  it('memiliki daftar header contoh yang lengkap dan benar', () => {
    assert.equal(shopeeHeaders.length, 49);
    assert.equal(tiktokHeaders.length, 65);
    assert.equal(shopee.sheet, 'orders');
    assert.equal(tiktok.sheet, 'OrderSKUList');
  });

  it('membaca struktur sintetis dan mengenali baris deskripsi TikTok', async () => {
    const wb = new ExcelJS.Workbook();
    const sh = wb.addWorksheet('orders'); sh.addRow(shopeeHeaders);
    const tk = wb.addWorksheet('OrderSKUList'); tk.addRow(tiktokHeaders); tk.addRow(tiktokHeaders.map(() => 'description'));
    assert.equal(sh.actualColumnCount, 49);
    assert.equal(tk.getRow(2).getCell(1).text, 'description');
    assert.equal(isValidTiktokOrderId(tk.getRow(2).getCell(1).text, tk.getRow(2).getCell(1)), false);
  });

  it('membuat fixture Shopee sintetis dengan tanggal teks/Date dan SKU induk', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('orders');
    ws.addRow(shopeeHeaders);
    const make = (no, date, sku, qty, returned, status) => ({
      'No. Pesanan': no, 'Waktu Pesanan Dibuat': date, 'Nomor Referensi SKU': '', 'SKU Induk': sku,
      'Jumlah': qty, 'Returned quantity': returned, 'Harga Awal': 12000, 'Harga Setelah Diskon': 10000,
      'Username (Pembeli)': 'buyer-synthetic', 'Status Pesanan': status, 'Waktu Pesanan Selesai': '2025-06-04',
      'Kota/Kabupaten': 'Kota Karangan', 'Nama Produk': 'Produk Karangan', 'Nama Variasi': 'Variasi Karangan',
    });
    ws.addRow(workbookRow(shopeeHeaders, make('SYN-1', '2025-06-01 10:00:00', 'parent-1', 3, 1, 'Selesai')));
    ws.addRow(workbookRow(shopeeHeaders, make('SYN-2', new Date(2025, 5, 2), 'parent-2', 1, 0, 'Dikirim')));
    const copy = new ExcelJS.Workbook(); await copy.xlsx.load(await wb.xlsx.writeBuffer());
    const rowText = Object.fromEntries(shopeeHeaders.map((h, i) => [h, copy.getWorksheet('orders').getRow(2).getCell(i + 1).value]));
    const rowDate = Object.fromEntries(shopeeHeaders.map((h, i) => [h, copy.getWorksheet('orders').getRow(3).getCell(i + 1).value]));
    assert.equal(parseShopeeRow(rowText, { basis_harga: 'setelah_diskon' }).qty, 2);
    assert.equal(parseShopeeRow(rowText, { basis_harga: 'setelah_diskon' }).kode_sku, 'parent-1');
    assert.equal(parseShopeeRow(rowText, { basis_harga: 'setelah_diskon' }).harga_satuan, 10000);
    assert.equal(parseShopeeRow(rowDate).tanggal_pesanan, '2025-06-02 00:00:00');
    assert.equal(copy.getWorksheet('orders').getRow(1).actualCellCount, 49);
  });

  it('membuat fixture TikTok sintetis multi-SKU dan menjaga Order ID sebagai teks', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('OrderSKUList');
    ws.addRow(tiktokHeaders);
    ws.addRow(workbookRow(tiktokHeaders, { 'Order ID': 'Deskripsi kolom' }));
    const base = { 'Order ID': '123456789012345678', 'Created Time': '05/06/2025 12:30:00', 'Buyer Username': 'buyer-synthetic', 'Quantity': 2, 'Sku Quantity of return': 1, 'Seller SKU': 'SKU-1', 'SKU Unit Original Price': 10000, 'SKU Subtotal Before Discount': 19000, 'SKU Seller Discount': 3000, 'SKU Subtotal After Discount': 15000, 'Delivered Time': '2025-06-06', 'Order Status': 'Completed' };
    ws.addRow(workbookRow(tiktokHeaders, base));
    ws.addRow(workbookRow(tiktokHeaders, { ...base, 'Seller SKU': 'SKU-2', 'Tokopedia Invoice Number': 'INV-SYN' }));
    const copy = new ExcelJS.Workbook(); await copy.xlsx.load(await wb.xlsx.writeBuffer());
    assert.equal(copy.getWorksheet('OrderSKUList').actualColumnCount, 65);
    assert.equal(isValidTiktokOrderId(copy.getWorksheet('OrderSKUList').getRow(2).getCell(1).value), false);
    const record = Object.fromEntries(tiktokHeaders.map((h, i) => [h, copy.getWorksheet('OrderSKUList').getRow(3).getCell(i + 1).value]));
    assert.equal(typeof record['Order ID'], 'string');
    assert.equal(parseTiktokRow(record, { format_tanggal: 'dmy' }).tanggal_pesanan, '2025-06-05 12:30:00');
    assert.equal(parseTiktokRow(record).qty, 1);
    assert.equal(parseTiktokRow(record, { pisahkan_tokopedia: true }).nama_platform, 'TikTok Shop');
    assert.equal(parseTiktokRow({ ...record, 'Tokopedia Invoice Number': 'INV' }, { pisahkan_tokopedia: true }).nama_platform, 'Tokopedia');
  });

  it('mengubah baris Shopee menjadi bentuk kanonik dan menghitung retur', () => {
    const row = parseShopeeRow({ 'No. Pesanan': 'S-1', 'Waktu Pesanan Dibuat': new Date(2025, 0, 2), 'Nomor Referensi SKU': '', 'SKU Induk': 'sku a', 'Jumlah': 4, 'Returned quantity': 1, 'Harga Awal': 10000, 'Harga Setelah Diskon': 8500, 'Username (Pembeli)': 'synthetic-user', 'No. Telepon': '000', 'Status Pesanan': 'Selesai', 'Waktu Pesanan Selesai': '2025-01-03' }, { basis_harga: 'setelah_diskon', gunakan_no_hp: false });
    assert.equal(row.qty, 3); assert.equal(row.kode_sku, 'sku a'); assert.equal(row.harga_satuan, 8500); assert.equal(row.no_hp, null); assert.equal(row.nama_platform, 'Shopee');
  });

  it('menghitung harga TikTok sesuai basis yang dipilih', () => {
    const input = { 'Order ID': '123456789012345678', 'Created Time': '05/06/2025 12:30:00', 'Buyer Username': 'synthetic-user', 'Quantity': 2, 'Sku Quantity of return': 1, 'Seller SKU': 'SKU-1', 'SKU Unit Original Price': 10000, 'SKU Subtotal Before Discount': 19000, 'SKU Seller Discount': 3000, 'SKU Subtotal After Discount': 15000, 'Delivered Time': '2025-06-06', 'Tokopedia Invoice Number': 'INV' };
    assert.equal(parseTiktokRow(input, { basis_harga: 'harga_awal' }).harga_satuan, 10000);
    assert.equal(parseTiktokRow(input, { basis_harga: 'setelah_diskon_penjual' }).harga_satuan, 8000);
    assert.equal(parseTiktokRow(input, { basis_harga: 'setelah_semua_diskon' }).harga_satuan, 7500);
    assert.equal(parseTiktokRow(input, { pisahkan_tokopedia: true }).nama_platform, 'Tokopedia');
    assert.equal(parseTiktokRow(input, { pisahkan_tokopedia: false }).nama_platform, 'TikTok Shop');
    assert.equal(parseTiktokRow(input, {}).qty, 1);
  });

  it('menolak Order ID numerik/ilmiah dan menerima teks angka panjang', () => {
    assert.throws(() => isValidTiktokOrderId(1.234e17, { type: ExcelJS.ValueType.Number }), /Unduh ulang/);
    assert.throws(() => isValidTiktokOrderId('1.2345678901234568E+17', { type: ExcelJS.ValueType.String }), /Unduh ulang/);
    assert.throws(() => isValidTiktokOrderId('12345678901234', { type: ExcelJS.ValueType.String }), /15 digit/);
    assert.equal(isValidTiktokOrderId('123456789012345678', { type: ExcelJS.ValueType.String }), true);
  });

  it('menerapkan pemetaan SKU dan normalisasi kapital/spasi', () => {
    const map = buatSkuMap([{ sku_marketplace: ' sku x ', kode_sku: 'PROD-1' }]);
    assert.equal(keySku(' Sku X '), 'skux'); assert.equal(resolveSku('SKU X', map), 'PROD-1');
  });

  it('tidak memasukkan kolom data pribadi/pengiriman dalam daftar baca profil', () => {
    for (const profile of [shopee, tiktok]) {
      for (const forbidden of ['Nama Penerima', 'Alamat Pengiriman', 'Recipient', 'Detail Address', 'Buyer Message', 'Tracking ID', 'Seller Note']) {
        assert.equal(profile.headers.includes(forbidden), false);
      }
    }
  });

  it('menyaring pesanan dan menyamarkan username', () => {
    assert.equal(alasanKriteria({ qty: 1, waktu_selesai: '2025-01-01' }, 'selesai'), null);
    assert.equal(alasanKriteria({ qty: 1, waktu_selesai: null }, 'selesai'), 'belum selesai/diterima');
    assert.equal(alasanKriteria({ qty: 0 }, 'selesai'), 'seluruhnya retur');
    assert.equal(alasanKriteria({ qty: 1, status_marketplace: 'Processing', jenis_retur: 'partial return' }, 'status', ['Processing']), null);
    assert.equal(safeUsername('buyername'), 'buy***');
  });

  it('tetap mengimpor pesanan yang sebagian barangnya diretur', () => {
    // Jumlah pesanannya sudah dikurangi barang yang diretur, jadi masih penjualan
    assert.equal(alasanKriteria({ qty: 2, waktu_selesai: '2025-01-01', jenis_retur: 'Return/Refund' }, 'selesai'), null);
    assert.equal(alasanKriteria({ qty: 2, status_marketplace: 'Completed', jenis_retur: 'Return/Refund' }, 'status', ['Completed']), null);
    // Pesanan yang dibatalkan tetap dibuang, walau sebagian barangnya diretur
    assert.equal(alasanKriteria({ qty: 2, status_marketplace: 'Cancelled', jenis_retur: 'Cancel' }, 'selesai'), 'dibatalkan');
  });
});
