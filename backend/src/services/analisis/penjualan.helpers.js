// Helper murni untuk analisis penjualan - dipisah dari akses database agar bisa diuji

/**
 * Ubah objek Date menjadi string YYYY-MM-DD
 * @param {Date} date
 * @returns {string}
 */
export function keTanggal(date) {
  const tahun = date.getUTCFullYear();
  const bulan = String(date.getUTCMonth() + 1).padStart(2, '0');
  const hari = String(date.getUTCDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/**
 * Ubah objek Date menjadi string YYYY-MM-DD (mengikuti zona waktu lokal)
 * @param {Date} date
 * @returns {string}
 */
export function keTanggalLokal(date) {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, '0');
  const hari = String(date.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/**
 * Daftar bulan (YYYY-MM) yang mencakup rentang tanggal.
 * @param {string} dari - Tanggal mulai (YYYY-MM-DD)
 * @param {string} sampai - Tanggal akhir (YYYY-MM-DD)
 * @returns {string[]}
 */
export function daftarBulanRentang(dari, sampai) {
  if (!dari || !sampai) return [];
  const mulai = new Date(`${String(dari).slice(0, 7)}-01T00:00:00Z`);
  const akhir = new Date(`${String(sampai).slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(mulai.getTime()) || Number.isNaN(akhir.getTime())) return [];

  const hasil = [];
  let kursor = new Date(mulai);
  while (kursor <= akhir && hasil.length < 60) {
    hasil.push(`${kursor.getUTCFullYear()}-${String(kursor.getUTCMonth() + 1).padStart(2, '0')}`);
    kursor = new Date(Date.UTC(kursor.getUTCFullYear(), kursor.getUTCMonth() + 1, 1));
  }
  return hasil;
}

/**
 * Daftar minggu (potongan 7 hari) yang mencakup rentang tanggal.
 * Minggu pertama dimulai pada tanggal `dari`, minggu terakhir mungkin
 * lebih pendek bila rentang tidak habis dibagi 7.
 * @param {string} dari - Tanggal mulai (YYYY-MM-DD)
 * @param {string} sampai - Tanggal akhir (YYYY-MM-DD)
 * @param {number} panjangMinggu - Jumlah hari per minggu (default 7)
 * @returns {Array<{minggu_ke: number, tanggal_mulai: string, tanggal_selesai: string}>}
 */
export function daftarMingguRentang(dari, sampai, panjangMinggu = 7) {
  if (!dari || !sampai) return [];
  const awal = new Date(`${String(dari).slice(0, 10)}T00:00:00Z`);
  const akhir = new Date(`${String(sampai).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(awal.getTime()) || Number.isNaN(akhir.getTime()) || akhir < awal) return [];

  const panjang = Math.max(1, Number(panjangMinggu) || 7);
  const hasil = [];
  let kursor = new Date(awal.getTime());
  let nomor = 1;

  while (kursor.getTime() <= akhir.getTime() && hasil.length < 120) {
    const batas = new Date(kursor.getTime() + (panjang - 1) * 86400000);
    const selesai = batas.getTime() > akhir.getTime() ? new Date(akhir.getTime()) : batas;
    hasil.push({
      minggu_ke: nomor,
      tanggal_mulai: keTanggal(kursor),
      tanggal_selesai: keTanggal(selesai),
    });
    nomor += 1;
    kursor = new Date(selesai.getTime() + 86400000);
  }

  return hasil;
}

/**
 * Validasi rentang tanggal analisis.
 * `dari` dan `sampai` harus diisi bersamaan, berurutan, dan berformat YYYY-MM-DD.
 * Keduanya boleh kosong (berarti tanpa batas periode).
 * @param {Object} periode
 * @param {string} [periode.dari]
 * @param {string} [periode.sampai]
 * @returns {{ok: boolean, dari: string|null, sampai: string|null, message: string|null}}
 */
export function validasiPeriodeTanggal({ dari, sampai } = {}) {
  if (!dari && !sampai) {
    return { ok: true, dari: null, sampai: null, message: null };
  }
  if (!dari || !sampai) {
    return {
      ok: false,
      dari: null,
      sampai: null,
      message: 'Parameter dari dan sampai harus diisi bersamaan',
    };
  }
  const polaTanggal = /^\d{4}-\d{2}-\d{2}$/;
  if (!polaTanggal.test(dari) || !polaTanggal.test(sampai)) {
    return {
      ok: false,
      dari: null,
      sampai: null,
      message: 'Format tanggal harus YYYY-MM-DD',
    };
  }
  if (dari > sampai) {
    return {
      ok: false,
      dari: null,
      sampai: null,
      message: 'Tanggal dari tidak boleh melewati tanggal sampai',
    };
  }
  return { ok: true, dari, sampai, message: null };
}

/**
 * Jumlah hari antara dua tanggal (tanggal akhir dikurangi tanggal mulai).
 * @param {string} dari
 * @param {string} sampai
 * @returns {number}
 */
export function selisihHari(dari, sampai) {
  const awal = new Date(`${String(dari).slice(0, 10)}T00:00:00Z`).getTime();
  const akhir = new Date(`${String(sampai).slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(awal) || Number.isNaN(akhir)) return 0;
  return Math.round((akhir - awal) / 86400000);
}

/**
 * Hitung rentang periode sebelumnya dengan panjang yang sama.
 * Dipakai untuk membandingkan pertumbuhan (periode ini vs periode sebelumnya).
 * @param {string} dari - Tanggal mulai periode berjalan (YYYY-MM-DD)
 * @param {string} sampai - Tanggal akhir periode berjalan (YYYY-MM-DD)
 * @returns {{dari: string|null, sampai: string|null}}
 */
export function rentangSebelumnya(dari, sampai) {
  if (!dari || !sampai) return { dari: null, sampai: null };

  const akhir = new Date(`${dari}T00:00:00Z`);
  const mulai = new Date(`${sampai}T00:00:00Z`);
  if (Number.isNaN(akhir.getTime()) || Number.isNaN(mulai.getTime())) {
    return { dari: null, sampai: null };
  }

  const panjangHari = Math.round((mulai - akhir) / 86400000) + 1;
  const akhirSebelumnya = new Date(akhir.getTime() - 86400000);
  const mulaiSebelumnya = new Date(akhirSebelumnya.getTime() - (panjangHari - 1) * 86400000);

  return { dari: keTanggal(mulaiSebelumnya), sampai: keTanggal(akhirSebelumnya) };
}

/**
 * Hitung rentang N bulan terakhir sampai hari ini.
 * @param {number} bulan - Jumlah bulan
 * @returns {{dari: string, sampai: string}}
 */
export function rentangBulan(bulan) {
  const jumlah = Math.max(1, Number(bulan) || 1);
  const hariIni = new Date();
  const mulai = new Date(Date.UTC(
    hariIni.getUTCFullYear(),
    hariIni.getUTCMonth() - (jumlah - 1),
    hariIni.getUTCDate(),
  ));
  return { dari: keTanggal(mulai), sampai: keTanggal(hariIni) };
}

/**
 * Persentase pertumbuhan antara nilai sekarang dan sebelumnya.
 * @param {number} sekarang
 * @param {number} sebelumnya
 * @returns {number|null} null bila nilai sebelumnya nol (tidak bisa dihitung)
 */
export function hitungGrowth(sekarang, sebelumnya) {
  const now = Number(sekarang) || 0;
  const sebelum = Number(sebelumnya) || 0;
  if (sebelum === 0) return null;
  return Math.round(((now - sebelum) / sebelum) * 100 * 10) / 10;
}

/**
 * Jumlah hari sejak tanggal terakhir terjadi penjualan.
 * @param {string|null} tanggal - Tanggal terakhir (YYYY-MM-DD)
 * @param {string} acuan - Tanggal acuan (YYYY-MM-DD)
 * @returns {number|null} null bila tidak ada penjualan sama sekali
 */
export function hariSejak(tanggal, acuan) {
  if (!tanggal) return null;
  // Tanggal dari database bisa berupa "YYYY-MM-DD HH:MM:SS", ambil bagian tanggalnya
  const awal = new Date(`${String(tanggal).slice(0, 10)}T00:00:00Z`).getTime();
  const akhir = new Date(`${String(acuan).slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(awal) || Number.isNaN(akhir)) return null;
  return Math.max(0, Math.round((akhir - awal) / 86400000));
}

/**
 * Label pervarian untuk produk yang perputarannya rendah.
 * @param {number|null} hari - Hari sejak penjualan terakhir
 * @returns {'Kritis'|'Perhatian'}
 */
export function labelPerlamatan(hari) {
  if (hari === null || hari === undefined) return 'Kritis';
  return hari >= 120 ? 'Kritis' : 'Perhatian';
}

/**
 * Bagian dalam persen dari sebuah total.
 * @param {number} nilai
 * @param {number} total
 * @returns {number} Persen dengan satu angka desimal
 */
export function bagianPersen(nilai, total) {
  const n = Number(nilai) || 0;
  const t = Number(total) || 0;
  if (t <= 0) return 0;
  return Math.round((n / t) * 1000) / 10;
}

/**
 * Ambil entri pertama dengan nilai terbesar dari daftar pengelompokan.
 * @param {Array<{nilai: number, label: string}>} daftar
 * @returns {string} Label dengan nilai terbesar, atau string kosong
 */
export function ambilTeratas(daftar) {
  if (!Array.isArray(daftar) || !daftar.length) return '';
  const terbaik = daftar.reduce((a, b) => (Number(b.nilai) > Number(a.nilai) ? b : a));
  return terbaik.label || '';
}
