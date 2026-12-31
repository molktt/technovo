// RFM Analysis - Fungsi murni untuk analisis RFM
// Tanpa akses database

// Daftar segmen RFM sesuai urutan prioritas
export const DAFTAR_SEGMEN = [
  'Champions',
  'Loyal Customers',
  'Potential Loyalist',
  'New Customers',
  'Need Attention',
  'At Risk',
  'Lost Customers',
];

/**
 * Format tanggal ke string YYYY-MM-DD berdasarkan waktu lokal
 * @param {Date} date
 * @returns {string}
 */
export function formatTanggal(date) {
  const d = date instanceof Date ? date : new Date(date);
  const tahun = d.getFullYear();
  const bulan = String(d.getMonth() + 1).padStart(2, '0');
  const hari = String(d.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/**
 * Ubah tanggal menjadi tengah malam waktu lokal
 * String YYYY-MM-DD, Date, dan timestamp SQL dinormalkan ke waktu lokal
 * @param {string|Date} tanggal
 * @returns {Date}
 */
export function parseTanggal(tanggal) {
  if (tanggal instanceof Date) {
    return new Date(tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate());
  }
  const potong = String(tanggal).slice(0, 10);
  const [year, month, day] = potong.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Hitung selisih hari antara dua tanggal
 * @param {Date|string} tanggal1
 * @param {Date|string} tanggal2
 * @returns {number}
 */
function daysDiff(tanggal1, tanggal2) {
  const d1 = parseTanggal(tanggal1);
  const d2 = parseTanggal(tanggal2);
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
 * Status pesanan yang tidak boleh dihitung dalam analisis RFM
 * (pesanan batal dan retur)
 */
export const STATUS_DIBUANG = ['dibatalkan', 'batal', 'retur', 'dikembalikan'];

/**
 * Hitung RFM untuk semua pelanggan
 *
 * Masukan idealnya satu baris per pesanan. Bila ada baris ganda untuk satu
 * pesanan, baris pertama dipakai agar frequency dan monetary tidak terhitung
 * ganda. Pesanan batal/retur tidak dihitung. total_harga dinormalkan menjadi
 * angka; nilai yang bukan angka dianggap 0.
 * @param {Object[]} transaksi - Array transaksi {id_pelanggan, id_pesanan, tanggal, total_harga, status?}
 * @param {string|Date} tanggalAcuan - Tanggal referensi (default: hari ini)
 * @returns {Object} {pelanggan: Array, stats: Object}
 */
export function hitungRFM(transaksi, tanggalAcuan = new Date()) {
  // Satu baris per pesanan: pesanan batal/retur dilewati, baris ganda diabaikan
  const pesananUnik = new Map();
  for (const t of transaksi || []) {
    if (!t) continue;

    // Pesanan batal atau retur tidak ikut dihitung
    const status = String(t.status || '').toLowerCase();
    if (status && STATUS_DIBUANG.includes(status)) continue;

    const kunci = t.id_pesanan !== undefined && t.id_pesanan !== null
      ? t.id_pesanan
      : `${t.id_pelanggan}-${t.tanggal}-${pesananUnik.size}`;

    if (pesananUnik.has(kunci)) continue;
    pesananUnik.set(kunci, t);
  }

  // Group transaksi per pelanggan
  const pelangganMap = new Map();

  for (const t of pesananUnik.values()) {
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
      parseTanggal(b.tanggal).getTime() - parseTanggal(a.tanggal).getTime()
    );
    const lastTrxDate = sortedTrx[0].tanggal;
    const recency = daysDiff(lastTrxDate, tanggalAcuan);

    // Frequency: jumlah transaksi
    const frequency = trxList.length;

    // Monetary: total nilai, dinormalkan ke angka
    const monetary = trxList.reduce((sum, t) => {
      const nilai = Number(t.total_harga);
      return sum + (Number.isFinite(nilai) ? nilai : 0);
    }, 0);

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
      total_transaksi: pesananUnik.size,
      recencyValues,
      frequencyValues,
      monetaryValues,
    },
  };
}

/**
 * Susun ringkasan per segmen dari baris agregat
 * Menghasilkan semua segmen (termasuk yang kosong) dengan persentase yang seragam
 * @param {Array} baris - [{segmen, jumlah_pelanggan, rata_recency, rata_frequency, rata_monetary, total_transaksi}]
 * @returns {Object}
 */
export function ringkasSegmenDariBaris(baris = []) {
  const totalPelanggan = baris.reduce((sum, b) => sum + Number(b.jumlah_pelanggan || 0), 0);

  const ringkasan = {};
  for (const namaSegmen of DAFTAR_SEGMEN) {
    const barisSegmen = baris.find(b => b.segmen === namaSegmen);
    const n = barisSegmen ? Number(barisSegmen.jumlah_pelanggan || 0) : 0;

    ringkasan[namaSegmen] = {
      jumlah_pelanggan: n,
      persentase: totalPelanggan > 0 ? Math.round(n / totalPelanggan * 100 * 100) / 100 : 0,
      rata_recency: barisSegmen ? Math.round(Number(barisSegmen.rata_recency) || 0) : 0,
      rata_frequency: barisSegmen ? Math.round((Number(barisSegmen.rata_frequency) || 0) * 100) / 100 : 0,
      rata_monetary: barisSegmen ? Math.round(Number(barisSegmen.rata_monetary) || 0) : 0,
      total_transaksi: barisSegmen ? Number(barisSegmen.total_transaksi || 0) : 0,
      // Total belanja segmen; bila agregat tidak tersedia dihitung dari rata-rata
      total_monetary: barisSegmen
        ? Math.round(
            barisSegmen.total_monetary != null
              ? Number(barisSegmen.total_monetary) || 0
              : (Number(barisSegmen.rata_monetary) || 0) * n
          )
        : 0,
    };
  }

  return ringkasan;
}

/**
 * Buat ringkasan segmen
 * @param {Object[]} pelangganData - Hasil hitungRFM().pelanggan
 * @returns {Object}
 */
export function ringkasSegmen(pelangganData = []) {
  const perSegmen = new Map();

  for (const p of pelangganData) {
    if (!perSegmen.has(p.segmen)) {
      perSegmen.set(p.segmen, []);
    }
    perSegmen.get(p.segmen).push(p);
  }

  const baris = [];
  for (const [namaSegmen, daftar] of perSegmen) {
    const n = daftar.length;
    baris.push({
      segmen: namaSegmen,
      jumlah_pelanggan: n,
      rata_recency: daftar.reduce((s, p) => s + p.recency, 0) / n,
      rata_frequency: daftar.reduce((s, p) => s + p.frequency, 0) / n,
      rata_monetary: daftar.reduce((s, p) => s + p.monetary, 0) / n,
      total_transaksi: daftar.reduce((s, p) => s + p.frequency, 0),
      total_monetary: daftar.reduce((s, p) => s + p.monetary, 0),
    });
  }

  return ringkasSegmenDariBaris(baris);
}

export default {
  DAFTAR_SEGMEN,
  STATUS_DIBUANG,
  formatTanggal,
  parseTanggal,
  konversiSkorPersentil,
  tentukanSegmen,
  hitungRFM,
  ringkasSegmen,
  ringkasSegmenDariBaris,
};
