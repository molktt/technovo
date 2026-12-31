// Menghapus run analisis beserta turunannya (aturan, rekomendasi, segmentasi).
// Pemakaian: node scripts/hapus-run-analisis.mjs <id_run> [<id_run> ...]
// Isi run dicetak lebih dulu sebagai konfirmasi.
import { query, withTransaction, closePool } from '../src/config/db.js';

const ids = process.argv.slice(2).map(Number).filter(n => Number.isInteger(n) && n > 0);
if (!ids.length) { console.error('Pemakaian: node scripts/hapus-run-analisis.mjs <id_run> [...]'); process.exit(1); }
const ph = ids.map(() => '?').join(',');

for (const id of ids) {
  const run = await query('SELECT * FROM analisis_run WHERE id_run = ?', [id]);
  if (!run.length) { console.log(`id_run ${id}: tidak ada di database, dilewati.`); continue; }
  const r = run[0];
  const aturan = await query('SELECT COUNT(*) n FROM aturan_asosiasi WHERE id_run = ?', [id]);
  const rekom = await query('SELECT COUNT(*) n FROM rekomendasi WHERE id_run = ?', [id]);
  const seg = await query('SELECT COUNT(*) n FROM segmentasi_rfm WHERE id_run = ?', [id]);
  console.log(`id_run ${id} | periode ${r.periode_mulai} s.d. ${r.periode_akhir} | support ${r.min_support} confidence ${r.min_confidence} | status ${r.status}`);
  console.log(`   dibuat ${r.started_at} s.d. ${r.finished_at} | aturan ${aturan[0].n} | rekomendasi ${rekom[0].n} | segmentasi ${seg[0].n}`);
}

await withTransaction(async connection => {
  await connection.execute(`DELETE FROM rekomendasi WHERE id_run IN (${ph})`, ids);
  await connection.execute(`DELETE FROM aturan_asosiasi WHERE id_run IN (${ph})`, ids);
  await connection.execute(`DELETE FROM segmentasi_rfm WHERE id_run IN (${ph})`, ids);
  await connection.execute(`DELETE FROM analisis_run WHERE id_run IN (${ph})`, ids);
});

const sisa = await query(`SELECT id_run FROM analisis_run WHERE id_run IN (${ph})`, ids);
console.log(`Selesai. Run tersisa dari daftar hapus: ${sisa.length}`);
await closePool();
process.exit(0);
