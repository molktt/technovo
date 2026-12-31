// Rekomendasi berbasis aturan - fungsi murni untuk generate rekomendasi dari
// data penjualan, stok, tren penjualan, dan jadwal live.
//
// Fungsi di berkas ini tidak mengakses database, sehingga bisa diuji.
// DataNeeded diambil dari service, batas angka lewat parameter config.
//
// Bentuk tiap rekomendasi:
//   judul        : masalah yang ditemukan
//   dasar_data   : angka pendukung
//   deskripsi_aksi : tindakan yang disarankan

import { namaSegmen } from './namaSegmen.js';

/** Nama hari dalam Bahasa Indonesia */
export const HARI_ID = {
  Sunday: 'Minggu',
  Monday: 'Senin',
  Tuesday: 'Selasa',
  Wednesday: 'Rabu',
  Thursday: 'Kamis',
  Friday: 'Jumat',
  Saturday: 'Sabtu',
};

/**
 * Format rupiah singkat
 * @param {number} nilai
 * @returns {string}
 */
export function formatRupiah(nilai) {
  return `Rp ${Math.round(Number(nilai) || 0).toLocaleString('id-ID')}`;
}

/**
 * Format persentase
 * @param {number} nilai - Nilai dalam persen (bukan 0-1)
 * @param {number} digit - Digit pecahan
 * @returns {string}
 */
function persen(nilai, digit = 1) {
  return `${(Number(nilai) || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digit,
  })}%`;
}

/**
 * Merek produk dari kata pertama nama produk.
 *
 * Tabel `produk` tidak punya kolom merek, hanya nama bebas. Untuk seluruh
 * katalog, kata pertama nama produk adalah merek (Fujitsu, Lenovo, Dell, HP,
 * Apple, Toshiba, NEC, ASUS, Acer). Aturan ini dipakai untuk peringkat
 * laptop terlaris per merek.
 * @param {string} nama - Nama produk
 * @returns {string}
 */
export function merekDariNama(nama) {
  const kata = String(nama || '').trim().split(/\s+/).filter(Boolean);
  return kata.length ? kata[0] : '-';
}

/**
 * Bulan lengkap terakhir dalam sebuah periode, beserta bulan sebelumnya.
 *
 * Bulan dianggap lengkap bila seluruhnya berada di dalam periode, sehingga
 * bulan berjalan yang belum tutup tidak dipakai sebagai pembanding.
 * @param {string} periodeMulai - Tanggal mulai periode (YYYY-MM-DD)
 * @param {string} periodeAkhir - Tanggal akhir periode (YYYY-MM-DD)
 * @returns {{bulan: string, bulanSebelumnya: string}|null}
 */
export function bulanLengkapTerakhir(periodeMulai, periodeAkhir) {
  const akhir = new Date(`${periodeAkhir}T00:00:00Z`);
  if (Number.isNaN(akhir.getTime())) return null;

  // Akhir bulan periode; bila periode berakhir sebelum akhir bulan, ambil bulan sebelumnya
  const akhirBulan = new Date(Date.UTC(
    akhir.getUTCFullYear(), akhir.getUTCMonth() + 1, 0,
  ));
  let tahun = akhir.getUTCFullYear();
  let bulan = akhir.getUTCMonth() + 1;

  if (akhir.getTime() < akhirBulan.getTime()) {
    bulan -= 1;
    if (bulan === 0) {
      bulan = 12;
      tahun -= 1;
    }
  }

  const bulanKeys = (t, b) => `${t}-${String(b).padStart(2, '0')}`;
  const key = bulanKeys(tahun, bulan);

  // Bulan harus berada sepenuhnya di dalam periode
  const mulaiBulan = `${key}-01`;
  if (mulaiBulan < periodeMulai) return null;

  // Bulan sebelumnya
  let t = tahun;
  let b = bulan - 1;
  if (b === 0) {
    b = 12;
    t -= 1;
  }

  return { bulan: key, bulanSebelumnya: bulanKeys(t, b) };
}

/**
 * Bulan sebelumnya dari sebuah kunci bulan (YYYY-MM).
 * @param {string} bulan - Kunci bulan (YYYY-MM)
 * @returns {string} Kunci bulan sebelumnya
 */
export function bulanSebelumnyaDari(bulan) {
  const [tahun, bulanAngka] = String(bulan || '').split('-').map(Number);
  let t = tahun;
  let b = bulanAngka - 1;
  if (b === 0) {
    b = 12;
    t -= 1;
  }
  return `${t}-${String(b).padStart(2, '0')}`;
}

/**
 * Tanggal akhir bulan dari kunci bulan (YYYY-MM).
 * @param {string} bulan - Kunci bulan (YYYY-MM)
 * @returns {string} Tanggal akhir bulan (YYYY-MM-DD)
 */
function akhirBulan(bulan) {
  const [tahun, bulanAngka] = String(bulan || '').split('-').map(Number);
  return `${tahun}-${String(bulanAngka).padStart(2, '0')}-${new Date(Date.UTC(tahun, bulanAngka, 0)).getUTCDate()}`;
}

/**
 * Cek apakah sebuah bulan berada sepenuhnya di dalam periode.
 *
 * Bulan dianggap lengkap bila tanggal awal dan akhirnya berada di dalam
 * periode, sehingga bulan berjalan yang belum tutup tidak dipakai.
 * @param {string} bulan - Kunci bulan (YYYY-MM)
 * @param {string} periodeMulai - Tanggal mulai periode (YYYY-MM-DD)
 * @param {string} periodeAkhir - Tanggal akhir periode (YYYY-MM-DD)
 * @returns {boolean}
 */
export function bulanLengkapDalamPeriode(bulan, periodeMulai, periodeAkhir) {
  if (!bulan || !periodeMulai || !periodeAkhir) return false;
  return `${bulan}-01` >= periodeMulai && akhirBulan(bulan) <= periodeAkhir;
}

/**
 * Susun perbandingan tren per kategori.
 *
 * Yang dibandingkan adalah bulan lengkap terakhir yang punya transaksi
 * dengan bulan sebelumnya. Bulan berjalan yang belum tutup dan bulan tanpa
 * transaksi tidak dipakai, sehingga perbandingan tetap bermakna.
 * @param {Object[]} dataTren - Baris {bulan, kategori, omzet, unit}
 * @param {string} periodeMulai
 * @param {string} periodeAkhir
 * @returns {Object} {kategori, bulan, bulanSebelumnya}
 */
export function susunTrenKategori(dataTren, periodeMulai, periodeAkhir) {
  const kosong = { kategori: [], bulan: '', bulanSebelumnya: '' };
  const baris = dataTren || [];

  // Bulan lengkap terakhir yang punya transaksi
  const bulanLengkap = [...new Set(baris.map(b => b.bulan))]
    .filter(b => bulanLengkapDalamPeriode(b, periodeMulai, periodeAkhir))
    .sort();
  const bulanTerakhir = bulanLengkap[bulanLengkap.length - 1]
    || bulanLengkapTerakhir(periodeMulai, periodeAkhir)?.bulan;
  if (!bulanTerakhir) return kosong;

  const bulanSebelumnya = bulanSebelumnyaDari(bulanTerakhir);
  const cari = (bulan, kategori) => baris.find(
    b => b.bulan === bulan && b.kategori === kategori,
  ) || null;

  // Semua kategori yang ada pada bulan terakhir
  const kategoriList = [...new Set(
    baris.filter(b => b.bulan === bulanTerakhir).map(b => b.kategori),
  )];

  return {
    bulan: bulanTerakhir,
    bulanSebelumnya,
    kategori: kategoriList.map((kategori) => {
      const sekarang = cari(bulanTerakhir, kategori);
      const sebelumnya = cari(bulanSebelumnya, kategori);
      return {
        kategori,
        omzetSekarang: Number(sekarang?.omzet || 0),
        unitSekarang: Number(sekarang?.unit || 0),
        omzetSebelumnya: Number(sebelumnya?.omzet || 0),
        unitSebelumnya: Number(sebelumnya?.unit || 0),
      };
    }),
  };
}

/**
 * Pilih aturan asosiasi untuk saran bundling.
 *
 * Aturan dengan lift di atas 1 diambil, lalu ditambah aturan yang
 * melibatkan produk laptop bila aturan itu lolos parameter analisis. Dengan
 * begitu saran bundling tidak hanya berisi lift tertinggi, tetapi juga pola
 * pembelian yang melibatkan laptop.
 * @param {Object[]} rules - Aturan asosiasi { antecedent, consequent, lift }
 * @param {Set<string|number>} itemLaptop - Item yang mewakili produk laptop
 * @param {number} maksTop - Jumlah aturan teratas berdasarkan lift
 * @param {number} maksTotal - Batas jumlah aturan terpilih
 * @returns {Object[]} Aturan terpilih
 */
export function pilihAturanBundling(rules = [], itemLaptop = new Set(), maksTop = 5, maksTotal = 10) {
  const valid = (rules || []).filter(r => Number(r.lift) > 1);

  // Kunci bundling supaya A→B dan B→A tidak terhitung dua kali
  const kunci = r => [
    [...(r.antecedent || [])].map(String).sort().join(','),
    [...(r.consequent || [])].map(String).sort().join(','),
  ].sort().join('|');

  const melibatkanLaptop = (r) => [...(r.antecedent || []), ...(r.consequent || [])]
    .some(item => itemLaptop.has(item) || itemLaptop.has(Number(item)));

  const urut = [...valid].sort((a, b) => Number(b.lift) - Number(a.lift));

  const terpilih = [];
  const dipakai = new Set();
  const tambah = (r) => {
    const k = kunci(r);
    if (dipakai.has(k)) return;
    dipakai.add(k);
    terpilih.push(r);
  };

  // Aturan teratas berdasarkan lift
  for (const r of urut.slice(0, maksTop)) tambah(r);

  // Aturan yang melibatkan laptop
  for (const r of urut) {
    if (terpilih.length >= maksTotal) break;
    if (!melibatkanLaptop(r)) continue;
    tambah(r);
  }

  return terpilih;
}

/**
 * Rekomendasi repeat purchase laptop.
 *
 * Dihasilkan bila persentase pembeli laptop yang membeli laptop lagi berada
 * di bawah batas minimal. Saran dibuat per segmen RFM pembeli laptop:
 * layanan purna jual, program referral, dan aksesoris.
 * @param {Object} data - {totalPembeli, repeatPembeli, segmenPembeli, bundleLaptop}
 * @param {Object} config - {minPersen}
 * @returns {Object[]}
 */
export function rekomendasiRepeatLaptop(data = {}, config = {}) {
  const minPersen = config.minPersen ?? 0.1;
  const {
    totalPembeli = 0,
    repeatPembeli = 0,
    segmenPembeli = [],
    bundleLaptop = null,
  } = data;

  if (!totalPembeli) return [];

  const bagian = repeatPembeli / totalPembeli;
  if (bagian >= minPersen) return [];

  const daftarSegmen = [...segmenPembeli].sort((a, b) => b.jumlah - a.jumlah);
  const dasar = `${totalPembeli} pembeli laptop, ${repeatPembeli} membeli laptop lagi (${persen(bagian * 100)}), batas minimal ${persen(minPersen * 100, 0)}`;

  return daftarSegmen.map((s, idx) => {
    const aksesoris = bundleLaptop
      ? ` Tawarkan aksesoris yang sering dibeli bersama laptop (${bundleLaptop}).`
      : ' Tawarkan aksesoris yang relevan untuk laptop yang dibeli.';
    const nama = namaSegmen(s.segmen);

    return {
      jenis: 'repeat_laptop',
      judul: `Pembelian ulang laptop rendah di segmen ${nama}`,
      deskripsi_aksi: `Hanya ${persen(bagian * 100)} dari ${s.jumlah} pembeli laptop di segmen ${nama} membeli laptop lagi. `
        + 'Terapkan layanan purna jual (garansi, klaim, pemeriksaan unit) agar pembelian berikutnya muncul dari basis pelanggan lama. '
        + `Aktifkan program referral: pelanggan yang merekomendasikan produk laptop ke temannya memperoleh poin atau voucher.${aksesoris}`,
      segmen_target: s.segmen,
      prioritas: idx === 0 ? 'tinggi' : 'sedang',
      dasar_data: `${dasar}, ${s.jumlah} pembeli laptop pada segmen ${nama}`,
    };
  });
}

/**
 * Susun daftar teratas beserta persentasenya terhadap total.
 * @param {Object[]} daftar - Array {nama, unit, omzet}
 * @param {number} top - Jumlah baris teratas
 * @returns {{nama: string, unit: number, omzet: number, bagian: number}[]}
 */
function teratasDenganBagian(daftar, top) {
  const total = daftar.reduce((s, x) => s + Number(x.omzet || 0), 0);
  return [...daftar]
    .sort((a, b) => Number(b.omzet || 0) - Number(a.omzet || 0))
    .slice(0, top)
    .map(x => ({
      nama: x.nama,
      unit: Number(x.unit || 0),
      omzet: Number(x.omzet || 0),
      bagian: total > 0 ? (Number(x.omzet || 0) / total) * 100 : 0,
    }));
}

/**
 * Rekomendasi laptop terlaris.
 *
 * Peringkat unit dan omzet per merek, per kategori, dan per produk. Ketiga
 * dimensi memakai data yang sama, hanya cara pengelompokannya berbeda.
 * @param {Object} data - {perMerek, perKategori, perProduk}
 * @param {Object} config - {top}
 * @returns {Object[]}
 */
export function rekomendasiLaptopTerlaris(data = {}, config = {}) {
  const top = config.top ?? 5;
  const { perMerek = [], perKategori = [], perProduk = [] } = data;

  const hasil = [];

  const judulDimensi = (label, daftar) => {
    const teratas = teratasDenganBagian(daftar, top);
    if (!teratas.length) return null;
    const judul = teratas[0];
    const rincian = teratas
      .map(x => `${x.nama}: ${x.unit} unit, ${formatRupiah(x.omzet)} (${persen(x.bagian)})`)
      .join('; ');

    return {
      judul,
      rincian,
      total: teratas.reduce((s, x) => s + x.omzet, 0),
    };
  };

  // Per merek
  const merek = judulDimensi('merek', perMerek);
  if (merek) {
    const kedua = teratasDenganBagian(perMerek, 2)[1];
    hasil.push({
      jenis: 'laptop_terlaris',
      judul: `Penjualan laptop terpusat pada merek ${merek.judul.nama}`,
      deskripsi_aksi: `Merek ${merek.judul.nama} menyumbang ${persen(merek.judul.bagian)} dari omzet laptop. `
        + `Siapkan stok merek ini agar tidak kehabisan, dan dorong merek berikutnya${kedua ? ` (${kedua.nama})` : ''} `
        + 'supaya penjualan tidak bergantung pada satu merek.',
      segmen_target: null,
      prioritas: 'sedang',
      dasar_data: merek.rincian,
    });
  }

  // Per kategori
  const kategori = judulDimensi('kategori', perKategori);
  if (kategori) {
    hasil.push({
      jenis: 'laptop_terlaris',
      judul: `Kategori ${kategori.judul.nama} paling menyumbang di produk laptop`,
      deskripsi_aksi: `Kategori ${kategori.judul.nama} menyumbang ${persen(kategori.judul.bagian)} dari omzet laptop `
        + `dengan ${kategori.judul.unit} unit terjual. Alokasikan stok dan promosi ke kategori ini, `
        + 'lalu tinjau kategori dengan porsi kecil untuk mencari pendorong baru.',
      segmen_target: null,
      prioritas: 'sedang',
      dasar_data: kategori.rincian,
    });
  }

  // Per produk
  const produk = judulDimensi('produk', perProduk);
  if (produk) {
    const daftarProduk = produk.rincian;
    hasil.push({
      jenis: 'laptop_terlaris',
      judul: `Produk laptop terlaris: ${produk.judul.nama}`,
      deskripsi_aksi: `Jaga ketersediaan ${produk.judul.nama} (${produk.judul.unit} unit, ${formatRupiah(produk.judul.omzet)}). `
        + 'Tawarkan unit ini sebagai paket bersama aksesoris yang sering dibeli bersamaan, '
        + 'lalu dorong unit lain di daftar teratas agar penjualan tersebar.',
      segmen_target: null,
      prioritas: 'sedang',
      dasar_data: daftarProduk,
    });
  }

  return hasil;
}

/**
 * Rekomendasi stok aksesoris.
 *
 * Hari persediaan = stok dibagi rata-rata unit terjual per hari pada jendela
 * waktu yang dipakai. Aksesoris yang tidak terjual atau hari persediaannya
 * di atas batas perlu dievaluasi: harga, promosi, atau bundling.
 * @param {Object} data - {aksesoris: [{jenis, stok, unitTerjual, perHari, hariPersediaan}], bundle}
 * @param {Object} config - {maksHari}
 * @returns {Object[]}
 */
export function rekomendasiStokAksesoris(data = {}, config = {}) {
  const maksHari = config.maksHari ?? 90;
  const { aksesoris = [], bundle = {} } = data;

  const hasil = [];

  for (const a of aksesoris) {
    const perHari = Number(a.perHari) || 0;
    const hariPersediaan = perHari > 0 ? Number(a.stok || 0) / perHari : null;
    const menumpuk = perHari === 0 || hariPersediaan > maksHari;
    if (!menumpuk) continue;

    const bundleTersedia = bundle[a.jenis];
    const durasi = hariPersediaan === null
      ? 'tidak terjual sama sekali'
      : `${hariPersediaan.toLocaleString('id-ID', { maximumFractionDigits: 0 })} hari persediaan`;

    hasil.push({
      jenis: 'stok_persediaan',
      judul: `Stok ${a.jenis} menumpuk (${durasi})`,
      deskripsi_aksi: `Stok ${a.jenis} sebanyak ${a.stok} unit dengan ${durasi}. `
        + 'Evaluasi harga jualnya terhadap harga pesaing dan pesanan yang masuk. '
        + 'Jalankan promosi agar stok bergerak.'
        + (bundleTersedia
          ? ` Paketkan dengan ${bundleTersedia} karena sering dibeli bersama.`
          : ' Pasangkan dengan produk lain yang sering dibeli bersama menurut aturan asosiasi.'),
      segmen_target: null,
      prioritas: perHari === 0 || hariPersediaan > maksHari * 2 ? 'tinggi' : 'sedang',
      dasar_data: `Stok ${a.stok} unit, rata-rata ${perHari.toLocaleString('id-ID', { maximumFractionDigits: 2 })} unit/hari `
        + `(${a.unitTerjual} unit terjual dalam ${a.windowHari} hari), batas ${maksHari} hari`,
    });
  }

  return hasil;
}

/**
 * Rekomendasi tren penjualan per kategori.
 *
 * Bandingkan bulan lengkap terakhir dengan bulan sebelumnya. Kategori yang
 * omzetnya turun di bawah batas minimal perlu evaluasi dan promosi.
 * @param {Object} data - {kategori: [{kategori, omzetSebelumnya, omzetSekarang, unitSebelumnya, unitSekarang}], bulan, bulanSebelumnya}
 * @param {Object} config - {minTurun}
 * @returns {Object[]}
 */
export function rekomendasiTrenKategori(data = {}, config = {}) {
  const minTurun = config.minTurun ?? 0.15;
  const {
    kategori = [],
    bulan = '',
    bulanSebelumnya = '',
  } = data;

  const hasil = [];

  for (const k of kategori) {
    const omzetSebelumnya = Number(k.omzetSebelumnya || 0);
    const omzetSekarang = Number(k.omzetSekarang || 0);
    if (omzetSebelumnya <= 0) continue;

    const perubahan = ((omzetSekarang - omzetSebelumnya) / omzetSebelumnya) * 100;
    if (perubahan > -minTurun * 100) continue;

    const periodeTeks = bulanSebelumnya && bulan
      ? `${bulanSebelumnya} ke ${bulan}`
      : 'bulan terakhir';

    hasil.push({
      jenis: 'tren_kategori',
      judul: `Omzet ${k.kategori} turun ${persen(Math.abs(perubahan))} (${periodeTeks})`,
      deskripsi_aksi: `Omzet ${k.kategori} turun dari ${formatRupiah(omzetSebelumnya)} menjadi ${formatRupiah(omzetSekarang)}. `
        + 'Evaluasi harga, ketersediaan stok, dan jadwal promosi kategori ini. '
        + 'Tinjau juga produk mana dalam kategori tersebut yang penyumbangnya paling turun.',
      segmen_target: null,
      prioritas: Math.abs(perubahan) >= minTurun * 100 ? 'tinggi' : 'sedang',
      dasar_data: `Omzet ${bulanSebelumnya || 'sebelumnya'} ${formatRupiah(omzetSebelumnya)} → ${bulan || 'terakhir'} ${formatRupiah(omzetSekarang)} `
        + `(${persen(perubahan)}), unit ${k.unitSebelumnya || 0} → ${k.unitSekarang || 0}, batas penurunan ${persen(minTurun * 100, 0)}`,
    });
  }

  return hasil;
}

/**
 * Rekomendasi slot live terbaik.
 *
 * Rata-rata penjualan per hari dan jam, minimal sesuai jumlah sesi, lalu
 * diambil slot teratas. Bila belum ada slot yang memenuhi syarat, perlu data
 * live yang lebih banyak.
 * @param {Object} data - {slot: [{hari, jam_mulai, jumlah_sesi, rata_penjualan, platform}]}
 * @param {Object} config - {minSesi, top}
 * @returns {Object[]}
 */
export function rekomendasiSlotLive(data = {}, config = {}) {
  const minSesi = config.minSesi ?? 5;
  const top = config.top ?? 3;
  const { slot = [], bundle = null } = data;

  const valid = slot
    .filter(s => Number(s.jumlah_sesi || 0) >= minSesi)
    .sort((a, b) => Number(b.rata_penjualan || 0) - Number(a.rata_penjualan || 0));

  if (!valid.length) {
    return [{
      jenis: 'waktu_platform',
      judul: 'Tambah Data Live',
      deskripsi_aksi: `Belum ada slot live dengan minimal ${minSesi} sesi pada periode ini. `
        + 'Lanjutkan pencatatan laporan live agar jadwal terbaik bisa ditentukan.',
      prioritas: 'rendah',
      dasar_data: `Slot live pada periode ini belum mencapai ${minSesi} sesi per slot`,
    }];
  }

  const terbaik = valid.slice(0, top);

  return terbaik.map((s, idx) => {
    const hari = HARI_ID[s.hari] || s.hari;
    const platform = s.platform && s.platform.nama_platform
      ? ` di ${s.platform.nama_platform}`
      : '';

    return {
      jenis: 'waktu_platform',
      judul: `Slot ${idx + 1}: ${hari} jam ${s.jam_mulai}${platform}`,
      deskripsi_aksi: `Jadwalkan live shopping pada ${hari} sekitar jam ${s.jam_mulai}${platform}. `
        + `Rata-rata penjualan ${formatRupiah(s.rata_penjualan)} per sesi dari ${s.jumlah_sesi} sesi tercatat.`
        + (bundle ? ` Padukan dengan produk yang sering dibeli bersama: ${bundle}.` : ''),
      segmen_target: null,
      prioritas: idx === 0 ? 'tinggi' : 'sedang',
      dasar_data: `${s.jumlah_sesi} sesi, rata-rata ${formatRupiah(s.rata_penjualan)} per sesi`,
    };
  });
}

export default {
  HARI_ID,
  formatRupiah,
  merekDariNama,
  pilihAturanBundling,
  bulanLengkapTerakhir,
  bulanLengkapDalamPeriode,
  bulanSebelumnyaDari,
  susunTrenKategori,
  rekomendasiRepeatLaptop,
  rekomendasiLaptopTerlaris,
  rekomendasiStokAksesoris,
  rekomendasiTrenKategori,
  rekomendasiSlotLive,
};
