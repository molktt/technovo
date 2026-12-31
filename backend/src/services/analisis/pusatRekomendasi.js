// Penyusun tampilan Pusat Rekomendasi - fungsi murni tanpa akses database.
//
// Modul ini mengubah data analisis menjadi daftar kartu rekomendasi.
// Setiap kartu memuat sumber analisis, prioritas, judul, masalah singkat,
// angka pendukung, dan tindakan. Angka pendukung ditulis berpasangan
// {label, nilai} supaya bisa ditampilkan sebagai satu baris ringkas pada
// kartu dan sebagai daftar rinci pada dialog Detail.
//
// Modul ini hanya menyusun tampilan. Pengumpulan data dan akses database
// ada di pusatRekomendasi.service.js supaya modul ini bisa diuji tanpa
// database.
//
//   cross_sell      : bundling Apriori (Produk)
//   personalisasi   : satu kartu per segmen (Pelanggan)
//   laptop_terlaris : peringkat laptop (Produk)
//   stok_persediaan : persediaan aksesoris menumpuk (Produk)
//   tren_kategori   : penurunan omzet kategori (Penjualan)
//   targeting_segmen: strategi per segmen RFM (Pelanggan)
//   repeat_laptop   : pembelian ulang laptop rendah (Pelanggan)
//   waktu_platform  : slot live terbaik (Live)
import { createHash } from 'node:crypto';
import { pilihAturanBundling, formatRupiah } from './rekomendasiBisnis.js';
import { namaSegmen } from './namaSegmen.js';

/**
 * Tab pada halaman Pusat Rekomendasi
 */
export const KATEGORI_REKOMENDASI = [
  { kunci: 'penjualan', nama: 'Penjualan' },
  { kunci: 'produk', nama: 'Produk' },
  { kunci: 'pelanggan', nama: 'Pelanggan' },
  { kunci: 'live', nama: 'Live' },
];

/**
 * Sumber analisis untuk setiap jenis rekomendasi.
 * `label` ditampilkan sebagai lencana pada kartu, `kode` untuk pengelompokan.
 */
export const SUMBER_ANALISIS = {
  cross_sell: { label: 'Apriori · cross-sell', kode: 'apriori', kategori: 'produk' },
  personalisasi: { label: 'Apriori · personalisasi', kode: 'apriori', kategori: 'pelanggan' },
  laptop_terlaris: { label: 'Analisis Laptop', kode: 'produk', kategori: 'produk' },
  stok_persediaan: { label: 'Analisis Stok', kode: 'stok', kategori: 'produk' },
  tren_kategori: { label: 'Tren Kategori', kode: 'tren', kategori: 'penjualan' },
  targeting_segmen: { label: 'RFM · segmentasi', kode: 'rfm', kategori: 'pelanggan' },
  repeat_laptop: { label: 'RFM · pembelian ulang', kode: 'rfm', kategori: 'pelanggan' },
  waktu_platform: { label: 'Jadwal Live', kode: 'live', kategori: 'live' },
};

/**
 * Format persentase dari nilai 0-1.
 * @param {number} nilai
 * @param {number} digit
 * @returns {string}
 */
export function persen(nilai, digit = 1) {
  return `${(Number(nilai) || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digit,
  })}%`;
}

/**
 * Format rupiah untuk angka pendukung.
 * @param {number} nilai
 * @returns {string}
 */
export function rupiah(nilai) {
  return formatRupiah(nilai);
}

/**
 * Sidik jari identitas rekomendasi.
 *
 * Identitas memakai jenis dan objek yang ditunjuk, bukan urutan atau
 * nomor baris, sehingga recommendations yang sama tetap dikenali ketika
 * analisis dijalankan ulang.
 * @param {string} jenis - Jenis rekomendasi
 * @param {string} bagian - Objek yang ditunjuk rekomendasi
 * @returns {string}
 */
export function kunciRekomendasi(jenis, bagian) {
  return createHash('sha1')
    .update(`${jenis}|${String(bagian ?? '')}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Nama hari dalam Bahasa Indonesia.
 *
 * Data slot live diambil dengan `DAYNAME()`, sehingga nilainya masih
 * bahasa Inggris. Nama hari dipakai untuk tampilan supaya konsisten dengan
 * teks antarmuka yang lain.
 * @param {string} hari - Nama hari dari database
 * @returns {string}
 */
export function hariIndonesia(hari) {
  const daftar = {
    Monday: 'Senin',
    Tuesday: 'Selasa',
    Wednesday: 'Rabu',
    Thursday: 'Kamis',
    Friday: 'Jumat',
    Saturday: 'Sabtu',
    Sunday: 'Minggu',
  };
  return daftar[hari] || hari || '-';
}

/**
 * Prioritas sebuah aturan asosiasi.
 * @param {Object} r - Aturan {lift, confidence}
 * @returns {string}
 */
export function prioritasAturan(r, minTransaksiTinggi = 30) {
  if (Number(r.lift) >= 2 && Number(r.confidence) >= 0.5 && Number(r.jumlah_transaksi) >= minTransaksiTinggi) return 'tinggi';
  if (Number(r.lift) >= 1.2) return 'sedang';
  return 'rendah';
}

/**
 * Susun satu kartu rekomendasi.
 * @param {Object} opsi - Kartu yang akan dibuat
 * @returns {Object}
 */
function buatKartu({ jenis, prioritas, judul, masalah, angka, aksi, bagian, detail = null }) {
  const sumber = SUMBER_ANALISIS[jenis];
  return {
    kunci: kunciRekomendasi(jenis, bagian),
    jenis,
    kategori: sumber.kategori,
    sumber: sumber.label,
    sumber_kode: sumber.kode,
    prioritas,
    judul,
    masalah,
    angka,
    aksi,
    detail,
  };
}

/**
 * Kartu bundling Apriori.
 *
 * Aturan dengan lift di atas 1 diambil, lalu ditambahkan aturan yang
 * melibatkan laptop bila aturan itu lolos parameter analisis. Dengan begitu
 * saran bundling tidak hanya berisi lift tertinggi, tetapi juga pola
 * pembelian yang melibatkan laptop.
 *
 * Angka pendukung memakai nilai asli aturan: support, confidence, dan
 * jumlah transaksi.
 * @param {Object[]} aturan - Aturan asosiasi run
 * @param {Set<string|number>} itemLaptop - Item yang mewakili produk laptop
 * @returns {Object[]}
 */
export function kartuCrossSell(aturan = [], itemLaptop = new Set()) {
  const baseline = aturan.filter(a => a.segmen === 'Semua');
  const terpilih = pilihAturanBundling(baseline, itemLaptop);

  return terpilih.map(r => {
    const beli = r.namaBeli.join(' + ');
    const tawarkan = r.namaTawarkan.join(' + ');

    return buatKartu({
      jenis: 'cross_sell',
      prioritas: prioritasAturan(r),
      judul: `${beli} → ${tawarkan}`,
      masalah: `Pelanggan yang membeli ${beli} sering juga membeli ${tawarkan}.`,
      angka: [
        { label: 'Support', nilai: persen(Number(r.support) * 100) },
        { label: 'Confidence', nilai: persen(Number(r.confidence) * 100) },
        { label: 'Transaksi', nilai: String(r.jumlah_transaksi) },
      ],
      aksi: `Saat pelanggan membeli ${beli}, tawarkan juga ${tawarkan}.`,
      bagian: `${beli}->${tawarkan}`,
    });
  });
}

/**
 * Kartu personalisasi, satu kartu untuk setiap segmen.
 *
 * Aturan-aturan segmen dirinci di dalam dialog Detail, sedangkan pada
 * kartu hanya ditampilkan aturan terkuat.
 * @param {Object[]} aturan - Aturan asosiasi run
 * @returns {Object[]}
 */
export function kartuPersonalisasi(aturan = [], config = {}) {
  const minTransaksi = config.minTransaksi ?? 30;
  const perSegmen = new Map();
  for (const r of aturan) {
    const jumlahTransaksi = Number(r.jumlah_transaksi);
    if (r.segmen === 'Semua' || !Number.isFinite(jumlahTransaksi) || jumlahTransaksi < minTransaksi) continue;
    if (!perSegmen.has(r.segmen)) perSegmen.set(r.segmen, []);
    perSegmen.get(r.segmen).push(r);
  }

  const hasil = [];
  for (const [segmen, daftar] of perSegmen.entries()) {
    const urut = [...daftar].sort((a, b) => b.jumlah_transaksi - a.jumlah_transaksi);
    const atas = urut[0];
    if (!atas) continue;

    const nama = namaSegmen(segmen);
    const beli = atas.namaBeli.join(' + ');
    const tawarkan = atas.namaTawarkan.join(' + ');

    hasil.push({
      kartu: buatKartu({
        jenis: 'personalisasi',
        prioritas: prioritasAturan(atas),
        judul: `Tawarkan ${tawarkan} kepada ${nama}`,
        masalah: `Pelanggan ${nama} sering membeli ${beli}.`,
        angka: [
          { label: 'Confidence', nilai: persen(Number(atas.confidence) * 100) },
          { label: 'Transaksi', nilai: String(atas.jumlah_transaksi) },
        ],
        aksi: `Tawarkan ${tawarkan} kepada ${nama} ketika mereka membeli ${beli}.`,
        bagian: segmen,
        detail: {
          aturan: urut.map(r => ({
            beli: r.namaBeli.join(' + '),
            tawarkan: r.namaTawarkan.join(' + '),
            jumlah_transaksi: r.jumlah_transaksi,
            keyakinan: Number(r.confidence),
          })),
        },
      }),
      jumlahTransaksi: Number(atas.jumlah_transaksi || 0),
    });
  }

  return hasil
    .sort((a, b) => b.jumlahTransaksi - a.jumlahTransaksi)
    .map(x => x.kartu);
}

/**
 * Kartu laptop terlaris per merek, kategori, dan produk.
 * @param {Object} data - {perMerek, perKategori, perProduk}
 * @param {Object} config - {top}
 * @returns {Object[]}
 */
export function kartuLaptopTerlaris(data = {}, config = {}) {
  const top = config.top ?? 5;
  const { perMerek = [], perProduk = [] } = data;

  const dimensi = [
    {
      kunci: 'merek',
      label: 'merek',
      daftar: perMerek,
      judul: (x) => `Peringkat merek laptop: ${x.nama}`,
      masalah: (x) => `${x.nama} berada di peringkat teratas berdasarkan jumlah unit terjual.`,
    },
    {
      kunci: 'produk',
      label: 'produk',
      daftar: perProduk,
      judul: (x) => `Peringkat produk laptop: ${x.nama}`,
      masalah: (x) => `${x.nama} berada di peringkat teratas berdasarkan jumlah unit terjual.`,
    },
  ];

  const hasil = [];
  for (const d of dimensi) {
    if (!d.daftar.length) continue;
    const urut = [...d.daftar].sort((a, b) => Number(b.unit || 0) - Number(a.unit || 0));
    const atas = urut[0];

    hasil.push(buatKartu({
      jenis: 'laptop_terlaris',
      prioritas: 'sedang',
      judul: d.judul(atas),
      masalah: d.masalah(atas),
      angka: [
        { label: 'Unit', nilai: `${atas.unit} unit` },
        { label: 'Omzet', nilai: rupiah(atas.omzet) },
      ],
      aksi: `Siapkan stok ${atas.nama} dan tawarkan sebagai paket bersama aksesoris yang sering dibeli bersamaan.`,
      bagian: `${d.kunci}|${atas.nama}`,
      detail: {
        peringkat: urut.slice(0, top).map(x => ({
          nama: x.nama,
          unit: Number(x.unit || 0),
          omzet: Number(x.omzet || 0),
        })),
      },
    }));
  }

  return hasil;
}

/**
 * Kartu stok aksesoris yang menumpuk.
 * @param {Object[]} aksesoris - [{jenis, stok, unitTerjual, perHari}]
 * @param {Object} config - {maksHari}
 * @returns {Object[]}
 */
export function kartuStokPersediaan(aksesoris = [], config = {}) {
  const maksHari = config.maksHari ?? 90;

  const hasil = [];
  for (const a of aksesoris) {
    const perHari = Number(a.perHari) || 0;
    const hariPersediaan = perHari > 0 ? Number(a.stok || 0) / perHari : null;
    const menumpuk = perHari === 0 || hariPersediaan > maksHari;
    if (!menumpuk) continue;

    const durasi = hariPersediaan === null
      ? 'tidak terjual sama sekali'
      : `${Math.round(hariPersediaan).toLocaleString('id-ID')} hari persediaan`;

    hasil.push(buatKartu({
      jenis: 'stok_persediaan',
      prioritas: perHari === 0 ? 'tinggi' : 'sedang',
      judul: `Stok ${a.jenis} menumpuk`,
      masalah: `Persediaan ${a.jenis} setara ${durasi}.`,
      angka: [
        { label: 'Stok', nilai: `${a.stok} unit` },
        { label: 'Persediaan', nilai: hariPersediaan === null ? 'tidak terjual' : `${Math.round(hariPersediaan).toLocaleString('id-ID')} hari` },
      ],
      aksi: `Evaluasi harga jual ${a.jenis} terhadap pesaing, jalankan promosi agar stok bergerak, dan pasangkan dengan produk yang sering dibeli bersama.`,
      bagian: a.jenis,
    }));
  }

  return hasil.sort((a, b) => a.judul.localeCompare(b.judul));
}

/**
 * Kartu tren penjualan per kategori.
 * @param {Object} data - {kategori, bulan, bulanSebelumnya}
 * @param {Object} config - {minTurun}
 * @returns {Object[]}
 */
export function kartuTrenKategori(data = {}, config = {}) {
  const minTurun = config.minTurun ?? 0.15;
  const hasil = [];

  for (const k of data.kategori || []) {
    const sebelum = Number(k.omzetSebelumnya || 0);
    const sekarang = Number(k.omzetSekarang || 0);
    if (sebelum <= 0) continue;

    const perubahan = ((sekarang - sebelum) / sebelum) * 100;
    if (perubahan > -minTurun * 100) continue;

    const bulan = data.bulan || '';
    const bulanSebelumnya = data.bulanSebelumnya || '';

    hasil.push(buatKartu({
      jenis: 'tren_kategori',
      prioritas: 'tinggi',
      judul: `Kategori ${k.kategori} turun ${persen(Math.abs(perubahan))}`,
      masalah: `Penjualan turun dari ${rupiah(sebelum)} ke ${rupiah(sekarang)}.`,
      angka: [
        { label: `Omzet ${bulanSebelumnya}`, nilai: rupiah(sebelum) },
        { label: `Omzet ${bulan}`, nilai: rupiah(sekarang) },
      ],
      aksi: `Periksa penyebab penurunan kategori ${k.kategori}, sesuaikan stok dan promosi, serta tawarkan produk lain yang permintaannya masih tinggi.`,
      bagian: k.kategori,
    }));
  }

  return hasil;
}

/**
 * Kartu strategi per segmen RFM.
 * @param {Object[]} segmen - [{segmen, judul, aksi, jumlah_pelanggan, total_transaksi, rata_monetary, prioritas}]
 * @returns {Object[]}
 */
export function kartuTargetingSegmen(segmen = []) {
  return segmen.map(s => buatKartu({
    jenis: 'targeting_segmen',
    prioritas: s.prioritas || 'sedang',
    judul: s.judul,
    masalah: `Segmen ${namaSegmen(s.segmen)} perlu ditangani dengan strategi tersendiri.`,
    angka: [
      { label: 'Pelanggan', nilai: String(s.jumlah_pelanggan ?? 0) },
      { label: 'Transaksi', nilai: String(s.total_transaksi ?? 0) },
      { label: 'Rata-rata belanja', nilai: rupiah(s.rata_monetary) },
    ],
    aksi: String(s.aksi || '').split(/(?<=[.!?])\s+/)[0],
    bagian: s.segmen,
  }));
}

/**
 * Kartu pembelian ulang laptop yang rendah.
 * @param {Object} data - {totalPembeli, repeatPembeli, segmenPembeli}
 * @param {Object} config - {minPersen}
 * @returns {Object[]}
 */
export function kartuRepeatLaptop(data = {}, config = {}) {
  const minPersen = config.minPersen ?? 0.1;
  const totalPembeli = Number(data.totalPembeli || 0);
  if (!totalPembeli) return [];

  const repeatPembeli = Number(data.repeatPembeli || 0);
  const bagian = (repeatPembeli / totalPembeli) * 100;
  if (bagian >= minPersen * 100) return [];

  const hasil = [];
  for (const s of data.segmenPembeli || []) {
    const nama = namaSegmen(s.segmen);
    hasil.push(buatKartu({
      jenis: 'repeat_laptop',
      prioritas: 'tinggi',
      judul: `Pembelian ulang laptop rendah di segmen ${nama}`,
      masalah: `Hanya ${persen(bagian)} dari ${totalPembeli} pembeli laptop di segmen ${nama} membeli laptop lagi.`,
      angka: [
        { label: 'Pembeli laptop', nilai: `${totalPembeli} orang` },
        { label: 'Membeli lagi', nilai: `${repeatPembeli} orang` },
        { label: 'Persentase', nilai: persen(bagian) },
      ],
      aksi: `Terapkan layanan purna jual dan program referral pada segmen ${nama} agar pembelian berikutnya muncul dari basis pelanggan lama.`,
      bagian: s.segmen,
    }));
  }

  return hasil;
}

/**
 * Kartu slot live terbaik.
 * @param {Object[]} slot - [{hari, jam_mulai, jumlah_sesi, rata_penjualan, platform}]
 * @param {Object} config - {minSesi, top}
 * @returns {Object[]}
 */
export function kartuSlotLive(slot = [], config = {}) {
  const minSesi = config.minSesi ?? 5;
  const top = config.top ?? 3;

  const terpilih = [...slot]
    .filter(s => Number(s.jumlah_sesi || 0) >= minSesi)
    .sort((a, b) => Number(b.rata_penjualan || 0) - Number(a.rata_penjualan || 0))
    .slice(0, top);

  return terpilih.map((s, idx) => {
    const hari = hariIndonesia(s.hari);
    const platform = s.platform?.nama_platform || null;
    return buatKartu({
      jenis: 'waktu_platform',
      prioritas: idx === 0 ? 'tinggi' : 'sedang',
      judul: `Slot ${idx + 1}: ${hari} jam ${s.jam_mulai}${platform ? ` di ${platform}` : ''}`,
      masalah: `${s.jumlah_sesi} sesi live tercatat pada slot ini.`,
      angka: [
        { label: 'Sesi', nilai: `${s.jumlah_sesi} kali` },
        { label: 'Rata-rata per sesi', nilai: rupiah(s.rata_penjualan) },
      ],
      aksi: `Jadwalkan live shopping pada ${hari} sekitar jam ${s.jam_mulai}.`,
      bagian: `${s.hari}|${s.jam_mulai}`,
    });
  });
}

/**
 * Ringkasan jumlah rekomendasi untuk kartu ringkasan.
 * @param {Object[]} kartu - Daftar kartu rekomendasi
 * @returns {Object} {total, prioritas_tinggi, sudah_dijalankan}
 */
export function ringkasanRekomendasi(kartu = []) {
  return {
    total: kartu.length,
    prioritas_tinggi: kartu.filter(k => k.prioritas === 'tinggi').length,
    sudah_dijalankan: kartu.filter(k => k.sudah_dijalankan).length,
  };
}

export default {
  KATEGORI_REKOMENDASI,
  SUMBER_ANALISIS,
  persen,
  rupiah,
  kunciRekomendasi,
  hariIndonesia,
  prioritasAturan,
  kartuCrossSell,
  kartuPersonalisasi,
  kartuLaptopTerlaris,
  kartuStokPersediaan,
  kartuTrenKategori,
  kartuTargetingSegmen,
  kartuRepeatLaptop,
  kartuSlotLive,
  ringkasanRekomendasi,
};
