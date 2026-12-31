// Menjalankan analisis (RFM + Apriori + rekomendasi) lewat service yang sama dengan API.
// Pemakaian: node scripts/jalankan-analisis.mjs <level> <min_support> <min_confidence> [dari] [sampai]
import { jalankanAnalisis } from '../src/services/analisis/analisis.service.js';
import { query, closePool } from '../src/config/db.js';

const level = process.argv[2] || 'jenis';
const minSupport = Number(process.argv[3] || 0.02);
const minConfidence = Number(process.argv[4] || 0.3);
const dari = process.argv[5] || '2025-10-01';
const sampai = process.argv[6] || '2026-10-31';

const hasil = await jalankanAnalisis({
  periode_mulai: dari,
  periode_akhir: sampai,
  min_support: minSupport,
  min_confidence: minConfidence,
  level,
  id_user: 8,
  paksa_hitung_rfm: true,
});

console.log(`== ANALISIS ${level.toUpperCase()} | support ${minSupport} | confidence ${minConfidence} | ${dari} s.d. ${sampai} ==`);
console.log(`id_run            : ${hasil.id_run}`);
console.log(`Transaksi diambil : ${hasil.transaksi_diambil ?? '-'} | dipakai: ${hasil.transaksi_dipakai ?? '-'}`);
if (hasil.dihapus) console.log(`Dibuang            : ${JSON.stringify(hasil.dihapus)}`);
console.log(`Total transaksi analisis : ${hasil.total_transaksi ?? '-'}`);

const seg = await query('SELECT segmen, COUNT(*) n, ROUND(AVG(monetary)) avg_monetary, ROUND(AVG(frequency),1) avg_freq, ROUND(AVG(recency),1) avg_recency FROM segmentasi_rfm WHERE id_run = ? GROUP BY segmen ORDER BY n DESC', [hasil.id_run]);
console.log('');
console.log('== RFM per segmen ==');
console.log('segmen            pelanggan  rata2 monetary  rata2 freq  rata2 recency');
for (const s of seg) console.log(`${String(s.segmen).padEnd(18)}${String(s.n).padStart(8)}${String(s.avg_monetary).padStart(16)}${String(s.avg_freq).padStart(12)}${String(s.avg_recency).padStart(13)}`);

const at = await query('SELECT * FROM aturan_asosiasi WHERE id_run = ? ORDER BY support DESC', [hasil.id_run]);
console.log('');
console.log(`== Aturan asosiasi: ${at.length} ==`);
for (const a of at.slice(0, 15)) console.log(`  ${a.antecedent} -> ${a.konsekuen ?? a.consequent} | sup ${a.support} | conf ${a.confidence} | lift ${a.lift} | trx ${a.jumlah_transaksi} | segmen ${a.segmen}`);

const re = await query('SELECT COUNT(*) n FROM rekomendasi WHERE id_run = ?', [hasil.id_run]);
console.log(`Rekomendasi tersimpan: ${re[0].n}`);

await closePool();
process.exit(0);
