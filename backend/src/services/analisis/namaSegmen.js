// Nama segmen RFM dalam Bahasa Indonesia.
//
// Nama segmen pada tabel `segmentasi_rfm` memakai istilah baku RFM
// (Champions, At Risk, dan sejenisnya) karena dipakai sebagai kunci data.
// Untuk tampilan, segmen ditampilkan memakai nama Bahasa Indonesia supaya
// teks rekomendasi tidak bercampur istilah Inggris.
//
// Modul ini murni tanpa akses database.

// Peta nama segmen RFM ke nama tampilan Bahasa Indonesia
export const NAMA_SEGMEN = {
  'Champions': 'Pelanggan Unggulan',
  'Loyal Customers': 'Pelanggan Setia',
  'New Customers': 'Pelanggan Baru',
  'Potential Loyalist': 'Calon Pelanggan Setia',
  'Need Attention': 'Perlu Perhatian',
  'At Risk': 'Pelanggan Berisiko',
  'Lost Customers': 'Pelanggan Hilang',
};

/**
 * Nama tampilan Bahasa Indonesia dari sebuah segmen.
 * Segmen yang tidak dikenali dipakaikan apa adanya.
 * @param {string} segmen - Nama segmen RFM
 * @returns {string}
 */
export function namaSegmen(segmen) {
  const kunci = String(segmen ?? '').trim();
  return NAMA_SEGMEN[kunci] || kunci || 'Tanpa Segmen';
}

export default {
  NAMA_SEGMEN,
  namaSegmen,
};
