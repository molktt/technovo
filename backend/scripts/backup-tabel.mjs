// Backup satu tabel Technovo -> file .sql.
// Dump dibuat dari pool mysql2 (tanpa mysqldump): DDL dari SHOW CREATE TABLE,
// data dari SELECT * yang ditulis sebagai INSERT. Password hanya dibaca dari env,
// tidak dicetak.
//
// Pemakaian: node scripts/backup-tabel.mjs [nama-tabel] [nama-file-tanpa-ekstensi]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import pool from '../src/config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const backupDir = path.join(rootDir, 'backups');

function nilaiSql(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v instanceof Date) return `'${v.toISOString().slice(0, 19).replace('T', ' ')}'`;
  const s = String(v);
  if (/[\\ '"\n\r\t]/.test(s)) return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}'`;
  return `'${s}'`;
}

const tabel = process.argv[2] || 'rekomendasi';
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const nama = process.argv[3] ? String(process.argv[3]) : `${tabel}-${stamp}`;
const target = path.join(backupDir, `${nama}.sql`);

if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

const [create] = await pool.query(`SHOW CREATE TABLE \`${tabel}\``);
const ddl = create[0]['Create Table'];
const [rows] = await pool.query(`SELECT * FROM \`${tabel}\``);

const chunks = [];
chunks.push(`-- Backup tabel ${tabel} Technovo\n-- Dibuat: ${new Date().toISOString()}\n-- Baris: ${rows.length}\n\n`);
chunks.push(`SET FOREIGN_KEY_CHECKS = 0;\n\n`);
chunks.push(`DROP TABLE IF EXISTS \`${tabel}\`;\n${ddl};\n\n`);

if (rows.length) {
  const cols = Object.keys(rows[0]);
  const colList = cols.map(c => `\`${c}\``).join(', ');
  for (let i = 0; i < rows.length; i += 100) {
    const slice = rows.slice(i, i + 100);
    const values = slice.map(r => `(${cols.map(c => nilaiSql(r[c])).join(', ')})`).join(',\n  ');
    chunks.push(`INSERT INTO \`${tabel}\` (${colList}) VALUES\n  ${values};\n`);
  }
}

chunks.push('\nSET FOREIGN_KEY_CHECKS = 1;\n');

const isi = chunks.join('');
fs.writeFileSync(target, isi, 'utf8');
const hash = createHash('sha256').update(isi).digest('hex');
fs.writeFileSync(`${target}.sha256`, `${hash}  ${path.basename(target)}\n`);

console.log('Backup selesai.');
console.log(`  Berkas   : ${target}`);
console.log(`  Tabel    : ${tabel}`);
console.log(`  Baris    : ${rows.length}`);
console.log(`  SHA-256  : ${hash}`);
console.log(`  Pemulihan: mysql -u <user> -p <database> < ${path.basename(target)}`);

await pool.end();
