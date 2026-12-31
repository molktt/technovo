// Unit test untuk rekomendasi berbasis aturan bisnis.
// Fungsi-fungsi ini murni tanpa akses database.
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  merekDariNama,
  bulanLengkapTerakhir,
  bulanLengkapDalamPeriode,
  bulanSebelumnyaDari,
  susunTrenKategori,
  rekomendasiRepeatLaptop,
  rekomendasiLaptopTerlaris,
  rekomendasiStokAksesoris,
  rekomendasiTrenKategori,
  rekomendasiSlotLive,
} from '../src/services/analisis/rekomendasiBisnis.js';

describe('Rekomendasi berbasis aturan', () => {
  describe('merekDariNama()', () => {
    it('mengambil kata pertama nama produk sebagai merek', () => {
      assert.strictEqual(merekDariNama('Lenovo ThinkPad X260'), 'Lenovo');
      assert.strictEqual(merekDariNama('ASUS VivoBook X441'), 'ASUS');
      assert.strictEqual(merekDariNama('  Dell Latitude 5420  '), 'Dell');
    });

    it('mengembalikan tanda hubung bila nama produk kosong', () => {
      assert.strictEqual(merekDariNama(''), '-');
      assert.strictEqual(merekDariNama(null), '-');
    });
  });

  describe('bulanLengkapTerakhir()', () => {
    it('mengambil bulan lengkap terakhir beserta bulan sebelumnya', () => {
      const hasil = bulanLengkapTerakhir('2026-01-01', '2026-03-31');
      assert.deepStrictEqual(hasil, { bulan: '2026-03', bulanSebelumnya: '2026-02' });
    });

    it('tidak memakai bulan berjalan yang belum menutup', () => {
      const hasil = bulanLengkapTerakhir('2026-01-01', '2026-03-15');
      assert.deepStrictEqual(hasil, { bulan: '2026-02', bulanSebelumnya: '2026-01' });
    });

    it('mengembalikan null bila periode tidak memuat bulan lengkap', () => {
      assert.strictEqual(bulanLengkapTerakhir('2026-01-10', '2026-01-20'), null);
    });
  });

  describe('bulanLengkapDalamPeriode()', () => {
    it('menyatakan bulan lengkap bila seluruhnya berada di dalam periode', () => {
      assert.strictEqual(bulanLengkapDalamPeriode('2026-02', '2026-01-01', '2026-03-31'), true);
      assert.strictEqual(bulanLengkapDalamPeriode('2026-04', '2026-01-01', '2026-03-31'), false);
      assert.strictEqual(bulanLengkapDalamPeriode('2026-01', '2026-01-10', '2026-03-31'), false);
    });
  });

  describe('bulanSebelumnyaDari()', () => {
    it('meng mundur satu bulan dan menangani pergantian tahun', () => {
      assert.strictEqual(bulanSebelumnyaDari('2026-03'), '2026-02');
      assert.strictEqual(bulanSebelumnyaDari('2026-01'), '2025-12');
    });
  });

  describe('susunTrenKategori()', () => {
    const dataTren = [
      { bulan: '2026-01', kategori: 'Laptop', omzet: 100000000, unit: 20 },
      { bulan: '2026-01', kategori: 'RAM', omzet: 50000000, unit: 30 },
      { bulan: '2026-02', kategori: 'Laptop', omzet: 80000000, unit: 14 },
      { bulan: '2026-02', kategori: 'RAM', omzet: 60000000, unit: 36 },
    ];

    it('memakai bulan lengkap terakhir yang punya transaksi', () => {
      const hasil = susunTrenKategori(dataTren, '2026-01-01', '2026-03-31');
      assert.strictEqual(hasil.bulan, '2026-02');
      assert.strictEqual(hasil.bulanSebelumnya, '2026-01');
      assert.strictEqual(hasil.kategori.length, 2);

      const laptop = hasil.kategori.find(k => k.kategori === 'Laptop');
      assert.strictEqual(laptop.omzetSekarang, 80000000);
      assert.strictEqual(laptop.omzetSebelumnya, 100000000);
      assert.strictEqual(laptop.unitSebelumnya, 20);
    });

    it('tidak memakai bulan tanpa transaksi meski berada di dalam periode', () => {
      const hasil = susunTrenKategori(dataTren, '2026-01-01', '2026-12-31');
      assert.strictEqual(hasil.bulan, '2026-02');
    });

    it('mengembalikan data kosong bila tidak ada bulan lengkap dalam periode', () => {
      const hasil = susunTrenKategori(dataTren, '2026-01-10', '2026-01-20');
      assert.deepStrictEqual(hasil, { kategori: [], bulan: '', bulanSebelumnya: '' });
    });
  });

  describe('rekomendasiRepeatLaptop()', () => {
    const data = {
      totalPembeli: 20,
      repeatPembeli: 1,
      segmenPembeli: [
        { segmen: 'Champions', jumlah: 6 },
        { segmen: 'At Risk', jumlah: 4 },
      ],
      bundleLaptop: 'Laptop → RAM',
    };

    it('menyarankan after-sales, referral, dan aksesoris bila persentase di bawah batas', () => {
      const hasil = rekomendasiRepeatLaptop(data, { minPersen: 0.1 });
      assert.strictEqual(hasil.length, 2);
      assert.strictEqual(hasil[0].jenis, 'repeat_laptop');
      assert.strictEqual(hasil[0].segmen_target, 'Champions');
      assert.strictEqual(hasil[0].prioritas, 'tinggi');
      assert.ok(hasil[0].deskripsi_aksi.includes('purna jual'), 'Harus menyebut layanan purna jual');
      assert.ok(hasil[0].deskripsi_aksi.includes('referral'), 'Harus menyebut program referral');
      assert.ok(hasil[0].deskripsi_aksi.includes('Laptop → RAM'), 'Harus menyebut bundle aksesoris');
      assert.ok(hasil[0].dasar_data.includes('20 pembeli laptop'), 'Angka pendukung harus tampil');
    });

    it('tidak menghasilkan rekomendasi bila persentase sudah di atas batas', () => {
      const hasil = rekomendasiRepeatLaptop({ ...data, repeatPembeli: 5 }, { minPersen: 0.1 });
      assert.deepStrictEqual(hasil, []);
    });

    it('menghormati batas konfigurabel', () => {
      const hasil = rekomendasiRepeatLaptop(data, { minPersen: 0.05 });
      assert.deepStrictEqual(hasil, []);
    });

    it('tidak menghasilkan apa pun bila tidak ada pembeli laptop', () => {
      assert.deepStrictEqual(rekomendasiRepeatLaptop({}), []);
    });
  });

  describe('rekomendasiLaptopTerlaris()', () => {
    const data = {
      perMerek: [
        { nama: 'Lenovo', unit: 10, omzet: 100000000 },
        { nama: 'ASUS', unit: 6, omzet: 60000000 },
      ],
      perKategori: [
        { nama: 'Laptop', unit: 16, omzet: 160000000 },
      ],
      perProduk: [
        { nama: 'Lenovo ThinkPad X260', unit: 10, omzet: 100000000 },
        { nama: 'ASUS VivoBook X441', unit: 6, omzet: 60000000 },
      ],
    };

    it('menghasilkan peringkat per merek, kategori, dan produk', () => {
      const hasil = rekomendasiLaptopTerlaris(data, { top: 5 });
      assert.strictEqual(hasil.length, 3);
      const jenis = hasil.map(r => r.jenis);
      assert.ok(jenis.every(j => j === 'laptop_terlaris'));
      assert.ok(hasil.some(r => r.judul.includes('Lenovo')), 'Harus ada rekomendasi merek Lenovo');
      assert.ok(hasil.some(r => r.judul.includes('Laptop')), 'Harus ada rekomendasi kategori');
      assert.ok(
        hasil.some(r => r.judul.includes('Lenovo ThinkPad X260')),
        'Harus ada rekomendasi produk terlaris'
      );
    });

    it('membatasi jumlah baris teratas sesuai konfigurasi', () => {
      const hasil = rekomendasiLaptopTerlaris(data, { top: 1 });
      assert.strictEqual(hasil.length, 3);

      const perProduk = hasil.find(r => r.judul.includes('Lenovo ThinkPad X260'));
      assert.ok(perProduk, 'Harus ada rekomendasi produk terlaris');
      assert.ok(perProduk.dasar_data.includes('Lenovo ThinkPad X260'));
      assert.ok(!perProduk.dasar_data.includes('ASUS VivoBook X441'), 'Baris di bawah batas tidak ikut');
    });

    it('tidak menghasilkan apa pun bila tidak ada penjualan laptop', () => {
      assert.deepStrictEqual(rekomendasiLaptopTerlaris({}, {}), []);
    });
  });

  describe('rekomendasiStokAksesoris()', () => {
    it('menyarankan evaluasi bila stok menumpuk di atas batas', () => {
      const hasil = rekomendasiStokAksesoris({
        aksesoris: [{ jenis: 'Mouse Wireless', stok: 100, unitTerjual: 10, perHari: 0.1, windowHari: 100 }],
        bundle: { 'Mouse Wireless': 'Mouse Wireless → Laptop' },
      }, { maksHari: 90 });

      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].jenis, 'stok_persediaan');
      assert.ok(hasil[0].deskripsi_aksi.includes('Mouse Wireless → Laptop'), 'Harus menyebut bundling');
      assert.ok(hasil[0].dasar_data.includes('100 unit'), 'Angka stok harus tampil');
    });

    it('menyarankan evaluasi bila aksesoris tidak terjual sama sekali', () => {
      const hasil = rekomendasiStokAksesoris({
        aksesoris: [{ jenis: 'SSD', stok: 20, unitTerjual: 0, perHari: 0, windowHari: 90 }],
      }, { maksHari: 90 });

      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].prioritas, 'tinggi');
      assert.ok(hasil[0].deskripsi_aksi.includes('tidak terjual sama sekali'));
    });

    it('tidak disarankan bila persediaan masih di bawah batas', () => {      const hasil = rekomendasiStokAksesoris({
        aksesoris: [{ jenis: 'SSD', stok: 10, unitTerjual: 90, perHari: 1, windowHari: 90 }],
      }, { maksHari: 90 });

      assert.deepStrictEqual(hasil, []);
    });
  });

  describe('rekomendasiTrenKategori()', () => {
    it('menyarankan evaluasi saat omzet turun di bawah batas', () => {
      const hasil = rekomendasiTrenKategori({
        bulan: '2026-03',
        bulanSebelumnya: '2026-02',
        kategori: [{
          kategori: 'Laptop',
          omzetSebelumnya: 100000000,
          omzetSekarang: 80000000,
          unitSebelumnya: 20,
          unitSekarang: 14,
        }],
      }, { minTurun: 0.15 });

      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].jenis, 'tren_kategori');
      assert.strictEqual(hasil[0].prioritas, 'tinggi');
      assert.ok(hasil[0].judul.includes('20%'), 'Penurunan dalam persen harus tampil');
      assert.ok(hasil[0].judul.includes('2026-02 ke 2026-03'), 'Periode pembanding harus tampil');
    });

    it('tidak menghasilkan rekomendasi bila penurunan di bawah batas', () => {
      const hasil = rekomendasiTrenKategori({
        bulan: '2026-03',
        bulanSebelumnya: '2026-02',
        kategori: [{
          kategori: 'Laptop',
          omzetSebelumnya: 100000000,
          omzetSekarang: 95000000,
          unitSebelumnya: 20,
          unitSekarang: 19,
        }],
      }, { minTurun: 0.15 });

      assert.deepStrictEqual(hasil, []);
    });

    it('mengabaikan kategori tanpa penjualan pada bulan sebelumnya', () => {
      const hasil = rekomendasiTrenKategori({
        bulan: '2026-03',
        bulanSebelumnya: '2026-02',
        kategori: [{
          kategori: 'RAM',
          omzetSebelumnya: 0,
          omzetSekarang: 5000000,
          unitSebelumnya: 0,
          unitSekarang: 10,
        }],
      }, { minTurun: 0.15 });

      assert.deepStrictEqual(hasil, []);
    });
  });

  describe('rekomendasiSlotLive()', () => {
    const slot = [
      { hari: 'Monday', jam_mulai: 19, jumlah_sesi: 8, rata_penjualan: 5000000, platform: { nama_platform: 'TikTok' } },
      { hari: 'Tuesday', jam_mulai: 20, jumlah_sesi: 6, rata_penjualan: 4000000, platform: { nama_platform: 'Shopee' } },
      { hari: 'Wednesday', jam_mulai: 10, jumlah_sesi: 5, rata_penjualan: 3000000, platform: null },
      { hari: 'Thursday', jam_mulai: 12, jumlah_sesi: 2, rata_penjualan: 9000000, platform: null },
    ];

    it('hanya memakai slot dengan jumlah sesi minimal', () => {
      const hasil = rekomendasiSlotLive({ slot, bundle: null }, { minSesi: 5, top: 3 });
      assert.strictEqual(hasil.length, 3);
      assert.ok(!hasil.some(r => r.judul.includes('Thursday')), 'Slot dengan sesi kurang tidak boleh dipakai');
      assert.strictEqual(hasil[0].prioritas, 'tinggi');
      assert.ok(hasil[0].judul.includes('TikTok'), 'Platform slot harus tampil');
    });

    it('menampilkan ajakan menambah data bila slot belum memenuhi syarat', () => {
      const hasil = rekomendasiSlotLive({
        slot: [{ hari: 'Monday', jam_mulai: 19, jumlah_sesi: 1, rata_penjualan: 1000, platform: null }],
        bundle: null,
      }, { minSesi: 5, top: 3 });

      assert.strictEqual(hasil.length, 1);
      assert.strictEqual(hasil[0].judul, 'Tambah Data Live');
      assert.strictEqual(hasil[0].prioritas, 'rendah');
    });

    it('menyertakan bundle dari aturan asosiasi pada aksi', () => {
      const hasil = rekomendasiSlotLive({ slot, bundle: 'Laptop ASUS, Tas Laptop' }, { minSesi: 5, top: 3 });
      assert.ok(hasil[0].deskripsi_aksi.includes('Laptop ASUS'), 'Bundle harus disebut pada aksi');
    });
  });
});
