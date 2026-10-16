// Preprocessing transaksi untuk analisis
// Fungsi murni tanpa akses database

/**
 * Hapus transaksi invalid dan outlier
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, id_pelanggan, tanggal, total_harga, items[]}
 * @param {Object} options - Opsi
 * @returns {{data: Object[], dihapus: Object, batasOutlier: {bawah: number|null, atas: number|null}}}
 */
export function bersihkanTransaksi(transaksi, options = {}) {
  const { filterOutlier = true, k = 3 } = options;

  const dihapus = {
    tanpa_item: 0,
    nilai_nol: 0,
    outlier: 0,
  };

  const batasOutlier = { bawah: null, atas: null };

  // Tahap 1: Buang transaksi invalid
  let data = transaksi.filter(t => {
    // Tanpa item
    if (!t.items || t.items.length === 0) {
      dihapus.tanpa_item++;
      return false;
    }

    // Nilai <= 0
    if (t.total_harga <= 0) {
      dihapus.nilai_nol++;
      return false;
    }

    return true;
  });

  // Tahap 2: Hilangkan item ganda dalam transaksi
  data = data.map(t => ({
    ...t,
    items: [...new Set(t.items)],
  }));

  // Tahap 3: Buang outlier dengan IQR
  if (filterOutlier && data.length >= 8) {
    const nilai = data.map(t => t.total_harga).sort((a, b) => a - b);
    const n = nilai.length;

    // Q1 dan Q3 dengan interpolasi linear
    const q1Pos = 0.25 * (n - 1);
    const q3Pos = 0.75 * (n - 1);

    const q1 = interpolate(nilai, q1Pos);
    const q3 = interpolate(nilai, q3Pos);
    const iqr = q3 - q1;

    if (iqr > 0) {
      batasOutlier.atas = q3 + k * iqr;

      const sebelumFilter = data.length;
      data = data.filter(t => t.total_harga <= batasOutlier.atas);
      dihapus.outlier = sebelumFilter - data.length;
    }
  }

  return {
    data,
    dihapus,
    batasOutlier,
  };
}

/**
 * Interpolasi linear untuk mencari nilai pada posisi pecahan
 * @param {number[]} arr - Array terurut
 * @param {number} pos - Posisi (bisa pecahan)
 * @returns {number}
 */
function interpolate(arr, pos) {
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);

  if (lower === upper) {
    return arr[lower];
  }

  const fraction = pos - lower;
  return arr[lower] + fraction * (arr[upper] - arr[lower]);
}

/**
 * Group transaksi berdasarkan pelanggan
 * @param {Object[]} transaksi - Array transaksi
 * @returns {Map<number, Object[]>}
 */
export function groupByPelanggan(transaksi) {
  const map = new Map();

  for (const t of transaksi) {
    if (!map.has(t.id_pelanggan)) {
      map.set(t.id_pelanggan, []);
    }
    map.get(t.id_pelanggan).push(t);
  }

  return map;
}

/**
 * Group transaksi berdasarkan tanggal (YYYY-MM)
 * @param {Object[]} transaksi - Array transaksi
 * @returns {Map<string, Object[]>}
 */
export function groupByBulan(transaksi) {
  const map = new Map();

  for (const t of transaksi) {
    const bulan = t.tanggal.slice(0, 7); // YYYY-MM
    if (!map.has(bulan)) {
      map.set(bulan, []);
    }
    map.get(bulan).push(t);
  }

  return map;
}

export default {
  bersihkanTransaksi,
  groupByPelanggan,
  groupByBulan,
};
