// Pemulihan database dari file backup .sql hasil scripts/backup-db.mjs.
// Pemakaian: node scripts/restore-db.mjs <nama-database-tujuan> [nama-file-backup]
// Catatan: skrip ini MENGHAPUS tabel yang ada di database tujuan sebelum memulihkan.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import env from '../src/config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const backupDir = path.join(rootDir, 'backups');

const targetDb = process.argv[2];
if (!targetDb) {
  console.error('Pemakaian: node scripts/restore-db.mjs <nama-database-tujuan> [nama-file-backup]');
  process.exit(1);
}
const namaFile = process.argv[3] || fs.readdirSync(backupDir).filter(f => f.endsWith('.sql')).sort().at(-1);
const sumber = path.join(backupDir, namaFile);
if (!fs.existsSync(sumber)) { console.error(`Berkas backup tidak ditemukan: ${sumber}`); process.exit(1); }

const sql = fs.readFileSync(sumber, 'utf8');

// Pemecah statement: pisahkan pada ";" di luar string literal dan komentar.
function pecahStatement(teks) {
  const hasil = [];
  let buf = '';
  let dalamKutip = false;
  let escape = false;
  for (let i = 0; i < teks.length; i += 1) {
    const c = teks[i];
    if (escape) { buf += c; escape = false; continue; }
    if (c === '\\') { buf += c; escape = true; continue; }
    if (c === "'") { dalamKutip = !dalamKutip; buf += c; continue; }
    if (c === ';' && !dalamKutip) { if (buf.trim()) hasil.push(buf.trim()); buf = ''; continue; }
    buf += c;
  }
  if (buf.trim()) hasil.push(buf.trim());
  // Buang baris komentar di awal statement; sisanya tetap dijalankan (termasuk DROP TABLE).
  return hasil.map(s => s.replace(/^(?:--[^\n]*\n)+/, '').trim()).filter(s => s.length > 0);
}

const statement = pecahStatement(sql);

const conn = await mysql.createConnection({
  host: env.DB_HOST, port: env.DB_PORT, user: env.DB_USER, password: env.DB_PASSWORD,
  multipleStatements: false, charset: 'utf8mb4_general_ci',
});

await conn.query(`CREATE DATABASE IF NOT EXISTS \`${targetDb}\` CHARACTER SET utf8mb4`);
await conn.query(`USE \`${targetDb}\``);

let dijalankan = 0;
await conn.query('SET FOREIGN_KEY_CHECKS = 0');
for (const s of statement) {
  const bersih = s.trim();
  if (!bersih) continue;
  await conn.query(bersih);
  dijalankan += 1;
}
await conn.query('SET FOREIGN_KEY_CHECKS = 1');

const [tables] = await conn.query(
  `SELECT TABLE_NAME AS t, TABLE_ROWS AS r FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,
  [targetDb]
);
console.log(`Pemulihan selesai ke database "${targetDb}".`);
console.log(`  Sumber     : ${namaFile}`);
console.log(`  Statement  : ${dijalankan} dijalankan`);
console.log(`  Tabel      : ${tables.length}`);
console.log('  Catatan    : dump memakai DROP TABLE IF EXISTS, jadi tabel lama di database tujuan hilang.');

await conn.end();
