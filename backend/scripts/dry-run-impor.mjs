// Dry run impor marketplace: hanya membaca file dan database, tidak menulis apa pun.
// Pemakaian: node scripts/dry-run-impor.mjs <profil> <path-file>
import fs from 'fs';
import path from 'path';
import { bacaMarketplace } from '../src/services/marketplace/pratinjau.service.js';
import { query } from '../src/config/db.js';

const profil = process.argv[2] || 'tiktok';
const file = process.argv[3];
if (!file || !fs.existsSync(file)) {
  console.error('Pemakaian: node scripts/dry-run-impor.mjs <profil> <path-file>');
  process.exit(1);
}

const opsi = {
  profil,
  mode_kriteria: 'selesai',
  basis_harga: profil === 'tiktok' ? 'setelah_semua_diskon' : 'setelah_diskon',
  format_tanggal: 'dmy',
  potong_stok: false,
  gunakan_no_hp: false,
  pisahkan_tokopedia: false,
};

const buffer = fs.readFileSync(file);
const pratinjau = await bacaMarketplace(buffer, opsi);

const baru = pratinjau._orders;
const perBulan = new Map();
for (const o of baru) {
  const bulan = String(o.items[0].tanggal_pesanan).slice(0, 7);
  const entry = perBulan.get(bulan) || { pesanan: 0, baris: 0, nilai: 0 };
  entry.pesanan += 1; entry.baris += o.items.length;
  for (const i of o.items) entry.nilai += (i.harga_satuan || 0) * i.qty;
  perBulan.set(bulan, entry);
}

const alasanPesanan = new Map();
for (const x of pratinjau.baris_dilewati.pesanan) alasanPesanan.set(x.alasan, (alasanPesanan.get(x.alasan) || 0) + x.jumlah_baris);

const totalBarisBaru = baru.reduce((n, o) => n + o.items.length, 0);
const totalNilaiBaru = baru.reduce((n, o) => n + o.items.reduce((s, i) => s + (i.harga_satuan || 0) * i.qty, 0), 0);

console.log(`\n=== DRY RUN IMPOR ${pratinjau.profil.label.toUpperCase()} ===`);
console.log(`Berkas     : ${path.basename(file)}`);
console.log(`Sheet       : ${pratinjau.sheet}`);
console.log(`Baris data  : ${pratinjau.jumlah_baris_mentah}`);
console.log(`Tanggal     : ${pratinjau.rentang_tanggal ? pratinjau.rentang_tanggal.dari + ' s.d. ' + pratinjau.rentang_tanggal.sampai : '-'}`);
console.log('');

console.log('-- PESANAN --');
console.log(`Lolos kriteria (semua)   : ${pratinjau.jumlah_pesanan_lolos}`);
console.log(`Sudah ada di database     : ${pratinjau.pesanan_sudah_ada}`);
console.log(`BARU (akan diimpor)       : ${baru.length}`);
console.log(`Baris detail baru         : ${totalBarisBaru}`);
console.log(`Nilai penjualan baru      : Rp ${totalNilaiBaru.toLocaleString('id-ID')}`);
console.log('');

console.log('-- PERLUANGAN BARU PER BULAN --');
for (const bulan of [...perBulan.keys()].sort()) {
  const e = perBulan.get(bulan);
  console.log(`  ${bulan}  pesanan ${String(e.pesanan).padStart(5)}  baris ${String(e.baris).padStart(5)}  nilai Rp ${e.nilai.toLocaleString('id-ID')}`);
}

console.log('');
console.log('-- PESANAN YANG DILEWATI (per alasan, jumlah baris) --');
for (const [alasan, n] of [...alasanPesanan.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(n).padStart(6)}  ${alasan}`);
}
console.log(`  ${String(pratinjau.baris_dilewati.jumlah_baris_nondata).padStart(6)}  baris nondata/deskripsi`);
console.log('');

console.log('-- SKU TIDAK COCOK --');
console.log(`  ${pratinjau.sku_tidak_cocok.length} SKU, ${pratinjau.sku_tidak_cocok.reduce((n, x) => n + x.jumlah_baris, 0)} baris`);
for (const s of pratinjau.sku_tidak_cocok.slice(0, 20)) console.log(`  ${s.kode_sku} (${s.jumlah_pesanan} pesanan, ${s.jumlah_baris} baris) - ${s.nama_produk || ''} ${s.variasi || ''}`);
console.log('');

console.log('-- PLATFORM BELUM ADA DI MASTER --');
console.log(`  ${pratinjau.platform_belum_ada.join(', ') || '(tidak ada)'}`);
console.log('');

// Cek apakah pesanan baru ini benar-benar belum ada di database
if (baru.length) {
  const no = baru.map(o => o.no_pesanan);
  const potong = [];
  for (let i = 0; i < no.length; i += 500) {
    const bagian = no.slice(i, i + 500);
    const ph = bagian.map(() => '?').join(',');
    const rows = await query(`SELECT no_pesanan FROM pesanan WHERE no_pesanan IN (${ph})`, bagian);
    potong.push(...rows.map(r => r.no_pesanan));
  }
  console.log(`-- VERIFIKASI KEBARUAN --`);
  console.log(`  Pesanan baru terdaftar di database  : ${potong.length} (harus 0)`);
  const contoh = baru.slice(0, 5).map(o => ({ no_pesanan: o.no_pesanan, tanggal: o.items[0].tanggal_pesanan, baris: o.items.length, qty: o.items.reduce((s, i) => s + i.qty, 0), nilai: o.items.reduce((s, i) => s + (i.harga_satuan || 0) * i.qty, 0) }));
  console.log(`  Contoh pesanan baru:`);
  for (const c of contoh) console.log(`    ${c.no_pesanan}  ${c.tanggal}  ${c.baris} baris  qty ${c.qty}  Rp ${c.nilai.toLocaleString('id-ID')}`);
}
console.log('');
process.exit(0);
