// Format helpers untuk UI

export function rupiah(value) {
  if (value == null) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function juta(value) {
  if (value == null) return '-';
  const jt = value / 1000000;
  if (jt >= 1000) {
    return `Rp ${(jt / 1000).toFixed(1)}M`;
  }
  return `Rp ${jt.toFixed(0)}Jt`;
}

export function jutaSimple(value) {
  if (value == null) return '-';
  return `Rp ${Math.round(Number(value) / 1000000).toLocaleString('id-ID')}`;
}

export function bulanSingkat(value) {
  if (!value) return '';
  const match = String(value).match(/^(?:\d{4}[-/])?(\d{1,2})(?:[-/]|$)/);
  const month = match ? Number(match[1]) : Number(value);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return months[month - 1] || String(value);
}

export function tanggalIndonesia(dateStr) {
  if (!dateStr) return '-';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  // Tanggal tanpa jam dibaca sebagai waktu lokal, bukan UTC, supaya tidak
  // bergeser satu hari pada zona waktu di belakang UTC.
  const hanyaTanggal = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = hanyaTanggal
    ? new Date(Number(hanyaTanggal[1]), Number(hanyaTanggal[2]) - 1, Number(hanyaTanggal[3]))
    : new Date(dateStr);
  const day = String(date.getDate()).padStart(2, '0');
  const month = bulan[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function angka(value) {
  if (value == null) return '-';
  return new Intl.NumberFormat('id-ID').format(value);
}

export function persen(value, decimals = 1) {
  if (value == null) return '-';
  return `${Number(value).toFixed(decimals)}%`;
}

export function pertumbuhan(value) {
  if (value == null || value === 0) return '-';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function durasiMenit(menit) {
  if (!menit) return '-';
  const jam = Math.floor(menit / 60);
  const menitSisa = menit % 60;
  if (jam > 0) {
    return `${jam}j ${menitSisa}m`;
  }
  return `${menitSisa}m`;
}

export function truncate(str, length = 30) {
  if (!str) return '';
  if (str.length <= length) return str;
  return str.substring(0, length) + '...';
}

/**
 * Pembuat formatter label sumbu yang memotong teks sesuai lebar kolom label.
 *
 * Label panjang (misalnya nama produk pada grafik Apriori) dipotong dengan
 * elipsis supaya tidak terpotong di tengah. Nama lengkapnya tetap tersedia
 * di tooltip.
 *
 * @param {number} lebarKolom - Lebar kolom label dalam piksel
 * @param {number} lebarHuruf - Perkiraan lebar satu karakter dalam piksel
 * @returns {Function} Formatter untuk sumbu grafik
 */
export function labelFormatterKolom(lebarKolom, lebarHuruf = 6.4) {
  const maksHuruf = Math.max(8, Math.floor((lebarKolom - 12) / lebarHuruf));
  return (nilai) => {
    const teks = String(nilai ?? '');
    if (teks.length <= maksHuruf) return teks;
    return `${teks.slice(0, maksHuruf - 1)}…`;
  };
}

// ==================== Chart Data Mapping Functions ====================

/**
 * Map data tren bulanan untuk AreaTrendChart
 * @param {Array} data - Data tren bulanan dari API
 * @returns {Array} Data siap untuk grafik
 */
export function mapTrendData(data) {
  if (!data || !Array.isArray(data)) return [];
  return data.map((d) => ({
    bulan: bulanSingkat(d.bulan),
    marketplace: Number(d.marketplace?.total ?? d.marketplace ?? 0),
    live: Number(d.live?.total ?? d.live ?? 0),
  }));
}

/**
 * Map data pertumbuhan untuk GrowthBarChart
 * Filter nilai null dan mapping
 * @param {Array} data - Data pertumbuhan dari API
 * @returns {Array} Data siap untuk grafik
 */
export function mapGrowthData(data) {
  if (!data || !Array.isArray(data)) return [];
  return data
    .filter((d) => (d.pertumbuhan ?? d.marketplace?.pertumbuhan) != null)
    .map((d) => ({
      bulan: bulanSingkat(d.bulan),
      pertumbuhan: Number(d.pertumbuhan ?? d.marketplace.pertumbuhan),
    }));
}

/**
 * Map data mingguan untuk tren jumlah transaksi
 * @param {Array} data - Data perbandingan mingguan dari API
 * @returns {Array} Data siap untuk grafik
 */
export function mapTrenTransaksi(data) {
  if (!data || !Array.isArray(data)) return [];
  return data.map((d) => ({
    label: d.minggu || `Minggu ${d.minggu_ke}`,
    marketplace: Number(d.marketplace?.jumlah_transaksi ?? d.jumlah_transaksi ?? 0),
    live: Number(d.live?.jumlah_sesi ?? d.jumlah_sesi ?? 0),
  }));
}

/**
 * Map data platform untuk grafik dan tabel
 * @param {Array} platform - Data platform dari API
 * @returns {{chart: Array, table: Array}} Data untuk grafik dan tabel
 */
export function mapPlatformData(platform) {
  if (!platform || !Array.isArray(platform)) {
    return { chart: [], table: [] };
  }

  const chart = platform.map((p) => ({
    label: p.nama_platform,
    marketplace: p.marketplace || 0,
    live: p.live || 0,
  }));

  const table = platform.map((p) => {
    const marketplace = p.marketplace || 0;
    const live = p.live || 0;
    const total = p.total || (marketplace + live);
    return {
      ...p,
      marketplace,
      live,
      total,
    };
  });

  return { chart, table };
}

/**
 * Map data kategori untuk donut chart dan tabel
 * @param {Array} kategori - Data kategori dari API
 * @returns {{chart: Array, table: Array, total: number}} Data untuk grafik dan tabel
 */
export function mapKategoriData(kategori) {
  if (!kategori || !Array.isArray(kategori)) {
    return { chart: [], table: [], total: 0 };
  }

  const total = kategori.reduce((sum, k) => sum + Number(k.omzet ?? k.total_penjualan ?? 0), 0);

  const chart = kategori.map((k) => ({
    name: k.nama_kategori,
    value: Number(k.omzet ?? k.total_penjualan ?? 0),
  }));

  const table = kategori.map((k) => {
    const omzet = Number(k.omzet ?? k.total_penjualan ?? 0);
    const share = total > 0 ? ((omzet / total) * 100).toFixed(1) : '0.0';
    return {
      ...k,
      omzet,
      qty: Number(k.qty ?? k.total_terjual ?? 0),
      share: `${share}%`,
    };
  });

  return { chart, table, total };
}

/**
 * Map data produk untuk horizontal bar chart
 * @param {Array} produk - Data produk dari API
 * @param {number} topN - Jumlah produk teratas
 * @returns {{top10: Array, all: Array}} Data untuk grafik dan tabel
 */
export function mapProdukData(produk, topN = 10) {
  if (!produk || !Array.isArray(produk)) {
    return { top10: [], all: [] };
  }

  const all = produk.map((p) => ({
    ...p,
    qty_terjual: p.qty_terjual || 0,
    omzet: p.omzet || 0,
  }));

  const top10 = produk.slice(0, topN).map((p, i) => {
    const truncatedName = p.nama_produk?.length > 25
      ? p.nama_produk.slice(0, 25) + '...'
      : p.nama_produk;
    return {
      label: truncatedName,
      fullLabel: p.nama_produk,
      value: p.qty_terjual || 0,
      rank: i + 1,
    };
  });

  return { top10, all };
}

/**
 * Format tanggal untuk periode dropdown
 * @param {number} days - Jumlah hari
 * @returns {{dari: Date, sampai: Date}}
 */
export function getDateRange(days) {
  const sampai = new Date();
  const dari = new Date();
  dari.setDate(dari.getDate() - Math.max(Number(days) - 1, 0));
  return { dari, sampai };
}

/**
 * Rentang N bulan terakhir, dari awal bulan pertama sampai hari ini
 * @param {number} months - Jumlah bulan
 * @returns {{dari: Date, sampai: Date}}
 */
export function getMonthRange(months) {
  const sampai = new Date();
  const dari = new Date(sampai.getFullYear(), sampai.getMonth() - Math.max(Number(months) - 1, 0), 1);
  return { dari, sampai };
}

/**
 * Format tanggal ke string YYYY-MM-DD
 * @param {Date} date
 * @returns {string}
 */
export function formatDateISO(date) {
  if (!date) return '';
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
