// Unit test untuk penyusun tampilan Pusat Rekomendasi.
//
// Modul yang diuji hanya bagian murni: penyusun kartu, sidik jari
// identitas rekomendasi, dan pengelompokan ke dalam tab. Pengumpulan data
// dan akses database ada di service, bukan di modul ini.
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  KATEGORI_REKOMENDASI,
  SUMBER_ANALISIS,
  persen,
  kunciRekomendasi,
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
} from '../src/services/analisis/pusatRekomendasi.js';
import { namaSegmen } from '../src/services/analisis/namaSegmen.js';
import { STRATEGI_SEGMEN } from '../src/services/analisis/rekomendasi.js';

describe('Pusat Rekomendasi', () => {
  describe('tab dan sumber analisis', () => {
    it('memiliki empat tab sesuai kelompok sumber analisis', () => {
      assert.deepStrictEqual(
        KATEGORI_REKOMENDASI.map(k => k.kunci),
        ['penjualan', 'produk', 'pelanggan', 'live'],
      );
    });

    it('memetakan setiap jenis rekomendasi ke tabnya', () => {
      const kategori = Object.values(SUMBER_ANALISIS).map(s => s.kategori);
      for (const kunci of KATEGORI_REKOMENDASI.map(k => k.kunci)) {
        assert.ok(kategori.includes(kunci), `Tab ${kunci} harus punya jenis rekomendasi`);
      }
    });

    it('memakai Bahasa Indonesia untuk persentase', () => {
      assert.strictEqual(persen(54.5), '54,5%');
      assert.strictEqual(persen(0), '0%');
    });
  });

  describe('kunciRekomendasi()', () => {
    it('memberi kunci yang sama untuk rekomendasi yang sama', () => {
      assert.strictEqual(kunciRekomendasi('cross_sell', 'RAM->SSD'), kunciRekomendasi('cross_sell', 'RAM->SSD'));
    });

    it('memberi kunci berbeda untuk objek yang berbeda', () => {
      assert.notStrictEqual(kunciRekomendasi('cross_sell', 'RAM->SSD'), kunciRekomendasi('cross_sell', 'RAM->HDD'));
    });

    it('memakai sidik jari, bukan urutan baris', () => {
      assert.match(kunciRekomendasi('tren_kategori', 'Chromebook'), /^[a-f0-9]{32}$/);
    });
  });

  describe('prioritasAturan()', () => {
    it('mensyaratkan minimal 30 transaksi untuk prioritas tinggi', () => {
      assert.strictEqual(prioritasAturan({ lift: 3, confidence: 0.6, jumlah_transaksi: 30 }), 'tinggi');
      assert.strictEqual(prioritasAturan({ lift: 3, confidence: 0.6, jumlah_transaksi: 29 }), 'sedang');
    });

    it('memberi prioritas sedang untuk lift sedang', () => {
      assert.strictEqual(prioritasAturan({ lift: 1.5, confidence: 0.4 }), 'sedang');
    });

    it('memberi prioritas rendah untuk lift kecil', () => {
      assert.strictEqual(prioritasAturan({ lift: 1.05, confidence: 0.2 }), 'rendah');
    });
  });

  describe('kartuCrossSell()', () => {
    const aturan = [
      {
        segmen: 'Semua',
        antecedent: ['RAM'],
        consequent: ['SSD'],
        namaBeli: ['RAM'],
        namaTawarkan: ['SSD'],
        support: 0.031,
        confidence: 0.545,
        lift: 7,
        jumlah_transaksi: 206,
      },
    ];

    it('memakai nilai asli aturan pada angka pendukung', () => {
      const [kartu] = kartuCrossSell(aturan, new Set());
      const label = kartu.angka.map(a => a.label);
      assert.ok(label.includes('Confidence'));
      assert.ok(label.includes('Support'));
      assert.ok(label.includes('Transaksi'));
      const confidence = kartu.angka.find(a => a.label === 'Confidence');
      assert.strictEqual(confidence.nilai, '54,5%');
      const transaksi = kartu.angka.find(a => a.label === 'Transaksi');
      assert.strictEqual(transaksi.nilai, '206');
    });

    it('membuat kartu bundling pada tab produk', () => {
      const [kartu] = kartuCrossSell(aturan, new Set());
      assert.strictEqual(kartu.kategori, 'produk');
      assert.strictEqual(kartu.judul, 'RAM → SSD');
      assert.ok(kartu.masalah.length > 0);
      assert.ok(kartu.aksi.length > 0);
    });

    it('tidak membuat kartu bila tidak ada aturan', () => {
      assert.deepStrictEqual(kartuCrossSell([], new Set()), []);
    });
  });

  describe('kartuPersonalisasi()', () => {
    const aturan = [
      {
        segmen: 'Champions',
        antecedent: ['RAM'],
        consequent: ['SSD'],
        namaBeli: ['RAM'],
        namaTawarkan: ['SSD'],
        support: 0.05,
        confidence: 0.55,
        lift: 2.4,
        jumlah_transaksi: 32,
      },
      {
        segmen: 'Champions',
        antecedent: ['Mouse'],
        consequent: ['SSD'],
        namaBeli: ['Mouse'],
        namaTawarkan: ['SSD'],
        support: 0.03,
        confidence: 0.4,
        lift: 1.8,
        jumlah_transaksi: 12,
      },
      {
        segmen: 'At Risk',
        antecedent: ['RAM'],
        consequent: ['SSD'],
        namaBeli: ['RAM'],
        namaTawarkan: ['SSD'],
        support: 0.03,
        confidence: 0.3,
        lift: 1.4,
        jumlah_transaksi: 5,
      },
    ];

    it('membuat satu kartu per segmen', () => {
      const hasil = kartuPersonalisasi(aturan);
      assert.strictEqual(hasil.length, 1);
    });

    it('menyembunyikan aturan dengan transaksi di bawah 30 atau jumlah yang tidak tersedia', () => {
      const hasil = kartuPersonalisasi([
        ...aturan,
        { ...aturan[0], segmen: 'Need Attention', jumlah_transaksi: 29 },
        { ...aturan[0], segmen: 'Lost Customers', jumlah_transaksi: undefined },
      ]);
      assert.deepStrictEqual(hasil.map(k => k.judul), ['Tawarkan SSD kepada Pelanggan Unggulan']);
    });

    it('merinci seluruh aturan segmen di dalam detail', () => {
      const [kartu] = kartuPersonalisasi(aturan);
      assert.strictEqual(kartu.detail.aturan.length, 1);
      assert.strictEqual(kartu.detail.aturan[0].beli, 'RAM');
      assert.strictEqual(kartu.detail.aturan[0].tawarkan, 'SSD');
      assert.strictEqual(kartu.detail.aturan[0].jumlah_transaksi, 32);
      assert.strictEqual(kartu.detail.aturan[0].keyakinan, 0.55);
    });

    it('menempatkan kartu personalisasi pada tab pelanggan', () => {
      const hasil = kartuPersonalisasi(aturan);
      assert.ok(hasil.every(k => k.kategori === 'pelanggan'));
    });

    it('memakai nama segmen Bahasa Indonesia pada judul', () => {
      const hasil = kartuPersonalisasi(aturan);
      assert.ok(hasil.some(k => k.judul.includes('Pelanggan Unggulan')));
      assert.ok(!hasil.some(k => k.judul.includes('Champions')));
      assert.ok(!hasil.some(k => /pelanggan Pelanggan/i.test(k.judul) || /pelanggan Pelanggan/i.test(k.aksi)));
    });
  });

  describe('kartuTrenKategori()', () => {
    const data = {
      bulan: '2026-10',
      bulanSebelumnya: '2026-09',
      kategori: [
        { kategori: 'Chromebook', omzetSebelumnya: 11101600, omzetSekarang: 8266000 },
        { kategori: 'Laptop', omzetSebelumnya: 100000000, omzetSekarang: 95000000 },
      ],
    };

    it('membuat kartu untuk kategori yang turun di atas batas', () => {
      const hasil = kartuTrenKategori(data, { minTurun: 0.15 });
      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].kategori, 'penjualan');
      assert.ok(hasil[0].judul.includes('Chromebook'));
    });

    it('tidak membuat kartu untuk penurunan kecil', () => {
      const hasil = kartuTrenKategori(data, { minTurun: 0.5 });
      assert.strictEqual(hasil.length, 0);
    });
  });

  describe('kartuStokPersediaan()', () => {
    it('membuat kartu untuk aksesoris yang menumpuk', () => {
      const hasil = kartuStokPersediaan(
        [{ jenis: 'Mouse Kabel', stok: 450, unitTerjual: 30, perHari: 2.5 }],
        { maksHari: 90 },
      );
      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].kategori, 'produk');
      assert.ok(hasil[0].judul.includes('Mouse Kabel'));
    });

    it('tidak membuat kartu untuk persediaan yang wajar', () => {
      const hasil = kartuStokPersediaan(
        [{ jenis: 'SSD', stok: 10, unitTerjual: 90, perHari: 1 }],
        { maksHari: 90 },
      );
      assert.strictEqual(hasil.length, 0);
    });
  });

  describe('kartuLaptopTerlaris()', () => {
    it('merinci peringkat produk di dalam detail', () => {
      const hasil = kartuLaptopTerlaris(
        {
          perMerek: [],
          perKategori: [],
          perProduk: [
            { nama: 'Laptop A', unit: 10, omzet: 100 },
            { nama: 'Laptop B', unit: 5, omzet: 500 },
          ],
        },
        { top: 5 },
      );
      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].kategori, 'produk');
      assert.strictEqual(hasil[0].detail.peringkat.length, 2);
      assert.strictEqual(hasil[0].detail.peringkat[0].nama, 'Laptop A');
      assert.match(hasil[0].judul, /Peringkat produk laptop/);
      assert.ok(!hasil.some(k => k.judul.includes('Kategori')));
    });
  });

  describe('kartuTargetingSegmen()', () => {
    it('membuat satu kartu per segmen RFM', () => {
      const hasil = kartuTargetingSegmen([
        {
          segmen: 'Champions',
          judul: 'Prioritaskan pelanggan Unggulan',
          aksi: 'Berikan akses produk baru lebih dulu.',
          jumlah_pelanggan: 142,
          total_transaksi: 1240,
          rata_monetary: 2500000,
          prioritas: 'tinggi',
        },
      ]);
      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].kategori, 'pelanggan');
      assert.strictEqual(hasil[0].prioritas, 'tinggi');
    });
  });

  describe('kartuRepeatLaptop()', () => {
    it('membuat kartu bila pembelian ulang rendah', () => {
      const hasil = kartuRepeatLaptop(
        {
          totalPembeli: 87,
          repeatPembeli: 7,
          segmenPembeli: [{ segmen: 'Loyal Customers' }],
        },
        { minPersen: 0.1 },
      );
      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].kategori, 'pelanggan');
      assert.ok(hasil[0].judul.includes('Pembelian ulang'));
    });

    it('tidak membuat kartu bila pembelian ulang sudah baik', () => {
      const hasil = kartuRepeatLaptop(
        { totalPembeli: 100, repeatPembeli: 40, segmenPembeli: [] },
        { minPersen: 0.1 },
      );
      assert.strictEqual(hasil.length, 0);
    });
  });

  describe('kartuSlotLive()', () => {
    const slot = [
      { hari: 'Monday', jam_mulai: 19, jumlah_sesi: 8, rata_penjualan: 5000000, platform: { nama_platform: 'TikTok Shop' } },
      { hari: 'Sunday', jam_mulai: 10, jumlah_sesi: 6, rata_penjualan: 3000000, platform: { nama_platform: 'Shopee' } },
      { hari: 'Friday', jam_mulai: 20, jumlah_sesi: 2, rata_penjualan: 9000000, platform: null },
    ];

    it('memakai slot dengan sesi cukup saja', () => {
      const hasil = kartuSlotLive(slot, { minSesi: 5, top: 3 });
      assert.strictEqual(hasil.length, 2);
      assert.strictEqual(hasil[0].kategori, 'live');
    });

    it('memakai nama hari dalam Bahasa Indonesia', () => {
      const hasil = kartuSlotLive(slot, { minSesi: 5, top: 3 });
      assert.ok(hasil[0].judul.includes('Senin'), 'Hari harus Bahasa Indonesia');
      assert.ok(!hasil[0].judul.includes('Monday'), 'Hari tidak boleh bahasa Inggris');
      assert.ok(hasil[0].judul.includes('TikTok Shop'));
    });
  });

  describe('ringkasanRekomendasi()', () => {
    it('menghitung total, prioritas tinggi, dan yang sudah dijalankan', () => {
      const hasil = ringkasanRekomendasi([
        { prioritas: 'tinggi', sudah_dijalankan: true },
        { prioritas: 'tinggi', sudah_dijalankan: false },
        { prioritas: 'sedang', sudah_dijalankan: false },
      ]);
      assert.strictEqual(hasil.total, 3);
      assert.strictEqual(hasil.prioritas_tinggi, 2);
      assert.strictEqual(hasil.sudah_dijalankan, 1);
    });
  });

  describe('nama segmen Bahasa Indonesia', () => {
    it('memberi nama tampilan Indonesia untuk segmen RFM', () => {
      assert.strictEqual(namaSegmen('Champions'), 'Pelanggan Unggulan');
      assert.strictEqual(namaSegmen('Loyal Customers'), 'Pelanggan Setia');
      assert.strictEqual(namaSegmen('At Risk'), 'Pelanggan Berisiko');
    });

    it('memakai nama segmen apa adanya bila tidak dikenali', () => {
      assert.strictEqual(namaSegmen('Segmen Baru'), 'Segmen Baru');
      assert.strictEqual(namaSegmen(''), 'Tanpa Segmen');
    });

    it('tidak memuat istilah Inggris pada judul strategi segmen', () => {
      const judul = Object.values(STRATEGI_SEGMEN).map(s => s.judul);
      const gabungan = judul.join(' ').toLowerCase();
      for (const istilah of ['champions', 'loyal customer', 'at risk', 'need attention', 'lost customer', 'potential loyalist', 'new customer']) {
        assert.ok(!gabungan.includes(istilah), `Judul tidak boleh memuat "${istilah}"`);
      }
    });
  });
});
