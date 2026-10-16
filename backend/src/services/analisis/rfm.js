// RFM Analysis - Fungsi murni untuk analisis RFM
// Tanpa akses database

/**
 * Format tanggal YYYY-MM-DD ke Date
 * @param {string} tanggalStr
 * @returns {Date}
 */
function parseDate(tanggalStr) {
  if (tanggalStr instanceof Date) return tanggalStr;
  const [year, month, day] = tanggalStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Hitung selisih hari antara dua tanggal
 * @param {Date|string} tanggal1
 * @param {Date|string} tanggal2
 * @returns {number}
 */
function daysDiff(tanggal1, tanggal2) {
  const d1 = typeof tanggal1 === 'string' ? parseDate(tanggal1) : tanggal1;
  const d2 = typeof tanggal2 === 'string' ? parseDate(tanggal2) : tanggal2;
  const diffTime = d2.getTime() - d1.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Konversi nilai ke skor 1-5 berbasis persentil
 * Memperhatikan nilai kembar dengan rata-rata persentil
 * @param {number} nilai - Nilai yang akan di-skor
 * @param {number[]} semuaNilai - Semua nilai untuk menghitung persentil
 * @param {boolean} inverted - Jika true, nilai lebih kecil = skor lebih tinggi
 * @returns {number} Skor 1-5
 */
export function konversiSkorPersentil(nilai, semuaNilai, inverted = false) {
  const n = semuaNilai.length;
  if (n === 0) return 1;

  // Urutkan nilai
  const sorted = [...semuaNilai].sort((a, b) => a - b);

  // Hitung persentil dengan rata-rata untuk nilai kembar
  // p = (jumlah nilai lebih kecil + (jumlah nilai sama - 1) / 2) / n
  let smallerCount = 0;
  let equalCount = 0;

  for (const v of sorted) {
    if (v < nilai) {
      smallerCount++;
    } else if (v === nilai) {
      equalCount++;
    }
  }

  // Persentil rata-rata untuk nilai kembar: posisi tengah dalam kelompok kembar
  // Jika 3 nilai kembar di posisi 0,1,2, rata-ratanya = (0+1+2)/3 = 1
  // Untuk nilai pertama: p = (0 + 1) / 5 = 0.2
  // Untuk nilai terakhir: p = (0 + 3) / 5 = 0.6
  // Tapi karena semua sama, seharusnya semua dapat skor yang sama
  // Formula yang benar: gunakan posisi rata-rata dalam kelompok kembar
  const avgPosition = (equalCount - 1) / 2;
  const p = (smallerCount + avgPosition) / n;

  // Konversi ke skor 1-5
  // p = 0 -> skor = 1, p = 1 -> skor = 5
  let skor = Math.floor(p * 5) + 1;
  skor = Math.min(5, Math.max(1, skor));

  // Untuk inverted (Recency), skor lebih tinggi jika nilai lebih kecil
  if (inverted) {
    skor = 6 - skor;
  }

  return skor;
}

/**
 * Tentukan segmen pelanggan berdasarkan skor RFM
 * @param {number} skorR - Skor Recency (1-5)
 * @param {number} skorF - Skor Frequency (1-5)
 * @param {number} skorM - Skor Monetary (1-5)
 * @param {number} frequency - Jumlah transaksi aktual
 * @returns {string} Nama segmen
 */
export function tentukanSegmen(skorR, skorF, skorM, frequency) {
  const fm = Math.round((skorF + skorM) / 2);

  // New Customers: R >= 4 dan frekuensi tepat 1 (prioritas tinggi)
  if (skorR >= 4 && frequency === 1) {
    return 'New Customers';
  }

  // Champions: R >= 4 dan fm >= 4 (prioritas tertinggi)
  if (skorR >= 4 && fm >= 4) {
    return 'Champions';
  }

  // Loyal Customers: R >= 3 dan fm >= 4
  if (skorR >= 3 && fm >= 4) {
    return 'Loyal Customers';
  }

  // Potential Loyalist: R >= 4
  if (skorR >= 4) {
    return 'Potential Loyalist';
  }

  // Need Attention: R = 3
  if (skorR === 3) {
    return 'Need Attention';
  }

  // At Risk: R <= 2 dan fm >= 3
  if (skorR <= 2 && fm >= 3) {
    return 'At Risk';
  }

  // Lost Customers: sisanya
  return 'Lost Customers';
}

/**
 * Hitung RFM untuk semua pelanggan
 * @param {Object[]} transaksi - Array transaksi {id_pelanggan, id_pesanan, tanggal, total_harga}
 * @param {string|Date} tanggalAcuan - Tanggal referensi (default: hari ini)
 * @returns {Object} {pelanggan: Map, ringkasan: Object}
 */
export function hitungRFM(transaksi, tanggalAcuan = new Date()) {
  // Group transaksi per pelanggan
  const pelangganMap = new Map();

  for (const t of transaksi) {
    if (!pelangganMap.has(t.id_pelanggan)) {
      pelangganMap.set(t.id_pelanggan, []);
    }
    pelangganMap.get(t.id_pelanggan).push(t);
  }

  // Hitung R, F, M untuk setiap pelanggan
  const rfmData = [];
  const recencyValues = [];
  const frequencyValues = [];
  const monetaryValues = [];

  for (const [idPelanggan, trxList] of pelangganMap) {
    // Recency: hari dari transaksi terakhir ke tanggalAcuan
    const sortedTrx = [...trxList].sort((a, b) =>
      new Date(b.tanggal) - new Date(a.tanggal)
    );
    const lastTrxDate = sortedTrx[0].tanggal;
    const recency = daysDiff(lastTrxDate, tanggalAcuan);

    // Frequency: jumlah transaksi
    const frequency = trxList.length;

    // Monetary: total nilai
    const monetary = trxList.reduce((sum, t) => sum + t.total_harga, 0);

    rfmData.push({
      id_pelanggan: idPelanggan,
      recency,
      frequency,
      monetary,
      transaksi: trxList,
    });

    recencyValues.push(recency);
    frequencyValues.push(frequency);
    monetaryValues.push(monetary);
  }

  // Konversi ke skor
  for (const data of rfmData) {
    data.skor_r = konversiSkorPersentil(data.recency, recencyValues, true);
    data.skor_f = konversiSkorPersentil(data.frequency, frequencyValues);
    data.skor_m = konversiSkorPersentil(data.monetary, monetaryValues);
    data.segmen = tentukanSegmen(data.skor_r, data.skor_f, data.skor_m, data.frequency);
  }

  return {
    pelanggan: rfmData,
    stats: {
      total_pelanggan: rfmData.length,
      total_transaksi: transaksi.length,
      recencyValues,
      frequencyValues,
      monetaryValues,
    },
  };
}

/**
 * Buat ringkasan segmen
 * @param {Object[]} pelangganData - Hasil hitungRFM().pelanggan
 * @returns {Object}
 */
export function ringkasSegmen(pelangganData) {
  const segmenMap = new Map();

  for (const p of pelangganData) {
    if (!segmenMap.has(p.segmen)) {
      segmenMap.set(p.segmen, {
        pelanggan: [],
        total_transaksi: 0,
      });
    }
    const seg = segmenMap.get(p.segmen);
    seg.pelanggan.push(p);
    seg.total_transaksi += p.frequency;
  }

  const ringkasan = {};
  const PRIORITAS_SEGMEN = [
    'Champions',
    'Loyal Customers',
    'Potential Loyalist',
    'New Customers',
    'Need Attention',
    'At Risk',
    'Lost Customers',
  ];

  for (const namaSegmen of PRIORITAS_SEGMEN) {
    if (segmenMap.has(namaSegmen)) {
      const seg = segmenMap.get(namaSegmen);
      const n = seg.pelanggan.length;
      ringkasan[namaSegmen] = {
        jumlah_pelanggan: n,
        persentase: n > 0 ? Math.round(n / pelangganData.length * 100 * 100) / 100 : 0,
        rata_recency: n > 0 ? Math.round(seg.pelanggan.reduce((s, p) => s + p.recency, 0) / n) : 0,
        rata_frequency: n > 0 ? Math.round(seg.pelanggan.reduce((s, p) => s + p.frequency, 0) / n * 100) / 100 : 0,
        rata_monetary: n > 0 ? Math.round(seg.pelanggan.reduce((s, p) => s + p.monetary, 0) / n) : 0,
        total_transaksi: seg.total_transaksi,
      };
    } else {
      ringkasan[namaSegmen] = {
        jumlah_pelanggan: 0,
        persentase: 0,
        rata_recency: 0,
        rata_frequency: 0,
        rata_monetary: 0,
        total_transaksi: 0,
      };
    }
  }

  return ringkasan;
}

export default {
  konversiSkorPersentil,
  tentukanSegmen,
  hitungRFM,
  ringkasSegmen,
};
