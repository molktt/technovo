// Verifikasi tab Produk: menjalankan analisis dengan parameter bawaan aplikasi
// untuk satu periode, lalu memeriksa 10 aturan yang tampil pada halaman.
// Pemakaian: node scripts/verifikasi-tab-produk.mjs [dari] [sampai]
import { jalankanAnalisis, getAturan, getFrequentItemsets } from '../src/services/analisis/analisis.service.js';
import { closePool } from '../src/config/db.js';

const dari = process.argv[2] || '2025-10-01';
const sampai = process.argv[3] || '2026-10-31';

// Parameter sengaja tidak diisi, jadi memakai bawaan aplikasi
// (level jenis, minimal support 2%, minimal confidence 30%)
const hasil = await jalankanAnalisis({
  periode_mulai: dari,
  periode_akhir: sampai,
  id_user: 8,
});

const parameter = hasil.parameter || {};
console.log('== ANALISIS JALURAN DARI BAWAAN APLIKASI ==');
console.log(`  id_run       : ${hasil.id_run}`);
console.log(`  periode      : ${parameter.periode_mulai} s.d. ${parameter.periode_akhir}`);
console.log(`  level        : ${parameter.level}`);
console.log(`  min_support  : ${parameter.min_support}`);
console.log(`  min_confidence: ${parameter.min_confidence}`);
console.log(`  min_count    : ${parameter.min_count}`);

const aturan = await getAturan({ id_run: hasil.id_run, page: 1, limit: 10 });
console.log('');
console.log(`== ATURAN ASOSIASI (segmen ${aturan.ringkasan.segmen}, level ${aturan.ringkasan.level}) ==`);
console.log(`total aturan di run : ${aturan.ringkasan.total_rules}`);
console.log('No | Antecedent | Consequent | Support | Confidence | Lift | Transaksi');
aturan.data.forEach((r, i) => {
  console.log([
    i + 1,
    (r.antecedent_names || []).join(' + '),
    (r.consequent_names || []).join(' + '),
    `${(Number(r.support) * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`,
    `${(Number(r.confidence) * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`,
    Number(r.lift).toLocaleString('id-ID', { maximumFractionDigits: 2 }),
    Number(r.jumlah_transaksi).toLocaleString('id-ID'),
  ].join(' | '));
});

const itemset = await getFrequentItemsets({ id_run: hasil.id_run, limit: 10 });
console.log('');
console.log(`== FREQUENT ITEMSET (level ${itemset.meta.level}) ==`);
itemset.data.forEach((it, i) => {
  console.log(`${i + 1}. ${(it.item_names || []).join(' + ')} | ${Number(it.jumlah_transaksi).toLocaleString('id-ID')} transaksi | support ${(Number(it.support) * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`);
});
console.log(`total itemset: ${itemset.meta.total}`);

await closePool();
process.exit(0);
