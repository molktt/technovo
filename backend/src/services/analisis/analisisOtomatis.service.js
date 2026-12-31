// Analisis otomatis setelah impor data.
//
// Halaman Pusat Rekomendasi tidak lagi memakai pemilih run: halaman itu
// menampilkan hasil analisis terbaru. Supaya hasil itu selalu sesuai dengan
// data terbaru, analisis dijalankan otomatis di backend setiap kali impor
// data berhasil.
//
// Parameter analisis otomatis ditetapkan: level jenis, support 2%, dan
// confidence 30%. Periode analisis mencakup seluruh data yang sudah
// diimpor, sehingga angka pada halaman selalu sama dengan isi database.
import { query } from '../../config/db.js';
import { jalankanAnalisis } from './analisis.service.js';

/**
 * Parameter analisis otomatis
 */
export const PARAMETER_ANALISIS_OTOMATIS = {
  level: 'jenis',
  min_support: 0.02,
  min_confidence: 0.3,
};

/**
 * Rentang tanggal seluruh data yang sudah diimpor.
 *
 * Dipakai dari pesanan marketplace dan jadwal live, karena keduanya memengaruhi
 * rekomendasi (bundling, tren penjualan, dan slot live).
 * @returns {Promise<{mulai: string|null, selesai: string|null}>}
 */
export async function periodeDataTerimpor() {
  const [pesanan] = await query(`
    SELECT MIN(tanggal_pesanan) AS mulai, MAX(tanggal_pesanan) AS selesai
    FROM pesanan WHERE status != 'dibatalkan'
  `);
  const [live] = await query(`
    SELECT MIN(tanggal) AS mulai, MAX(tanggal) AS selesai
    FROM jadwal_live
  `);

  const mulai = [pesanan?.mulai, live?.mulai]
    .filter(Boolean)
    .map(d => String(d).slice(0, 10))
    .sort()[0] || null;
  const selesai = [pesanan?.selesai, live?.selesai]
    .filter(Boolean)
    .map(d => String(d).slice(0, 10))
    .sort()
    .pop() || null;

  return { mulai, selesai };
}

/**
 * Jalankan analisis otomatis setelah impor data berhasil.
 *
 * Kegagalan analisis tidak menggagalkan impor. Pesan errornya dikembalikan
 * supaya pemanggil bisa menampilkannya sebagai catatan.
 * @param {Object} options - {idUser}
 * @returns {Promise<Object>} {berhasil, id_run, periode, pesan}
 */
export async function jalankanAnalisisOtomatis({ idUser } = {}) {
  try {
    const periode = await periodeDataTerimpor();
    if (!periode.mulai || !periode.selesai) {
      return { berhasil: false, pesan: 'Belum ada data untuk dianalisis' };
    }

    const hasil = await jalankanAnalisis({
      periode_mulai: periode.mulai,
      periode_akhir: periode.selesai,
      min_support: PARAMETER_ANALISIS_OTOMATIS.min_support,
      min_confidence: PARAMETER_ANALISIS_OTOMATIS.min_confidence,
      level: PARAMETER_ANALISIS_OTOMATIS.level,
      paksa_hitung_rfm: true,
      id_user: idUser,
    });

    return {
      berhasil: true,
      id_run: hasil.id_run,
      periode,
      pesan: null,
    };
  } catch (error) {
    // Analisis gagal tidak boleh menggagalkan impor yang sudah berhasil.
    console.error('Analisis otomatis gagal:', error.message);
    return { berhasil: false, pesan: error.message };
  }
}

export default {
  PARAMETER_ANALISIS_OTOMATIS,
  periodeDataTerimpor,
  jalankanAnalisisOtomatis,
};
