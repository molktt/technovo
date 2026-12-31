// Pembuat ringkasan insight dari data analisis penjualan.
// Logika murni agar bisa diuji tanpa akses database.

/**
 * Format persentase dengan satu angka desimal dan koma desimal.
 * @param {number|null} nilai
 * @returns {string}
 */
export function formatPersen(nilai) {
  if (nilai === null || nilai === undefined) return '-';
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return '-';
  return `${angka.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;
}

/**
 * Format angka ribuan.
 * @param {number|null} nilai
 * @returns {string}
 */
export function formatAngka(nilai) {
  return (Number(nilai) || 0).toLocaleString('id-ID');
}

/**
 * Cari jam dengan penjualan tertinggi.
 * @param {Array<{jam: number, total: number}>} data
 * @returns {{jam: number, total: number}|null}
 */
export function jamTerbaik(data) {
  if (!Array.isArray(data) || !data.length) return null;
  return data.reduce((a, b) => (Number(b.total) > Number(a.total) ? b : a));
}

/**
 * Hitung rata-rata penjualan pada rentang jam tertentu.
 * @param {Array<{jam: number, total: number}>} data
 * @param {number} dariJam
 * @param {number} sampaiJam
 * @returns {number}
 */
export function rataRentangJam(data, dariJam, sampaiJam) {
  const subset = (data || []).filter((d) => d.jam >= dariJam && d.jam <= sampaiJam);
  if (!subset.length) return 0;
  return subset.reduce((sum, d) => sum + (Number(d.total) || 0), 0) / subset.length;
}

/**
 * Susun empat kartu insight dari data ringkasan.
 * @param {Object} data - Data insight dari backend
 * @returns {Array<{key: string, judul: string, deskripsi: string}>}
 */
export function susunInsight(data = {}) {
  const { produk = [], kategori = [], platform = [], jam = [] } = data || {};
  const hasil = [];

  // Tren produk
  const produkTop = produk.find((p) => Number(p.pertumbuhan) > 0);
  if (produkTop) {
    hasil.push({
      key: 'produk',
      judul: 'Tren Produk',
      deskripsi: `Penjualan ${produkTop.nama_produk} meningkat ${formatPersen(produkTop.pertumbuhan)} dibanding bulan sebelumnya, dengan ${formatAngka(produkTop.qty)} unit terjual.`,
    });
  }

  // Kategori
  const kategoriTop = kategori.find((k) => Number(k.pertumbuhan) > 0);
  if (kategoriTop) {
    hasil.push({
      key: 'kategori',
      judul: 'Kategori',
      deskripsi: `Kategori ${kategoriTop.nama_kategori} menunjukkan pertumbuhan ${formatPersen(kategoriTop.pertumbuhan)} dan menjadi kontributor utama.`,
    });
  }

  // Platform
  const platformUtama = [...platform].sort((a, b) => (b.persentase || 0) - (a.persentase || 0))[0];
  if (platformUtama) {
    const tumbuh = [...platform]
      .filter((p) => Number(p.pertumbuhan) > 0)
      .sort((a, b) => (b.pertumbuhan || 0) - (a.pertumbuhan || 0))[0];
    const kalimat = [
      `${platformUtama.nama_platform} mendominasi ${formatPersen(platformUtama.persentase)} penjualan marketplace.`,
    ];
    if (tumbuh && tumbuh.nama_platform !== platformUtama.nama_platform) {
      kalimat.push(`${tumbuh.nama_platform} tumbuh paling cepat (+${formatPersen(tumbuh.pertumbuhan)} MoM).`);
    }
    hasil.push({
      key: 'platform',
      judul: 'Platform',
      deskripsi: kalimat.join(' '),
    });
  }

  // Waktu terbaik
  const terbaik = jamTerbaik(jam);
  if (terbaik) {
    const jamKerja = rataRentangJam(jam, 9, 15);
    const rasio = jamKerja > 0 ? terbaik.total / jamKerja : 0;
    const kalimat = [`Penjualan jam ${String(terbaik.jam).padStart(2, '0')}:00 paling tinggi pada periode ini.`];
    if (rasio > 0) {
      kalimat.push(`Rata-ratanya ${rasio.toFixed(1).replace('.', ',')}x lebih tinggi dibanding jam kerja.`);
    }
    hasil.push({
      key: 'waktu',
      judul: 'Waktu',
      deskripsi: kalimat.join(' '),
    });
  }

  return hasil;
}

export default susunInsight;
