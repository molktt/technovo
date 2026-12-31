import {
  AlertTriangle,
  Bell,
  Crown,
  Star,
  TrendingUp,
  UserPlus,
  UserX,
} from 'lucide-react';

export const SEGMENTS = [
  { name: 'Champions', label: 'Champion', color: '#16A34A', description: 'Sering belanja, baru saja belanja, dan nilainya besar — pelanggan paling berharga.', icon: Crown },
  { name: 'Loyal Customers', label: 'Loyal Customer', color: '#2563EB', description: 'Rutin belanja dengan nilai besar, sudah percaya pada toko.', icon: Star },
  { name: 'Potential Loyalist', label: 'Potential Loyalist', color: '#F59E0B', description: 'Baru saja belanja, tapi belum sering dan nilainya belum tinggi — calon pelanggan setia.', icon: TrendingUp },
  { name: 'New Customers', label: 'New Customer', color: '#06B6D4', description: 'Pelanggan yang baru mulai berbelanja.', icon: UserPlus },
  { name: 'Need Attention', label: 'Need Attention', color: '#F97316', description: 'Mulai jarang belanja, perlu diingatkan sebelum benar-benar pergi.', icon: AlertTriangle },
  { name: 'At Risk', label: 'At Risk', color: '#EF4444', description: 'Sudah lama tidak belanja, berisiko pindah ke toko lain.', icon: AlertTriangle },
  { name: 'Lost Customers', label: 'Lost Customer', color: '#9CA3AF', description: 'Sudah sangat lama tidak kembali, perlu penawaran khusus.', icon: UserX },
];

/**
 * Segmen yang selalu tampil sebagai kartu ringkasan, sesuai desain.
 * 'New Customers' tidak termasuk; kartu ini muncul bila segmennya punya pelanggan.
 */
export const SEGMENT_UTAMA = [
  'Champions',
  'Loyal Customers',
  'Potential Loyalist',
  'Need Attention',
  'At Risk',
  'Lost Customers',
];

/**
 * Parameter bawaan analisis RFM + Apriori.
 *
 * Satu sumber nilai untuk seluruh halaman analisis, supaya tabel aturan,
 * grafik, kartu ringkasan, dan rekomendasi memakai level dan parameter yang
 * sama. Bawaan: level per jenis produk, support 2%, confidence 30%.
 */
export const PARAMETER_ANALISIS_BAWAAN = {
  level: 'jenis',
  min_support: 0.02,
  min_confidence: 0.3,
  min_count: 2,
};

export const SEGMENT_COLORS = Object.fromEntries(SEGMENTS.map(x => [x.name, x.color]));

/**
 * Langkah sederhana per kelompok pelanggan, ditampilkan di tab Pelanggan.
 */
export const TAKSIAN_SEGMEN = [
  {
    key: 'jaga',
    judul: 'Jaga Champion & Loyal',
    segmen: ['Champions', 'Loyal Customers'],
    deskripsi: 'Berilayani prioritas, akses produk baru lebih dulu, dan apresiasi kecil agar tidak pindah.',
    icon: Crown,
  },
  {
    key: 'dekati',
    judul: 'Dekati Potential Loyalist',
    segmen: ['Potential Loyalist', 'New Customers'],
    deskripsi: 'Berikan promo bundling dengan diskon atau gratis ongkir agar belanja lagi.',
    icon: TrendingUp,
  },
  {
    key: 'panggil',
    judul: 'Panggil At Risk & Lost',
    segmen: ['At Risk', 'Lost Customers'],
    deskripsi: 'Kirim pesan "kami merindukan Anda" berisi voucher terbatas untuk memancing kembali.',
    icon: UserX,
  },
  {
    key: 'ingatkan',
    judul: 'Ingatkan Need Attention',
    segmen: ['Need Attention'],
    deskripsi: 'Pelanggan yang mulai jarang belanja. Kirim penawaran singkat agar aktif belanja lagi sebelum benar-benar hilang.',
    icon: Bell,
  },
];
export const RECOMMENDATION_TYPES = {
  cross_sell: 'Bundling Produk',
  personalisasi: 'Personalisasi Segmen',
  targeting_segmen: 'Strategi Segmen',
  waktu_platform: 'Waktu dan Platform',
  prioritas_stok: 'Prioritas Stok',
  repeat_laptop: 'Pembelian Ulang Laptop',
  laptop_terlaris: 'Laptop Terlaris',
  stok_persediaan: 'Stok Aksesori',
  tren_kategori: 'Tren Penjualan',
};

/**
 * Label Bahasa Indonesia untuk parameter analisis.
 *
 * Field API tetap memakai nama aslinya (min_support, min_confidence),
 * label ini hanya untuk teks yang tampil ke pengguna.
 */
export const LABEL_PARAMETER = {
  min_support: 'dukungan',
  min_confidence: 'keyakinan',
};

export function classifyLift(value) {
  const lift = Number(value);
  if (lift > 2) return 'kuat';
  if (lift >= 1) return 'sedang';
  return 'lemah';
}

export function mapSegmentSummary(summary = {}) {
  const total = Object.values(summary).reduce((sum, item) => sum + Number(item.jumlah_pelanggan ?? item.jumlah ?? 0), 0);
  return SEGMENTS.map(segment => {
    const value = summary[segment.name] || {};
    const count = Number(value.jumlah_pelanggan ?? value.jumlah ?? 0);
    return {
      ...segment,
      jumlah: count,
      persen: total ? count / total * 100 : 0,
      monetary: Number(value.rata_monetary || 0),
      totalMonetary: Number(value.total_monetary || 0),
      recency: Math.round(Number(value.rata_recency || 0)),
      frequency: Math.round(Number(value.rata_frequency || 0) * 100) / 100,
    };
  });
}

/**
 * Batas efektif minimum jumlah transaksi yang dipakai analisis.
 *
 * Batas ini=max(min_count, ceil(min_support × jumlah transaksi)), yaitu
 * jumlah transaksi minimal yang harus memuat sebuah pola.
 * @param {number} minSupport - Support minimal (0-1)
 * @param {number} minCount - Minimal jumlah transaksi dari parameter analisis
 * @param {number} totalTransaksi - Jumlah transaksi pada periode terpilih
 * @returns {number} Batas efektif dalam jumlah transaksi
 */
export function batasEfektif(minSupport, minCount, totalTransaksi) {
  const support = Number(minSupport) || 0;
  const count = Math.max(1, Number(minCount) || 1);
  const total = Math.max(0, Number(totalTransaksi) || 0);
  return Math.max(count, Math.ceil(support * total));
}

/**
 * Cari meta segmen berdasarkan nama dari backend
 */
export function cariSegmen(nama) {
  return SEGMENTS.find(s => s.name === nama);
}

/**
 * Warna badge skor 1-5: 5 hijau terbaik, 1 merah terendah
 */
export function warnaSkor(skor) {
  const nilai = Number(skor);
  if (nilai >= 5) return { backgroundColor: '#DCFCE7', color: '#15803D' };
  if (nilai === 4) return { backgroundColor: '#D1FAE5', color: '#047857' };
  if (nilai === 3) return { backgroundColor: '#FEF3C7', color: '#B45309' };
  if (nilai === 2) return { backgroundColor: '#FFEDD5', color: '#C2410C' };
  return { backgroundColor: '#FEE2E2', color: '#B91C1C' };
}

/**
 * Format nilai rupiah ringkas untuk kartu dan grafik (juta)
 */
export function rupiahJuta(value) {
  const angka = Number(value) || 0;
  if (angka >= 1000000) {
    const juta = angka / 1000000;
    return `Rp ${juta >= 10 ? Math.round(juta) : juta.toFixed(1).replace('.', ',')}M`;
  }
  if (angka >= 1000) return `Rp ${Math.round(angka / 1000)}K`;
  return `Rp ${Math.round(angka)}`;
}

/**
 * Format persentase (0-1) menjadi persen dengan pembulatan menyesuaikan nilai
 * 0.26 -> "26%", 0.00113 -> "0,11%"
 */
export function persen(nilai, digit = 2) {
  const angka = (Number(nilai) || 0) * 100;
  return `${angka.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digit,
  })}%`;
}

/**
 * Sumbu grafik: 0K, 20M, 40M, dan seterusnya
 */
export function sumbuJuta(value) {
  const angka = Number(value) || 0;
  if (angka === 0) return 'Rp 0K';
  if (angka >= 1000000) return `Rp ${Math.round(angka / 1000000)}M`;
  return `Rp ${Math.round(angka / 1000)}K`;
}

/**
 * Skor RFM gabungan: rata-rata dari skor R, F, dan M
 */
export function skorRFM(row) {
  const skor = [Number(row.skor_r || 0), Number(row.skor_f || 0), Number(row.skor_m || 0)];
  const total = skor.reduce((sum, n) => sum + n, 0);
  return Math.round((total / 3) * 10) / 10;
}

export function mapRecommendationType(type) {
  return RECOMMENDATION_TYPES[type] || type || 'Lainnya';
}

export function mapLiveDay(day) {
  const days = { Monday: 'Senin', Tuesday: 'Selasa', Wednesday: 'Rabu', Thursday: 'Kamis', Friday: 'Jumat', Saturday: 'Sabtu', Sunday: 'Minggu' };
  return days[day] || day;
}
