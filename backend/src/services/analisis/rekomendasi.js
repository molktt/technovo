// Rekomendasi - Fungsi murni untuk generate rekomendasi
// Bahasa Indonesia, bahasa bisnis

/**
 * Prioritas rekomendasi
 */
const PRIORITAS = ['tinggi', 'sedang', 'rendah'];

/**
 * Strategi per segmen
 */
const STRATEGI_SEGMEN = {
  'Champions': {
    judul: 'Program Loyalitas untuk Champions',
    deskripsi: 'Pelanggan berharga tinggi yang aktif membeli. Dorong dengan program loyalitas eksklusif, akses awal ke produk premium, dan reward tier tinggi.',
    aksi: 'Buat program membership platinum dengan benefit eksklusif. Berikan early access untuk produk baru dan diskon khusus untuk pelanggan setia.',
  },
  'Loyal Customers': {
    judul: 'Bundling dan Upselling untuk Loyal Customer',
    deskripsi: 'Pelanggan yang sering membeli dengan nilai baik. Tingkatkan dengan bundling produk dan dorong upselling ke produk premium.',
    aksi: 'Buat paket bundling produk yang sering dibeli bersamaan. Tawarkan upgrade ke produk lebih tinggi dengan harga khusus.',
  },
  'New Customers': {
    judul: 'Program Starter untuk Pelanggan Baru',
    deskripsi: 'Pelanggan baru yang baru pertama kali membeli. Dorong transaksi kedua dengan starter bundle dan pengalaman yang baik.',
    aksi: 'Kirimkan welcome offer untuk transaksi kedua dengan diskon. Berikan panduan produk dan tips penggunaan untuk membangun hubungan.',
  },
  'Potential Loyalist': {
    judul: 'Dorong Menjadi Pelanggan Loyal',
    deskripsi: 'Pelanggan dengan potensi menjadi loyal. Berikan insentif untuk meningkatkan frekuensi dan nilai pembelian.',
    aksi: 'Tawarkan loyalty points yang lebih tinggi untuk pembelian berikutnya. Kirimkan personalized recommendations berdasarkan pembelian pertama.',
  },
  'Need Attention': {
    judul: 'Retensi Sebelum Tidak Aktif',
    deskripsi: 'Pelanggan yang mulai tidak aktif. Berikan insentif khusus untuk menarik kembali.',
    aksi: 'Kirimkan special offer dengan time-limited discount. Berikan rekomendasi produk berdasarkan riwayat pembelian sebelumnya.',
  },
  'At Risk': {
    judul: 'Promo Retensi Segera untuk Pelanggan Berisiko',
    deskripsi: 'Pelanggan yang mulai kehilangan minat. Perlu intervensi segera dengan promo menarik.',
    aksi: 'Kirimkan win-back campaign dengan offer signifikan. Personalisasi pesan dengan produk yang mungkin mereka sukai.',
  },
  'Lost Customers': {
    judul: 'Win-Back Berbiaya Rendah',
    deskripsi: 'Pelanggan yang sudah lama tidak aktif. Approach dengan biaya rendah untuk mengukur respons.',
    aksi: 'Kirimkan simple reminder atau survey. Jika responsif, baru berikan offer yang lebih besar.',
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
 * @param {Object[]} rules - Aturan asosiasi
 * @param {Map<string, string>} produkNames - Map id_produk -> nama_produk
 * @param {number} minCount - Minimum count untuk rules
 * @param {string|null} segmen - Segmen atau null untuk baseline
 * @returns {Object[]}
 */
function generateCrossSellRules(rules, produkNames, minCount, segmen = null) {
  const rekomendasi = [];
  const seenBundles = new Set();

  // Filter hanya rules dengan lift > 1
  const validRules = rules.filter(r => r.lift > 1);

  // Ambil maksimal 5 per segmen
  let count = 0;
  for (const rule of validRules) {
    if (count >= 5) break;

    // Cek apakah bundling sudah ada (A->B atau B->A)
    const bundleKey = [
      [...rule.antecedent].sort().join(','),
      [...rule.consequent].sort().join(','),
    ].sort().join('|');

    if (seenBundles.has(bundleKey)) continue;
    seenBundles.add(bundleKey);

    const antecedentNames = rule.antecedent.map(id => produkNames.get(String(id)) || `Produk ${id}`);
    const consequentNames = rule.consequent.map(id => produkNames.get(String(id)) || `Produk ${id}`);

    // Tentukan jenis: cross_sell (baseline) atau personalisasi (per segmen)
    const jenis = segmen ? 'personalisasi' : 'cross_sell';

    // Dasar data
    const dasarData = `Lift ${rule.lift.toFixed(2)}, confidence ${(rule.confidence * 100).toFixed(1)}%, ${rule.count} transaksi`;
    const dataTerbatas = rule.count < 3 * minCount;

    rekomendasi.push({
      jenis,
      judul: `Rekomendasi ${jenis === 'cross_sell' ? 'Cross-Sell' : 'Personalisasi'}: ${antecedentNames.join(', ')} → ${consequentNames.join(', ')}`,
      deskripsi_aksi: `Saat pelanggan membeli ${antecedentNames.join(' dan ')}, tawarkan juga ${consequentNames.join(' dan ')} untuk meningkatkan nilai transaksi.`,
      segmen_target: segmen || 'Semua Pelanggan',
      prioritas: tentukanPrioritas(rule, minCount),
      dasar_data: dataTerbatas ? `${dasarData} (data terbatas)` : dasarData,
    });

    count++;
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

  for (const [namaSegmen, data] of Object.entries(ringkasanSegmen)) {
    if (data.jumlah_pelanggan === 0) continue;

    const strategi = STRATEGI_SEGMEN[namaSegmen];
    if (!strategi) continue;

    rekomendasi.push({
      jenis: 'targeting_segmen',
      judul: strategi.judul,
      deskripsi_aksi: strategi.aksi,
      segmen_target: namaSegmen,
      prioritas: PRIORITAS.includes(namaSegmen) ? 'tinggi' : 'sedang',
      dasar_data: `${data.jumlah_pelanggan} pelanggan, ${data.total_transaksi} transaksi, rata-rata belanja Rp ${data.rata_monetary.toLocaleString('id-ID')}`,
    });
  }

  return rekomendasi;
}

/**
 * Generate rekomendasi waktu dan platform
 * @param {Object[]} performaLive - Data performa live dari database
 * @param {Object[]} topBundle - Rule top untuk digabung
 * @returns {Object[]}
 */
function generateWaktuPlatform(performaLive, topBundle = null) {
  if (!performaLive || performaLive.length === 0) {
    return [{
      jenis: 'waktu_platform',
      judul: 'Optimalisasi Jadwal Live',
      deskripsi_aksi: 'Analisis performa live untuk menentukan jadwal terbaik. Gunakan data historis untuk memilih waktu dan platform.',
      prioritas: 'sedang',
      dasar_data: 'Belum ada data live yang cukup untuk analisis.',
    }];
  }

  // Ambil slot terbaik (minimal 2 sesi)
  const slotTerbaik = performaLive.filter(s => s.jumlah_sesi >= 2)
    .sort((a, b) => b.rata_penjualan - a.rata_penjualan)
    .slice(0, 3);

  if (slotTerbaik.length === 0) {
    return [{
      jenis: 'waktu_platform',
      judul: 'Tambah更多 Data Live',
      deskripsi_aksi: 'Diperlukan minimal 2 sesi live per slot untuk analisis yang akurat.',
      prioritas: 'rendah',
      dasar_data: 'Data live kurang dari 2 sesi per kombinasi.',
    }];
  }

  const rekomendasi = slotTerbaik.map((slot, idx) => {
    let judul = `Slot ${idx + 1}: ${slot.hari} ${slot.jam_mulai} di ${slot.nama_platform}`;
    let aksi = `Jadwalkan live shopping pada ${slot.hari} sekitar jam ${slot.jam_mulai} di platform ${slot.nama_platform}. `;
    aksi += `Rata-rata penjualan Rp ${slot.rata_penjualan.toLocaleString('id-ID')} per sesi dengan ${slot.jumlah_sesi} sesi tercatat.`;

    if (topBundle && topBundle.length > 0) {
      const bundle = topBundle[0];
      const produkNames = bundle.antecedent.concat(bundle.consequent)
        .map(id => `Produk ${id}`)
        .join(', ');
      judul += ' + Bundle';
      aksi += ` Kombinasikan dengan produk yang sering dibeli bersamaan: ${produkNames}.`;
    }

    return {
      jenis: 'waktu_platform',
      judul,
      deskripsi_aksi: aksi,
      prioritas: idx === 0 ? 'tinggi' : 'sedang',
      dasar_data: `${slot.jumlah_sesi} sesi, rata-rata Rp ${slot.rata_penjualan.toLocaleString('id-ID')}`,
    };
  });

  return rekomendasi;
}

/**
 * Generate rekomendasi prioritas stok
 * @param {Object[]} produkRules - Aturan dengan produk
 * @param {Object[]} stokRendah - Produk dengan stok rendah
 * @returns {Object[]}
 */
function generatePrioritasStok(produkRules, stokRendah) {
  const rekomendasi = [];

  if (!produkRules || produkRules.length === 0) {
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
  for (const rule of produkRules.slice(0, 10)) {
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
    stokRendah = [],
    minCount = 2,
  } = options;

  const rekomendasi = [];

  // 1. Cross-sell (baseline)
  const crossSell = generateCrossSellRules(rules, produkNames, minCount, null);
  rekomendasi.push(...crossSell);

  // 2. Personalisasi per segmen
  const segmenRules = analisisResult.segmenRules || {};
  for (const [segmen, segRules] of Object.entries(segmenRules)) {
    const personalisasi = generateCrossSellRules(segRules, produkNames, minCount, segmen);
    rekomendasi.push(...personalisasi);
  }

  // 3. Targeting segmen
  const targeting = generateTargetingSegmen(ringkasanSegmen);
  rekomendasi.push(...targeting);

  // 4. Waktu dan platform
  const waktuPlatform = generateWaktuPlatform(performaLive, rules.slice(0, 1));
  rekomendasi.push(...waktuPlatform);

  // 5. Prioritas stok
  const prioritasStok = generatePrioritasStok(rules, stokRendah);
  rekomendasi.push(...prioritasStok);

  // Urutkan berdasarkan prioritas
  const prioritasOrder = { tinggi: 0, sedang: 1, rendah: 2 };
  rekomendasi.sort((a, b) => prioritasOrder[a.prioritas] - prioritasOrder[b.prioritas]);

  return rekomendasi;
}

export default {
  generateRekomendasi,
};
