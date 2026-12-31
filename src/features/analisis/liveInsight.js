// Penyusun insight dan rekomendasi untuk halaman Analisis Live.
// Logika murni agar bisa diuji tanpa akses database.

import { angka, rupiah } from '@/lib/format';

/**
 * Format persentase dengan koma desimal.
 * @param {number|null} nilai
 * @returns {string}
 */
export function formatPersen(nilai) {
  const angkaPersen = Number(nilai);
  if (!Number.isFinite(angkaPersen)) return '-';
  return `${angkaPersen.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

/**
 * Label hari dalam Bahasa Indonesia.
 * @param {string} hari - Nama hari dari database (Monday, Tuesday, ...)
 * @returns {string}
 */
export function labelHari(hari) {
  const nama = {
    Monday: 'Senin',
    Tuesday: 'Selasa',
    Wednesday: 'Rabu',
    Thursday: 'Kamis',
    Friday: 'Jumat',
    Saturday: 'Sabtu',
    Sunday: 'Minggu',
  };
  return nama[hari] || hari || '-';
}

/**
 * Label jam mulai sesi live.
 * @param {number|string} jam
 * @returns {string}
 */
export function labelJam(jam) {
  const angkaJam = Number(jam);
  if (!Number.isFinite(angkaJam)) return '-';
  return `${String(angkaJam).padStart(2, '0')}:00`;
}

/**
 * Ambil data dengan nilai terbesar dari sebuah daftar.
 * @param {Array<Object>} data
 * @param {string} kunci - Nama kolom yang dibandingkan
 * @returns {Object|null}
 */
export function ambilTerbesar(data, kunci) {
  if (!Array.isArray(data) || !data.length) return null;
  return data.reduce((terbaik, baris) =>
    (Number(baris[kunci]) || 0) > (Number(terbaik[kunci]) || 0) ? baris : terbaik,
  );
}

/**
 * Susun kartu insight dari data performa live.
 * Setiap insight diambil dari angka yang benar-benar ada pada data,
 * sehingga tidak ada nilai contoh yang ikut tampil.
 * @param {Object} data - Hasil endpoint /analisis/performa-live
 * @returns {Array<{key: string, judul: string, deskripsi: string}>}
 */
export function susunInsightLive(data = {}) {
  const ringkasan = data.ringkasan || {};
  const perPlatform = data.per_platform || [];
  const perJam = data.per_jam || [];
  const perHari = data.per_hari || [];
  const slot = data.slot_terbaik || [];
  const produk = data.produk_terlaris || [];

  const hasil = [];

  // Platform penyumbang penjualan terbesar
  const platformTop = ambilTerbesar(perPlatform, 'total_penjualan');
  if (platformTop && Number(platformTop.total_penjualan) > 0) {
    const porsi = Number(platformTop.persentase) || 0;
    hasil.push({
      key: 'platform',
      judul: 'Platform Terbaik',
      deskripsi:
        `${platformTop.nama_platform} menyumbang ${formatPersen(porsi)} dari penjualan live ` +
        `dengan ${angka(platformTop.jumlah_sesi)} sesi dan rata-rata ${rupiah(platformTop.rata_penjualan)} per sesi.`,
    });
  }

  // Jam mulai dengan rata-rata penjualan tertinggi
  const jamTop = ambilTerbesar(perJam, 'rata_penjualan');
  if (jamTop && Number(jamTop.rata_penjualan) > 0) {
    hasil.push({
      key: 'jam',
      judul: 'Jam Live Terbaik',
      deskripsi:
        `Sesi yang dimulai pukul ${labelJam(jamTop.jam_mulai)} mencatat rata-rata penjualan ` +
        `tertinggi, yaitu ${rupiah(jamTop.rata_penjualan)} dari ${angka(jamTop.jumlah_sesi)} sesi.`,
    });
  }

  // Hari dengan penjualan tertinggi
  const hariTop = ambilTerbesar(perHari, 'total_penjualan');
  if (hariTop && Number(hariTop.total_penjualan) > 0) {
    hasil.push({
      key: 'hari',
      judul: 'Hari Live Terbaik',
      deskripsi:
        `Live pada hari ${labelHari(hariTop.hari)} menghasilkan ${rupiah(hariTop.total_penjualan)} ` +
        `dari ${angka(hariTop.jumlah_sesi)} sesi dengan rata-rata ${rupiah(hariTop.rata_penjualan)} per sesi.`,
    });
  }

  // Platform dengan engagement tertinggi
  const platformEngage = ambilTerbesar(perPlatform, 'engagement_rate');
  if (platformEngage && Number(platformEngage.engagement_rate) > 0) {
    hasil.push({
      key: 'engagement',
      judul: 'Engagement Tertinggi',
      deskripsi:
        `${platformEngage.nama_platform} mencatat engagement tertinggi ` +
        `${formatPersen(platformEngage.engagement_rate)} dari ${angka(platformEngage.total_views)} tayangan. ` +
        `Engagement rata-rata seluruh live pada periode ini ${formatPersen(Number(ringkasan.engagement_rate) || 0)}.`,
    });
  }

  // Produk terlaris selama live
  const produkTop = produk[0];
  if (produkTop && Number(produkTop.total_terjual) > 0) {
    hasil.push({
      key: 'produk',
      judul: 'Produk Terlaris Live',
      deskripsi:
        `${produkTop.nama_produk} terjual ${angka(produkTop.total_terjual)} unit selama live ` +
        `dengan omzet ${rupiah(produkTop.total_penjualan)}.`,
    });
  }

  // Slot Combination yang paling konsisten
  const slotTop = slot[0];
  if (slotTop && Number(slotTop.jumlah_sesi) >= 2) {
    hasil.push({
      key: 'slot',
      judul: 'Slot Konsisten',
      deskripsi:
        `Kombinasi ${labelHari(slotTop.hari)} pukul ${labelJam(slotTop.jam_mulai)} di ` +
        `${slotTop.nama_platform} rata-rata ${rupiah(slotTop.rata_penjualan)} per sesi ` +
        `dari ${angka(slotTop.jumlah_sesi)} sesi.`,
    });
  }

  return hasil;
}

/**
 * Susun daftar rekomendasi tindakan dari data performa live.
 * @param {Object} data - Hasil endpoint /analisis/performa-live
 * @returns {Array<{judul: string, deskripsi: string}>}
 */
export function susunRekomendasiLive(data = {}) {
  const perPlatform = data.per_platform || [];
  const perJam = data.per_jam || [];
  const produk = data.produk_terlaris || [];
  const slot = data.slot_terbaik || [];

  const hasil = [];

  // Slot terbaik berasal dari kombinasi hari, jam, dan platform yang benar-benar
  // tercatat, jadi tidak perlu menggabungkan dua nilai maksimum yang terpisah.
  const slotTop = slot[0];
  if (slotTop) {
    hasil.push({
      judul: 'Jadwalkan live di slot terbaik',
      deskripsi:
        `Slot ${labelHari(slotTop.hari)} pukul ${labelJam(slotTop.jam_mulai)} di ` +
        `${slotTop.nama_platform} berjalan ${angka(slotTop.jumlah_sesi)} sesi dengan rata-rata ` +
        `${rupiah(slotTop.rata_penjualan)} per sesi. Tempatkan jadwal live utama pada slot tersebut.`,
    });
  }

  // Platform penyumbang penjualan terbesar
  const platformTop = ambilTerbesar(perPlatform, 'total_penjualan');
  if (platformTop && Number(platformTop.total_penjualan) > 0) {
    hasil.push({
      judul: 'Prioritaskan platform dengan penjualan terbesar',
      deskripsi:
        `${platformTop.nama_platform} menyumbang ${formatPersen(platformTop.persentase)} dari penjualan live ` +
        `dari ${angka(platformTop.jumlah_sesi)} sesi. Jadwalkan lebih banyak sesi di platform ini.`,
    });
  }

  // Jam mulai dengan rata-rata penjualan tertinggi
  const jamTop = ambilTerbesar(perJam, 'rata_penjualan');
  if (jamTop && Number(jamTop.rata_penjualan) > 0) {
    hasil.push({
      judul: 'Pilih jam mulai dengan rata-rata tertinggi',
      deskripsi:
        `Sesi yang dimulai pukul ${labelJam(jamTop.jam_mulai)} mencatat rata-rata penjualan ` +
        `tertinggi, yaitu ${rupiah(jamTop.rata_penjualan)} dari ${angka(jamTop.jumlah_sesi)} sesi. ` +
        `Gunakan jam ini sebagai acuan penjadwalan.`,
    });
  }

  const produkTop = produk[0];
  if (produkTop) {
    hasil.push({
      judul: 'Tawarkan produk terlaris sebagai produk utama sesi',
      deskripsi:
        `Sodrakan ${produkTop.nama_produk} sebagai produk utama setiap sesi live. ` +
        `Produk ini terjual ${angka(produkTop.total_terjual)} unit dengan omzet ${rupiah(produkTop.total_penjualan)}.`,
    });
  }

  const platformEngage = ambilTerbesar(perPlatform, 'engagement_rate');
  if (platformEngage) {
    hasil.push({
      judul: 'Perkuat interaksi pada platform dengan engagement tertinggi',
      deskripsi:
        `Engagement ${platformEngage.nama_platform} mencapai ` +
        `${formatPersen(platformEngage.engagement_rate)}. Tambah sesi interaksi seperti tanya jawab dan giveaway ` +
        `agar tayangan juga menghasilkan interaksi.`,
    });
  }

  return hasil;
}
