import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ambilTeratas,
  bagianPersen,
  daftarMingguRentang,
  hariSejak,
  hitungGrowth,
  keTanggal,
  keTanggalLokal,
  labelPerlamatan,
  rentangBulan,
  rentangSebelumnya,
  validasiPeriodeTanggal,
} from '../src/services/analisis/penjualan.helpers.js';

describe('Helper analisis penjualan', () => {
  describe('keTanggal', () => {
    it('mengubah tanggal UTC menjadi YYYY-MM-DD', () => {
      assert.equal(keTanggal(new Date('2026-03-04T00:00:00Z')), '2026-03-04');
    });
  });

  describe('keTanggalLokal', () => {
    it('mengubah tanggal lokal menjadi YYYY-MM-DD', () => {
      const d = new Date(2026, 0, 15);
      assert.equal(keTanggalLokal(d), '2026-01-15');
    });
  });

  describe('rentangSebelumnya', () => {
    it('mengembalikan null saat periode kosong', () => {
      assert.deepEqual(rentangSebelumnya(null, null), { dari: null, sampai: null });
    });

    it('menghitung periode sebelumnya dengan panjang yang sama', () => {
      // Periode 2026-01-01 s/d 2026-01-31 (31 hari) -> 2025-12-01 s/d 2025-12-31
      assert.deepEqual(rentangSebelumnya('2026-01-01', '2026-01-31'), {
        dari: '2025-12-01',
        sampai: '2025-12-31',
      });
    });

    it('tidak melewati batas bulan saat periode pendek', () => {
      assert.deepEqual(rentangSebelumnya('2026-01-10', '2026-01-16'), {
        dari: '2026-01-03',
        sampai: '2026-01-09',
      });
    });
  });

  describe('rentangBulan', () => {
    it('menghitung rentang N bulan terakhir', () => {
      const rentang = rentangBulan(7);
      assert.ok(rentang.dari <= rentang.sampai);
      assert.match(rentang.dari, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(rentang.sampai, /^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe('daftarMingguRentang', () => {
    it('mengembalikan daftar kosong saat periode tidak lengkap', () => {
      assert.deepEqual(daftarMingguRentang(null, null), []);
      assert.deepEqual(daftarMingguRentang('2026-01-01', null), []);
    });

    it('mengembalikan daftar kosong saat tanggal awal melewati tanggal akhir', () => {
      assert.deepEqual(daftarMingguRentang('2026-02-01', '2026-01-01'), []);
    });

    it('membagi rentang tepat satu minggu per potongan', () => {
      const minggu = daftarMingguRentang('2026-01-01', '2026-01-14');
      assert.equal(minggu.length, 2);
      assert.deepEqual(minggu[0], {
        minggu_ke: 1,
        tanggal_mulai: '2026-01-01',
        tanggal_selesai: '2026-01-07',
      });
      assert.deepEqual(minggu[1], {
        minggu_ke: 2,
        tanggal_mulai: '2026-01-08',
        tanggal_selesai: '2026-01-14',
      });
    });

    it('menghasilkan minggu terakhir lebih pendek bila rentang tidak habis dibagi', () => {
      const minggu = daftarMingguRentang('2026-01-01', '2026-01-10');
      assert.equal(minggu.length, 2);
      assert.equal(minggu[1].tanggal_mulai, '2026-01-08');
      assert.equal(minggu[1].tanggal_selesai, '2026-01-10');
    });
  });

  describe('validasiPeriodeTanggal', () => {
    it('menerima periode kosong sebagai tanpa batas', () => {
      assert.deepEqual(validasiPeriodeTanggal({}), {
        ok: true,
        dari: null,
        sampai: null,
        message: null,
      });
    });

    it('menerima rentang tanggal yang benar', () => {
      assert.deepEqual(validasiPeriodeTanggal({ dari: '2026-01-01', sampai: '2026-01-31' }), {
        ok: true,
        dari: '2026-01-01',
        sampai: '2026-01-31',
        message: null,
      });
    });

    it('menolak tanggal yang tidak berpasangan', () => {
      const hasil = validasiPeriodeTanggal({ dari: '2026-01-01' });
      assert.equal(hasil.ok, false);
      assert.match(hasil.message, /diisi bersamaan/);
    });

    it('menolak format tanggal yang salah', () => {
      const hasil = validasiPeriodeTanggal({ dari: '01-01-2026', sampai: '2026-01-31' });
      assert.equal(hasil.ok, false);
      assert.match(hasil.message, /YYYY-MM-DD/);
    });

    it('menolak rentang yang terbalik', () => {
      const hasil = validasiPeriodeTanggal({ dari: '2026-02-01', sampai: '2026-01-31' });
      assert.equal(hasil.ok, false);
      assert.match(hasil.message, /tidak boleh melewati/);
    });
  });

  describe('hitungGrowth', () => {
    it('menghitung persentase pertumbuhan', () => {
      assert.equal(hitungGrowth(150, 100), 50);
    });

    it('mengembalikan null saat nilai sebelumnya nol', () => {
      assert.equal(hitungGrowth(150, 0), null);
    });

    it('menghasilkan nilai negatif saat penjualan turun', () => {
      assert.equal(hitungGrowth(80, 100), -20);
    });
  });

  describe('hariSejak', () => {
    it('menghitung selisih hari', () => {
      assert.equal(hariSejak('2026-01-01', '2026-01-31'), 30);
    });

    it('menerima timestamp dari database', () => {
      assert.equal(hariSejak('2026-01-01 08:30:00', '2026-01-31'), 30);
    });

    it('mengembalikan null saat tidak ada penjualan', () => {
      assert.equal(hariSejak(null, '2026-01-31'), null);
    });
  });

  describe('labelPerlamatan', () => {
    it('menandai kritis setelah 120 hari tanpa penjualan', () => {
      assert.equal(labelPerlamatan(150), 'Kritis');
    });

    it('menandai perhatian bila kurang dari 120 hari', () => {
      assert.equal(labelPerlamatan(30), 'Perhatian');
    });

    it('menandai kritis bila tidak pernah terjual', () => {
      assert.equal(labelPerlamatan(null), 'Kritis');
    });
  });

  describe('bagianPersen', () => {
    it('menghitung bagian persen', () => {
      assert.equal(bagianPersen(25, 100), 25);
    });

    it('mengembalikan nol saat total kosong', () => {
      assert.equal(bagianPersen(25, 0), 0);
    });
  });

  describe('ambilTeratas', () => {
    it('mengambil label dengan nilai terbesar', () => {
      assert.equal(
        ambilTeratas([{ label: 'Shopee', nilai: 10 }, { label: 'Tokopedia', nilai: 25 }]),
        'Tokopedia',
      );
    });

    it('mengembalikan string kosong saat daftar kosong', () => {
      assert.equal(ambilTeratas([]), '');
    });
  });
});
