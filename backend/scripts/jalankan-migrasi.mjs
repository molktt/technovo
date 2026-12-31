// Menjalankan satu berkas migrasi SQL di folder migrations.
//
//   node scripts/jalankan-migrasi.mjs 20261226_rekomendasi_jenis.sql
//
// Berkas migrasi dijalankan apa adanya sesuai urutan di folder. Migrasi yang
// sudah pernah dijalankan tidak boleh diulang, jadi jalankan hanya berkas
// yang memang belum diterapkan.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, closePool } from '../src/config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const folderMigrasi = path.resolve(__dirname, '../migrations');

const namaBerkas = process.argv[2];
if (!namaBerkas) {
  console.error('Usage: node scripts/jalankan-migrasi.mjs <nama-berkas.sql>');
  console.error('Berkas yang tersedia:');
  for (const f of fs.readdirSync(folderMigrasi).filter(f => f.endsWith('.sql')).sort()) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

const jalur = path.join(folderMigrasi, namaBerkas);
if (!fs.existsSync(jalur)) {
  console.error(`Berkas migrasi tidak ditemukan: ${namaBerkas}`);
  process.exit(1);
}

const sql = fs.readFileSync(jalur, 'utf8');
console.log(`Menjalankan ${namaBerkas}...`);
console.log(sql.trim());
console.log('---');

// Pisahkan pernyataan per titik koma, abaikan yang di dalam komentar
const pernyataan = sql
  .split('\n')
  .filter(baris => !baris.trim().startsWith('--'))
  .join('\n')
  .split(';')
  .map(b => b.trim())
  .filter(Boolean);

try {
  for (const stmt of pernyataan) {
    await query(stmt);
  }
  console.log('Selesai.');
} catch (error) {
  console.error('Gagal:', error.message);
  await closePool().catch(() => {});
  process.exit(1);
}

await closePool();
process.exit(0);
