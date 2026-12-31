// Verifikasi rekomendasi berbasis aturan tanpa menyimpan apa pun ke database.
//
// Menjalankan pengumpulan data dari database, lalu menyusun rekomendasi
// seperti yang dilakukan saat analisis berjalan. Hasilnya dicetak untuk
// diperiksa manual.
//
//   node scripts/verifikasi-rekomendasi.mjs [dari] [sampai]
//
// Contoh: node scripts/verifikasi-rekomendasi.mjs 2026-06-01 2026-12-31
import { query } from '../src/config/db.js';
import {
  ambilDataLaptopTerlaris,
  ambilDataStokAksesoris,
  ambilDataTrenKategori,
  ambilDataSlotLive,
  ambilDataRepeatLaptop,
} from '../src/services/analisis/dataRekomendasi.js';
import { jenisProduk, jenisDariNama, daftarJenis } from '../src/services/analisis/jenisProduk.js';
import { merekDariNama, susunTrenKategori } from '../src/services/analisis/rekomendasiBisnis.js';
import { generateRekomendasi } from '../src/services/analisis/rekomendasi.js';

const dari = process.argv[2] || '2026-01-01';
const sampai = process.argv[3] || '2026-12-31';

const produk = await query(`
  SELECT pr.id_produk, pr.nama_produk, pr.kode_sku, pr.stok, k.nama_kategori
  FROM produk pr LEFT JOIN kategori_produk k ON k.id_kategori = pr.id_kategori
`);

const petaJenis = new Map();
const produkMap = new Map();
for (const p of produk) {
  const jenis = jenisProduk(p.kode_sku) || jenisDariNama(p.nama_produk);
  if (jenis) petaJenis.set(Number(p.id_produk), jenis);
  produkMap.set(Number(p.id_produk), {
    id_produk: Number(p.id_produk),
    nama_produk: p.nama_produk,
    merek: merekDariNama(p.nama_produk),
    nama_kategori: p.nama_kategori || '-',
    stok: Number(p.stok || 0),
  });
}

const idProdukLaptop = [...produkMap.keys()].filter(id => petaJenis.get(id) === 'Laptop');

// Aturan dari run terakhir yang selesai (level jenis)
const runTerakhir = await query(
  "SELECT id_run FROM analisis_run WHERE status = 'selesai' ORDER BY id_run DESC LIMIT 1",
);
const idRun = runTerakhir[0]?.id_run;
const barisAturan = idRun
  ? await query(
    "SELECT antecedent, consequent, lift FROM aturan_asosiasi WHERE id_run = ? AND segmen = 'Semua' LIMIT 50",
    [idRun],
  )
  : [];
const rules = barisAturan.map(r => ({
  antecedent: JSON.parse(r.antecedent),
  consequent: JSON.parse(r.consequent),
  lift: Number(r.lift),
}));
const produkNames = new Map(daftarJenis().map(j => [j, j]));

const laptopTerlaris = await ambilDataLaptopTerlaris({ periodeMulai: dari, periodeAkhir: sampai, idProdukLaptop, produk: produkMap });
const repeat = await ambilDataRepeatLaptop({ periodeMulai: dari, periodeAkhir: sampai, idProdukLaptop });
const stok = await ambilDataStokAksesoris({ periodeMulai: dari, periodeAkhir: sampai, windowHari: 90, produk: produkMap, jenisProduk: petaJenis });
const tren = await ambilDataTrenKategori({ periodeMulai: dari, periodeAkhir: sampai });
const slot = await ambilDataSlotLive({ periodeMulai: dari, periodeAkhir: sampai });
const trenKategori = susunTrenKategori(tren, dari, sampai);

const rekomendasi = generateRekomendasi(
  { rules, segmenRules: {} },
  {
    rules,
    produkNames,
    ringkasanSegmen: {},
    slotLive: slot,
    laptopRepeat: repeat,
    laptopTerlaris,
    stokAksesoris: { aksesoris: stok, bundle: {} },
    trenKategori,
    batas: {
      laptopRepeatMin: 0.1,
      laptopRankTop: 5,
      stokHariMaks: 90,
      trenTurunMin: 0.15,
      slotMinSesi: 5,
      slotTop: 3,
    },
    minCount: 2,
  },
);

const jenisDitampilkan = ['repeat_laptop', 'laptop_terlaris', 'stok_persediaan', 'tren_kategori', 'waktu_platform'];
for (const r of rekomendasi.filter(x => jenisDitampilkan.includes(x.jenis))) {
  console.log('---');
  console.log(`[${r.jenis}] ${r.judul}`);
  console.log(`  aksi: ${r.deskripsi_aksi}`);
  console.log(`  angka: ${r.dasar_data}`);
  console.log(`  prioritas: ${r.prioritas}`);
}

process.exit(0);
