// Investigasi pesanan kosong di database: apakah itemnya ada di file ekspor?
// Hanya membaca. Pemakaian: node scripts/audit-pesanan-kosong.mjs <path-file-tiktok>
import fs from 'fs';
import ExcelJS from 'exceljs';
import { query } from '../src/config/db.js';
import { parseAngka, parseMarketplaceDate } from '../src/services/marketplace/normalize.js';

const file = process.argv[2];
if (!file || !fs.existsSync(file)) { console.error('Pemakaian: node scripts/audit-pesanan-kosong.mjs <path-file>'); process.exit(1); }

const kosong = await query(`
  SELECT p.id_pesanan, p.no_pesanan, p.tanggal_pesanan, p.status, p.total_item, p.total_harga,
         pl.nama_platform, c.nama AS nama_pelanggan
  FROM pesanan p
  JOIN platform pl ON pl.id_platform = p.id_platform
  LEFT JOIN pelanggan c ON c.id_pelanggan = p.id_pelanggan
  WHERE NOT EXISTS (SELECT 1 FROM detail_pesanan d WHERE d.id_pesanan = p.id_pesanan)
  ORDER BY p.tanggal_pesanan`);

console.log(`Pesanan tanpa detail di database: ${kosong.length}`);

const wb = new ExcelJS.Workbook();
await wb.xlsx.load(fs.readFileSync(file));
const ws = wb.worksheets[0];
const head = ws.getRow(1);
const col = new Map();
head.eachCell({ includeEmpty: false }, (cell, c) => col.set(String(cell.value ?? '').trim(), c));
const ambil = (row, name) => { const c = col.get(name); return c ? row.getCell(c).value : null; };

const byOrder = new Map();
for (let n = 2; n <= ws.actualRowCount; n += 1) {
  const row = ws.getRow(n);
  const id = String(ambil(row, 'Order ID') ?? '').trim();
  if (!id) continue;
  const qty = parseAngka(ambil(row, 'Quantity')) || 0;
  const ret = parseAngka(ambil(row, 'Sku Quantity of return')) || 0;
  const entry = { baris: n, sku: String(ambil(row, 'Seller SKU') ?? '').trim(), produk: String(ambil(row, 'Product Name') ?? '').trim(), qty, ret, status: String(ambil(row, 'Order Status') ?? '').trim(), retur: String(ambil(row, 'Cancelation/Return Type') ?? '').trim(), harga: parseAngka(ambil(row, 'SKU Subtotal After Discount')) || 0, waktu: parseMarketplaceDate(ambil(row, 'Created Time'), 'dmy') };
  if (!byOrder.has(id)) byOrder.set(id, []);
  byOrder.get(id).push(entry);
}

const hasil = [];
for (const k of kosong) {
  const baris = byOrder.get(k.no_pesanan) || [];
  hasil.push({
    no_pesanan: k.no_pesanan,
    tanggal_db: k.tanggal_pesanan,
    platform: k.nama_platform,
    status_db: k.status,
    total_harga_db: k.total_harga,
    ada_di_file: baris.length > 0,
    jumlah_baris_file: baris.length,
    qty_file: baris.reduce((s, b) => s + b.qty, 0),
    retur_file: baris.reduce((s, b) => s + b.ret, 0),
    qty_bersih: baris.reduce((s, b) => s + (b.qty - b.ret), 0),
    status_file: [...new Set(baris.map(b => b.status))].join(' | '),
    retur_file_jenis: [...new Set(baris.map(b => b.retur))].join(' | '),
    nilai_file: baris.reduce((s, b) => s + b.harga, 0),
    contoh_baris: baris.slice(0, 3).map(b => `baris ${b.baris} ${b.sku} qty=${b.qty} ret=${b.ret}`).join(' ; '),
  });
}

const ada = hasil.filter(h => h.ada_di_file);
const tidak = hasil.filter(h => !h.ada_di_file);
console.log(`  Ada di file ekspor : ${ada.length}`);
console.log(`  Tidak ada di file  : ${tidak.length}`);
console.log('');

const grup = new Map();
for (const h of ada) {
  const kunci = `${h.status_file} | ${h.retur_file_jenis} | qty_file=${h.qty_file} retur=${h.retur_file} bersih=${h.qty_bersih} | baris=${h.jumlah_baris_file}`;
  const g = grup.get(kunci) || { n: 0, contoh: h, nilai: 0 };
  g.n += 1; g.nilai += h.nilai_file;
  grup.set(kunci, g);
}
console.log('== POLA PESANAN KOSONG YANG ADA DI FILE ==');
for (const [kunci, g] of [...grup.entries()].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`  ${g.n} pesanan | ${kunci} | nilai file Rp ${g.nilai.toLocaleString('id-ID')}`);
  console.log(`     contoh ${g.contoh.no_pesanan} (${g.contoh.tanggal_db}) : ${g.contoh.contoh_baris}`);
}

console.log('');
console.log('== PESANAN KOSONG YANG TIDAK ADA DI FILE ==');
for (const h of tidak.slice(0, 60)) console.log(`  ${h.no_pesanan}  ${h.tanggal_db}  ${h.platform}  status ${h.status_db}`);
if (tidak.length > 60) console.log(`  ... dan ${tidak.length - 60} lainnya`);

console.log('');
console.log('== TOTAL NILAI DI FILE UNTUK PESANAN KOSONG ==');
console.log(`  Rp ${ada.reduce((s, h) => s + h.nilai_file, 0).toLocaleString('id-ID')}`);

fs.writeFileSync('backend/tmp-pesanan-kosong.json', JSON.stringify(hasil, null, 2));
process.exit(0);
