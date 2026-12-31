// Impor pesanan marketplace dari file ekspor asli (file tidak diubah/diwrite).
// Memakai pipeline yang sama dengan menu Import di aplikasi.
// Pemakaian: node scripts/impor-marketplace.mjs <profil> <path-file> [id-user]
import fs from 'fs';
import path from 'path';
import { importaMarketplace } from '../src/services/marketplace/importMarketplace.service.js';
import { closePool, query } from '../src/config/db.js';

const profil = process.argv[2] || 'tiktok';
const file = process.argv[3];
const idUser = Number(process.argv[4] || 8);
if (!file || !fs.existsSync(file)) { console.error('PemUsage: node scripts/impor-marketplace.mjs <profil> <path-file> [id-user]'); process.exit(1); }

const basis = profil === 'tiktok' ? 'setelah_semua_diskon' : 'setelah_diskon';
const buffer = fs.readFileSync(file);
const sebelum = await query('SELECT COUNT(*) n, SUM(total_harga) v FROM pesanan');
const detailSebelum = await query('SELECT COUNT(*) n FROM detail_pesanan');
console.log(`Sebelum impor : pesanan ${sebelum[0].n} (Rp ${Number(sebelum[0].v).toLocaleString('id-ID')}), detail ${detailSebelum[0].n}`);

const hasil = await importaMarketplace(buffer, {
  idUser,
  profil,
  mode_kriteria: 'selesai',
  basis_harga: basis,
  format_tanggal: 'dmy',
  potong_stok: false,
  gunakan_no_hp: false,
  pisahkan_tokopedia: false,
});

console.log('');
console.log('== HASIL IMPOR ==');
console.log(`  Profil             : ${profil} (basis harga ${basis})`);
console.log(`  Total baris diproses : ${hasil.total_baris}`);
console.log(`  Baris berhasil        : ${hasil.baris_berhasil}`);
console.log(`  Baris gagal           : ${hasil.baris_gagal}`);
console.log(`  Status                : ${hasil.status}`);
console.log(`  Pesanan sudah ada     : ${hasil.pesanan_sudah_ada}`);
if (hasil.errors?.length) {
  console.log('  Contoh galat:');
  for (const e of hasil.errors.slice(0, 10)) console.log(`    ${e.pesan}`);
}
const alasan = new Map();
for (const x of hasil.baris_dilewati) alasan.set(x.alasan, (alasan.get(x.alasan) || 0) + (x.jumlah_baris || 1));
console.log('  Baris dilewati:');
for (const [a, n] of [...alasan.entries()].sort((a2, b2) => b2[1] - a2[1])) console.log(`    ${String(n).padStart(6)}  ${a}`);

const sesudah = await query('SELECT COUNT(*) n, SUM(total_harga) v FROM pesanan');
const detailSesudah = await query('SELECT COUNT(*) n FROM detail_pesanan');
console.log('');
console.log(`Sesudah impor : pesanan ${sesudah[0].n} (Rp ${Number(sesudah[0].v).toLocaleString('id-ID')}), detail ${detailSesudah[0].n}`);
console.log(`Tambahan      : pesanan +${sesudah[0].n - sebelum[0].n}, detail +${detailSesudah[0].n - detailSebelum[0].n}`);
console.log(`Nilai         : +Rp ${(Number(sesudah[0].v) - Number(sebelum[0].v)).toLocaleString('id-ID')}`);

await closePool();
process.exit(0);
