// Penyimpanan penanda "sudah dijalankan" untuk rekomendasi.
//
// Status disimpan pada tabel `status_rekomendasi`, bukan pada tabel
// `rekomendasi`. Alasannya: tabel `rekomendasi` dibuat ulang setiap analisis
// (baris baru, id_run baru), sehingga status di sana akan hilang ketika
// analisis dijalankan ulang.
//
// Kunci pada tabel ini berasal dari identitas rekomendasi (jenis + objek
// yang ditunjuk), bukan dari id_rekomendasi, sehingga status tetap menempel
// pada rekomendasi yang sama setelah analisis berikutnya selesai.
import { query } from '../../config/db.js';

/**
 * Ambil status penandaan untuk sekumpulan kunci rekomendasi.
 * @param {string[]} kunciList - Daftar kunci rekomendasi
 * @returns {Promise<Map<string, {sudah_dijalankan: boolean, ditandai_pada: string|null}>>}
 */
export async function ambilStatus(kunciList = []) {
  const hasil = new Map();
  if (!kunciList.length) return hasil;

  const unik = [...new Set(kunciList)];
  const placeholders = unik.map(() => '?').join(',');
  const baris = await query(
    `SELECT kunci, sudah_dijalankan, ditandai_pada
     FROM status_rekomendasi
     WHERE kunci IN (${placeholders})`,
    unik,
  );

  for (const b of baris) {
    hasil.set(b.kunci, {
      sudah_dijalankan: Number(b.sudah_dijalankan) === 1,
      ditandai_pada: b.ditandai_pada ? String(b.ditandai_pada) : null,
    });
  }

  return hasil;
}

/**
 * Simpan penandaan sebuah rekomendasi.
 * @param {Object} opsi - {kunci, jenis, judul, sudah_dijalankan}
 * @returns {Promise<Object>} {kunci, sudah_dijalankan, ditandai_pada}
 */
export async function simpanStatus({ kunci, jenis, judul, sudah_dijalankan = true }) {
  const nilai = sudah_dijalankan ? 1 : 0;
  await query(
    `INSERT INTO status_rekomendasi (kunci, jenis, judul, sudah_dijalankan, ditandai_pada)
     VALUES (?, ?, ?, ?, IF(? = 1, NOW(), NULL))
     ON DUPLICATE KEY UPDATE
       jenis = VALUES(jenis),
       judul = VALUES(judul),
       sudah_dijalankan = VALUES(sudah_dijalankan),
       ditandai_pada = IF(VALUES(sudah_dijalankan) = 1, NOW(), NULL)`,
    [kunci, jenis, judul, nilai, nilai],
  );

  const [baris] = await query(
    'SELECT kunci, sudah_dijalankan, ditandai_pada FROM status_rekomendasi WHERE kunci = ?',
    [kunci],
  );

  return {
    kunci: baris.kunci,
    sudah_dijalankan: Number(baris.sudah_dijalankan) === 1,
    ditandai_pada: baris.ditandai_pada ? String(baris.ditandai_pada) : null,
  };
}

export default {
  ambilStatus,
  simpanStatus,
};
