// Rekomendasi - Fungsi murni untuk generate rekomendasi
// Bahasa Indonesia, bahasa bisnis
import {
  rekomendasiRepeatLaptop,
  rekomendasiLaptopTerlaris,
  rekomendasiStokAksesoris,
  rekomendasiTrenKategori,
  rekomendasiSlotLive,
  pilihAturanBundling,
} from './rekomendasiBisnis.js';
import { namaSegmen } from './namaSegmen.js';

/**
 * Prioritas rekomendasi
 */
const PRIORITAS = ['tinggi', 'sedang', 'rendah'];

/**
 * Segmen yang prioritasnya tinggi, sisanya sedang
 */
const SEGMENT_PRIORITAS_TINGGI = ['Champions', 'At Risk'];

/**
 * Strategi per segmen
 *
 * `nama` dipakai untuk tampilan Bahasa Indonesia. Kunci segmen tetap memakai
 * nama baku RFM karena menjadi kunci data pada tabel `segmentasi_rfm`.
 */
export const STRATEGI_SEGMEN = {
  'Champions': {
    nama: 'Pelanggan Unggulan',
    judul: 'Program Loyalitas untuk Pelanggan Unggulan',
    deskripsi: 'Pelanggan berharga tinggi yang aktif membeli. Dorong dengan program loyalitas eksklusif, akses awal ke produk premium, dan iming-iming tingkat tinggi.',
    aksi: 'Buat program keanggotaan platinum dengan keuntungan eksklusif. Berikan akses lebih awal ke produk baru dan diskon khusus untuk pelanggan setia.',
  },
  'Loyal Customers': {
    nama: 'Pelanggan Setia',
    judul: 'Bundling dan Peningkatan Nilai untuk Pelanggan Setia',
    deskripsi: 'Pelanggan yang sering membeli dengan nilai baik. Tingkatkan dengan paket produk dan dorong pembelian produk premium.',
    aksi: 'Buat paket gabungan produk yang sering dibeli bersamaan. Tawarkan upgrade ke produk lebih tinggi dengan harga khusus.',
  },
  'New Customers': {
    nama: 'Pelanggan Baru',
    judul: 'Program Awal untuk Pelanggan Baru',
    deskripsi: 'Pelanggan baru yang baru pertama kali membeli. Dorong transaksi kedua dengan paket awal dan pengalaman yang baik.',
    aksi: 'Kirimkan penawaran selamat datang untuk transaksi kedua dengan diskon. Berikan panduan produk dan tips penggunaan untuk membangun hubungan.',
  },
  'Potential Loyalist': {
    nama: 'Calon Pelanggan Setia',
    judul: 'Dorong Menjadi Pelanggan Setia',
    deskripsi: 'Pelanggan yang baru saja belanja tetapi belum sering dan nilainya belum tinggi. Berikan insentif untuk meningkatkan frekuensi dan nilai pembelian.',
    aksi: 'Tawarkan poin loyalitas yang lebih tinggi untuk pembelian berikutnya. Kirimkan penawaran yang disesuaikan dengan riwayat pembelian terbaru.',
  },
  'Need Attention': {
    nama: 'Perlu Perhatian',
    judul: 'Retensi Sebelum Tidak Aktif',
    deskripsi: 'Pelanggan yang mulai tidak aktif. Berikan insentif khusus untuk menarik kembali.',
    aksi: 'Kirimkan penawaran khusus dengan batas waktu. Berikan rekomendasi produk berdasarkan riwayat pembelian sebelumnya.',
  },
  'At Risk': {
    nama: 'Pelanggan Berisiko',
    judul: 'Promo Retensi Segera untuk Pelanggan Berisiko',
    deskripsi: 'Pelanggan yang mulai kehilangan minat. Perlu intervensi segera dengan promo menarik.',
    aksi: 'Kirimkan kampanye pengembalian pelanggan dengan penawaran yang menarik. Sesuaikan pesan dengan produk yang mungkin mereka sukai.',
  },
  'Lost Customers': {
    nama: 'Pelanggan Hilang',
    judul: 'Pengembalian Pelanggan dengan Biaya Rendah',
    deskripsi: 'Pelanggan yang sudah lama tidak aktif. Ajak kembali dengan biaya rendah untuk mengukur respons.',
    aksi: 'Kirimkan pengingat sederhana atau survei. Jika pelanggan merespons, baru berikan penawaran yang lebih besar.',
  },
};

/**
 * Tentukan prioritas rekomendasi
 * @param {Object} rule - Aturan asosiasi
 * @param {number} minCount - Minimum count
 * @returns {string}
 */
function tentukanPrioritas(rule, minCount) {
  const { lift, confidence, count } = rule;

  // Tinggi: lift >= 2, confidence >= 0.5, count >= 3 x minCount
  if (lift >= 2 && confidence >= 0.5 && count >= 3 * minCount) {
    return 'tinggi';
  }

  // Sedang: lift >= 1.2, count >= 2 x minCount
  if (lift >= 1.2 && count >= 2 * minCount) {
    return 'sedang';
  }

  return 'rendah';
}

/**
 * Generate rekomendasi cross-sell dan personalisasi
 *
 * Untuk personalisasi, aksi dari aturan produk digabung dengan aksi
 *.strategi segmen agar saran per segmen punya dua sumber: pola produk
 * dan strategi umum segmen tersebut.
 * @param {Object[]} rules - Aturan asosiasi
 * @param {Map<string, string>} produkNames - Map id_produk -> nama_produk
 * @param {number} minCount - Minimum count untuk rules
 * @param {string|null} segmen - Segmen atau null untuk baseline
 * @param {Set<string|number>} itemLaptop - Item yang mewakili produk laptop
 * @returns {Object[]}
 */
function generateCrossSellRules(rules, produkNames, minCount, segmen = null, itemLaptop = new Set()) {
  const rekomendasi = [];

  // Aturan teratas berdasarkan lift, ditambah aturan yang melibatkan laptop
  const validRules = pilihAturanBundling(rules, itemLaptop);

  for (const rule of validRules) {
    const antecedentNames = rule.antecedent.map(id => produkNames.get(String(id)) || `Produk ${id}`);
    const consequentNames = rule.consequent.map(id => produkNames.get(String(id)) || `Produk ${id}`);

    // Tentukan jenis: cross_sell (baseline) atau personalisasi (per segmen)
    const jenis = segmen ? 'personalisasi' : 'cross_sell';

    // Aksi dari aturan produk
    const aksiProduk = `Saat pelanggan membeli ${antecedentNames.join(' dan ')}, tawarkan juga ${consequentNames.join(' dan ')} untuk meningkatkan nilai transaksi.`;

    // Aksi dari strategi segmen, digabung untuk personalisasi
    const strategi = segmen ? STRATEGI_SEGMEN[segmen] : null;
    const deskripsiAksi = strategi
      ? `${aksiProduk} ${strategi.aksi}`
      : aksiProduk;

    // Dasar data
    const dasarData = `Kekuatan asosiasi ${Number(rule.lift).toFixed(2)}, keyakinan ${(Number(rule.confidence) * 100).toFixed(1)}%, ${rule.count} transaksi`;
    const dataTerbatas = rule.count < 3 * minCount;

    rekomendasi.push({
      jenis,
      judul: segmen
        ? `Penawaran segmen ${namaSegmen(segmen)}: ${antecedentNames.join(', ')} → ${consequentNames.join(', ')}`
        : `Bundling produk: ${antecedentNames.join(', ')} → ${consequentNames.join(', ')}`,
      deskripsi_aksi: deskripsiAksi,
      segmen_target: segmen || 'Semua Pelanggan',
      prioritas: tentukanPrioritas(rule, minCount),
      dasar_data: dataTerbatas ? `${dasarData} (data terbatas)` : dasarData,
    });
  }

  return rekomendasi;
}

/**
 * Generate rekomendasi targeting segmen
 * @param {Object} ringkasanSegmen - Ringkasan RFM per segmen
 * @returns {Object[]}
 */
function generateTargetingSegmen(ringkasanSegmen) {
  const rekomendasi = [];

  for (const [segmen, data] of Object.entries(ringkasanSegmen)) {
    if (data.jumlah_pelanggan === 0) continue;

    const strategi = STRATEGI_SEGMEN[segmen];
    if (!strategi) continue;

    rekomendasi.push({
      jenis: 'targeting_segmen',
      judul: strategi.judul,
      deskripsi_aksi: strategi.aksi,
      segmen_target: segmen,
      // Champions dan At Risk punya prioritas tinggi, segmen lain sedang
      prioritas: SEGMENT_PRIORITAS_TINGGI.includes(segmen) ? 'tinggi' : 'sedang',
      dasar_data: `${data.jumlah_pelanggan} pelanggan, ${data.total_transaksi} transaksi, rata-rata belanja Rp ${data.rata_monetary.toLocaleString('id-ID')}`,
    });
  }

  return rekomendasi;
}

/**
 * Susun bundle dari aturan asosiasi dengan lift tertinggi di atas 1.
 *
 * Bundle dipakai sebagai saran produk yang sering dibeli bersama pada
 * rekomendasi jadwal live. Aturan dengan lift di bawah 1 tidak dipakai.
 * @param {Object[]} rules - Aturan asosiasi
 * @param {Map<string, string>} produkNames - Map id_produk -> nama_produk
 * @returns {string|null} Uraian bundle atau null bila tidak ada aturan valid
 */
function bundleTeratas(rules, produkNames) {
  const valid = (rules || [])
    .filter(r => Number(r.lift) > 1)
    .sort((a, b) => Number(b.lift) - Number(a.lift));

  const teratas = valid[0];
  if (!teratas) return null;

  return [...teratas.antecedent, ...teratas.consequent]
    .map(id => produkNames.get(String(id)) || `Produk ${id}`)
    .join(', ');
}

/**
 * Ubah data performa live lama menjadi bentuk slot per hari dan jam.
 *
 * Bentuk lama memakai nama_platform langsung, bentuk baru memakai objek
 * platform. Semua jalur konversi ke sini agar aturannya sama.
 * @param {Object[]} performaLive
 * @returns {Object[]}
 */
function keSlotLive(performaLive) {
  return (performaLive || []).map(s => ({
    hari: s.hari,
    jam_mulai: Number(s.jam_mulai),
    jumlah_sesi: Number(s.jumlah_sesi || 0),
    rata_penjualan: Number(s.rata_penjualan || 0),
    platform: s.platform || (s.nama_platform ? { nama_platform: s.nama_platform } : null),
  }));
}

/**
 * Generate rekomendasi waktu dan platform
 * @param {Object[]} slotLive - Data performa live per hari dan jam
 * @param {Object[]} rules - Aturan asosiasi untuk saran bundling
 * @param {Map<string, string>} produkNames - Map id_produk -> nama_produk
 * @param {Object} batas - Batas angka {slotMinSesi, slotTop}
 * @returns {Object[]}
 */
function generateWaktuPlatform(slotLive, rules, produkNames, batas = {}) {
  const bundle = bundleTeratas(rules, produkNames);
  return rekomendasiSlotLive({ slot: slotLive || [], bundle }, batas);
}

/**
 * Generate rekomendasi prioritas stok
 * Hanya aturan dengan lift di atas 1 yang dipakai
 * @param {Object[]} produkRules - Aturan dengan produk
 * @param {Object[]} stokRendah - Produk dengan stok rendah
 * @returns {Object[]}
 */
function generatePrioritasStok(produkRules, stokRendah) {
  const rekomendasi = [];

  const rulesValid = (produkRules || []).filter(r => Number(r.lift) > 1);

  if (rulesValid.length === 0) {
    return [{
      jenis: 'prioritas_stok',
      judul: 'Pastikan Stok Terjaga',
      deskripsi_aksi: 'Periksa stok secara berkala dan pastikan produk populer selalu tersedia.',
      prioritas: 'rendah',
      dasar_data: 'Tidak ada data asosiasi produk yang cukup.',
    }];
  }

  // Ambil produk dari rules teratas
  const produkMap = new Map();
  for (const rule of rulesValid.slice(0, 10)) {
    for (const id of rule.antecedent) {
      produkMap.set(id, (produkMap.get(id) || 0) + 1);
    }
    for (const id of rule.consequent) {
      produkMap.set(id, (produkMap.get(id) || 0) + 1);
    }
  }

  const sortedProduk = Array.from(produkMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  for (const [idProduk, freq] of sortedProduk) {
    const stok = stokRendah.find(s => s.id_produk === parseInt(idProduk));
    if (stok && stok.stok <= stok.stok_minimum) {
      rekomendasi.push({
        jenis: 'prioritas_stok',
        judul: `Restok Prioritas: ${stok.nama_produk || `Produk ${idProduk}`}`,
        deskripsi_aksi: `Produk ini sering dibeli bersamaan dengan produk lain. Stok saat ini ${stok.stok} unit (minimum: ${stok.stok_minimum}). Segera restok untuk menjaga kelancaran penjualan.`,
        prioritas: stok.stok === 0 ? 'tinggi' : 'sedang',
        dasar_data: `Frekuensi muncul di aturan: ${freq}x, Stok: ${stok.stok}, Minimum: ${stok.stok_minimum}`,
      });
    }
  }

  return rekomendasi;
}

/**
 * Generate semua rekomendasi
 *
 * Selain rekomendasi dari aturan asosiasi, tersedia rekomendasi berbasis
 * aturan bisnis: repeat purchase laptop, laptop terlaris, stok aksesoris,
 * tren kategori, dan slot jadwal live. Semua batas angka berasal dari
 * opsi `batas` sehingga bisa dikonfigurasi tanpa mengubah kode.
 * @param {Object} analisisResult - Hasil analisis lengkap
 * @param {Object} options - Opsi tambahan
 * @returns {Object[]}
 */
export function generateRekomendasi(analisisResult, options = {}) {
  const {
    rules = [],
    produkNames = new Map(),
    ringkasanSegmen = {},
    performaLive = [],
    slotLive = [],
    stokRendah = [],
    laptopRepeat = {},
    laptopTerlaris = {},
    stokAksesoris = {},
    trenKategori = {},
    itemLaptop = new Set(),
    minCount = 2,
    batas = {},
  } = options;

  const rekomendasi = [];

  // 1. Cross-sell (baseline)
  const crossSell = generateCrossSellRules(rules, produkNames, minCount, null, itemLaptop);
  rekomendasi.push(...crossSell);

  // 2. Personalisasi per segmen
  const segmenRules = analisisResult.segmenRules || {};
  for (const [segmen, segRules] of Object.entries(segmenRules)) {
    const personalisasi = generateCrossSellRules(segRules, produkNames, minCount, segmen, itemLaptop);
    rekomendasi.push(...personalisasi);
  }

  // 3. Targeting segmen
  const targeting = generateTargetingSegmen(ringkasanSegmen);
  rekomendasi.push(...targeting);

  // 4. Jadwal live: slot terbaik per hari dan jam
  const slot = slotLive.length ? keSlotLive(slotLive) : keSlotLive(performaLive);
  const waktuPlatform = generateWaktuPlatform(slot, rules, produkNames, {
    minSesi: batas.slotMinSesi,
    top: batas.slotTop,
  });
  rekomendasi.push(...waktuPlatform);

  // 5. Prioritas stok
  const prioritasStok = generatePrioritasStok(rules, stokRendah);
  rekomendasi.push(...prioritasStok);

  // 6. Repeat purchase laptop
  const repeatLaptop = rekomendasiRepeatLaptop(laptopRepeat, {
    minPersen: batas.laptopRepeatMin,
  });
  rekomendasi.push(...repeatLaptop);

  // 7. Laptop terlaris per merek, kategori, dan produk
  const laptopTerlarisRek = rekomendasiLaptopTerlaris(laptopTerlaris, {
    top: batas.laptopRankTop,
  });
  rekomendasi.push(...laptopTerlarisRek);

  // 8. Stok aksesoris yang menumpuk
  const stokAksesorisRek = rekomendasiStokAksesoris(stokAksesoris, {
    maksHari: batas.stokHariMaks,
  });
  rekomendasi.push(...stokAksesorisRek);

  // 9. Tren omzet per kategori
  const trenKategoriRek = rekomendasiTrenKategori(trenKategori, {
    minTurun: batas.trenTurunMin,
  });
  rekomendasi.push(...trenKategoriRek);

  // Urutkan berdasarkan prioritas
  const prioritasOrder = PRIORITAS.reduce((acc, p, i) => {
    acc[p] = i;
    return acc;
  }, {});
  rekomendasi.sort((a, b) => prioritasOrder[a.prioritas] - prioritasOrder[b.prioritas]);

  return rekomendasi;
}

export default {
  generateRekomendasi,
};
