// Skrip uji Apriori: membandingkan jumlah aturan dan waktu komputasi
// untuk beberapa kombinasi minimal support dan minimal confidence.
//
// Jalankan:
//   node scripts/uji-apriori.js
//   node scripts/uji-apriori.js --dari 2025-10-01 --sampai 2026-10-31
//   node scripts/uji-apriori.js 2025-10-01 2026-10-31
//   node scripts/uji-apriori.js --dari 2025-10-01 --sampai 2026-10-31 \
//        --support 0.001,0.002,0.005,0.01 --confidence 0.5,0.7,0.8 --count 2
//   node scripts/uji-apriori.js --level jenis --support 0.01,0.02,0.03 \
//        --confidence 0.1,0.2,0.3,0.4 --top 5
//
// Skrip ini hanya membaca data (tidak menambah atau mengubah transaksi).

import { query } from '../src/config/db.js';
import { bersihkanTransaksi } from '../src/services/analisis/preprocessing.js';
import { apriori } from '../src/services/analisis/apriori.js';
import { formatTanggal, parseTanggal } from '../src/services/analisis/rfm.js';
import { DAFTAR_LEVEL, keLevelJenis, petaJenisProduk } from '../src/services/analisis/jenisProduk.js';

// Nilai bawaan skrip (parameter bawaan aplikasi tidak diubah)
const SUPPORT_BAWAAN = [0.001, 0.002, 0.005, 0.01];
const CONFIDENCE_BAWAAN = [0.5, 0.7, 0.8];
const MIN_COUNT_BAWAAN = 2;
const HARI_PERIODE_BAWAAN = 180;

/**
 * Baca argumen baris perintah
 * @param {string[]} argv - Argumen tanpa node dan nama skrip
 * @returns {Object} Opsi {dari, sampai, support, confidence, minCount}
 */
function bacaArgumen(argv) {
  const opsi = {
    dari: null,
    sampai: null,
    support: SUPPORT_BAWAAN,
    confidence: CONFIDENCE_BAWAAN,
    minCount: MIN_COUNT_BAWAAN,
    level: 'produk',
    top: 0,
  };

  const posisi = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dari' || arg === '--mulai') {
      opsi.dari = argv[++i];
    } else if (arg === '--sampai' || arg === '--akhir') {
      opsi.sampai = argv[++i];
    } else if (arg === '--support') {
      opsi.support = String(argv[++i]).split(',').map(Number);
    } else if (arg === '--confidence') {
      opsi.confidence = String(argv[++i]).split(',').map(Number);
    } else if (arg === '--count') {
      opsi.minCount = Number(argv[++i]);
    } else if (arg === '--level') {
      opsi.level = String(argv[++i]);
    } else if (arg === '--top') {
      opsi.top = Number(argv[++i]);
    } else if (arg.startsWith('--')) {
      throw new Error(`Argumen tidak dikenal: ${arg}`);
    } else {
      posisi.push(arg);
    }
  }

  // Periode juga bisa ditulis sebagai dua argumen berurutan
  if (posisi.length === 2) {
    opsi.dari = opsi.dari || posisi[0];
    opsi.sampai = opsi.sampai || posisi[1];
  } else if (posisi.length === 1) {
    throw new Error('Periode butuh dua tanggal: dari dan sampai');
  }

  if (!DAFTAR_LEVEL.includes(opsi.level)) {
    throw new Error('Level analisis harus produk atau jenis');
  }

  return opsi;
}

/**
 * Ambil transaksi marketplace dalam periode tertentu, dikelompokkan per pesanan
 * @param {string} mulai
 * @param {string} akhir
 * @returns {Promise<Object[]>}
 */
async function ambilTransaksi(mulai, akhir) {
  const rows = await query(`
    SELECT p.id_pesanan, p.id_pelanggan, DATE(p.tanggal_pesanan) as tanggal,
           p.total_harga, dp.id_produk
    FROM pesanan p
    JOIN detail_pesanan dp ON p.id_pesanan = dp.id_pesanan
    WHERE p.status != 'dibatalkan'
      AND p.tanggal_pesanan >= ?
      AND p.tanggal_pesanan < ?
    ORDER BY p.id_pesanan, dp.id_produk
  `, [mulai, akhir]);

  const pesananMap = new Map();
  for (const row of rows) {
    if (!pesananMap.has(row.id_pesanan)) {
      pesananMap.set(row.id_pesanan, {
        id_pesanan: row.id_pesanan,
        id_pelanggan: row.id_pelanggan,
        tanggal: row.tanggal,
        total_harga: Number(row.total_harga),
        items: [],
      });
    }
    pesananMap.get(row.id_pesanan).items.push(row.id_produk);
  }

  return Array.from(pesananMap.values());
}

function persen(nilai) {
  return `${(Number(nilai) * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;
}

function pad(teks, lebar) {
  return String(teks).padEnd(lebar);
}

function padKiri(teks, lebar) {
  return String(teks).padStart(lebar);
}

async function main() {
  const opsi = bacaArgumen(process.argv.slice(2));

  // Periode: dari argumen, atau 180 hari terakhir bila tidak diisi
  const akhirOtomatis = parseTanggal(new Date());
  const mulaiOtomatis = new Date(akhirOtomatis.getTime() - HARI_PERIODE_BAWAAN * 24 * 60 * 60 * 1000);

  const mulai = opsi.dari ? parseTanggal(opsi.dari) : mulaiOtomatis;
  const sampai = opsi.sampai ? parseTanggal(opsi.sampai) : akhirOtomatis;

  if (mulai > sampai) {
    throw new Error('Tanggal dari harus lebih awal dari tanggal sampai');
  }

  const mulaiStr = formatTanggal(mulai);
  // Batas atas dibuat setengah terbuka agar transaksi pada tanggal terakhir ikut terhitung
  const sampaiStr = formatTanggal(new Date(sampai.getTime() + 24 * 60 * 60 * 1000));

  const transaksi = await ambilTransaksi(mulaiStr, sampaiStr);

  const { data: dataBersih, dihapus } = bersihkanTransaksi(transaksi, { filterOutlier: true, k: 3 });

  // Level jenis: item transaksi diganti nama jenis produk
  let items = dataBersih.map(t => ({ id_pesanan: t.id_pesanan, items: t.items }));
  if (opsi.level === 'jenis') {
    const daftarProduk = await query('SELECT id_produk, kode_sku, nama_produk FROM produk');
    const petaJenis = petaJenisProduk(daftarProduk);
    items = keLevelJenis(items, petaJenis);
  }

  const tanggalTransaksi = transaksi.map(t => t.tanggal).filter(Boolean).sort();
  const tanggalPertama = tanggalTransaksi[0] || '—';
  const tanggalTerakhir = tanggalTransaksi[tanggalTransaksi.length - 1] || '—';
  const multiProduk = dataBersih.filter(t => t.items.length >= 2).length;

  console.log(`Periode              : ${mulaiStr} sampai ${formatTanggal(sampai)}`);
  console.log(`Level analisis       : ${opsi.level}`);
  console.log(`Transaksi diambil    : ${transaksi.length}`);
  console.log(`Transaksi dipakai    : ${dataBersih.length}`);
  console.log(`  dibuang            : tanpa item ${dihapus.tanpa_item}, nilai nol ${dihapus.nilai_nol}, outlier ${dihapus.outlier}`);
  console.log(`Transaksi minimal 2 produk : ${multiProduk}`);
  console.log(`Transaksi pertama    : ${tanggalPertama}`);
  console.log(`Transaksi terakhir   : ${tanggalTerakhir}`);
  console.log(`Minimal jumlah transaksi (count) : ${opsi.minCount}`);
  console.log('');

  const lebar = [12, 14, 14, 20, 12];
  const header = [
    pad('min support', lebar[0]),
    pad('min confidence', lebar[1]),
    padKiri('jumlah aturan', lebar[2]),
    padKiri('min transaksi', lebar[3]),
    padKiri('waktu (ms)', lebar[4]),
  ];
  console.log(header.join(''));
  console.log('-'.repeat(lebar.reduce((a, b) => a + b, 0)));

  const hasil = [];

  for (const minSupport of opsi.support) {
    for (const minConfidence of opsi.confidence) {
      const mulaiWaktu = process.hrtime.bigint();
      const { rules, stats } = apriori(items, {
        minSupport,
        minConfidence,
        minCount: opsi.minCount,
        maxLen: 3,
        maxConsequent: 1,
      });
      const waktu = Number(process.hrtime.bigint() - mulaiWaktu) / 1e6;

      hasil.push({
        minSupport,
        minConfidence,
        jumlahAturan: rules.length,
        minTransaksi: stats.minSupportAbs,
        waktu: Math.round(waktu * 100) / 100,
        aturanTeratas: opsi.top > 0 ? rules.slice(0, opsi.top) : [],
      });

      console.log(
        [
          pad(persen(minSupport), lebar[0]),
          pad(persen(minConfidence), lebar[1]),
          padKiri(rules.length, lebar[2]),
          padKiri(stats.minSupportAbs, lebar[3]),
          padKiri(waktu.toFixed(2), lebar[4]),
        ].join('')
      );
    }
  }

  const totalAturan = hasil.reduce((s, h) => s + h.jumlahAturan, 0);
  console.log('');
  console.log(`Total kombinasi diuji : ${hasil.length}`);
  console.log(`Jumlah aturan (suma)  : ${totalAturan}`);
  console.log('Catatan: jumlah aturan sudah disaring lift > 1.');

  if (opsi.top > 0) {
    console.log('');
    console.log(`Aturan teratas per kombinasi (maks ${opsi.top} aturan):`);
    for (const h of hasil) {
      console.log('');
      console.log(`  support ${persen(h.minSupport)} · confidence ${persen(h.minConfidence)} · ${h.jumlahAturan} aturan`);
      if (!h.aturanTeratas.length) {
        console.log('    (tidak ada aturan yang lolos)');
        continue;
      }
      for (const r of h.aturanTeratas) {
        console.log(`    ${r.antecedent.join(' + ')} → ${r.consequent.join(' + ')} | support ${persen(r.support)} | confidence ${persen(r.confidence)} | lift ${r.lift.toFixed(2)} | ${r.count} transaksi`);
      }
    }
  }

  return hasil;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Skrip gagal:', error.message);
    process.exit(1);
  });
