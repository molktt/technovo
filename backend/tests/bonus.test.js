// Unit tests untuk bonus service
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getPeriode,
  filterKonfigurasiBerlaku,
  filterKonfigurasiMinPenjualan,
  pilihKonfigurasi,
  hitungJumlahBonus,
  prosesBonus,
} from '../src/services/bonus.service.js';

describe('getPeriode()', () => {
  it('harus mengembalikan format YYYY-MM dari string tanggal', () => {
    assert.strictEqual(getPeriode('2024-01-15'), '2024-01');
    assert.strictEqual(getPeriode('2024-12-31'), '2024-12');
  });

  it('harus mengembalikan format YYYY-MM dari Date object', () => {
    assert.strictEqual(getPeriode(new Date('2024-06-20')), '2024-06');
  });
});

describe('filterKonfigurasiBerlaku()', () => {
  const konfigurasi = [
    { id_konfigurasi: 1, status: 'aktif', berlaku_mulai: '2024-01-01', berlaku_sampai: '2024-06-30' },
    { id_konfigurasi: 2, status: 'aktif', berlaku_mulai: '2024-07-01', berlaku_sampai: null },
    { id_konfigurasi: 3, status: 'nonaktif', berlaku_mulai: '2024-01-01', berlaku_sampai: null },
    { id_konfigurasi: 4, status: 'aktif', berlaku_mulai: '2024-10-01', berlaku_sampai: '2024-12-31' },
  ];

  it('harus filter berdasarkan tanggal berlaku', () => {
    // 2024-03-15: yang aktif dan dalam range
    // - id 1: dalam range (2024-01-01 sd 2024-06-30)
    // - id 2: belum berlaku (2024-07-01)
    const result = filterKonfigurasiBerlaku(konfigurasi, '2024-03-15');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id_konfigurasi, 1);
  });

  it('harus include yang berlaku_sampai null pada tanggal valid', () => {
    // 2024-08-01: yang berlaku_sampai null
    const result = filterKonfigurasiBerlaku(konfigurasi, '2024-08-01');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id_konfigurasi, 2);
  });

  it('harus exclude yang berlaku_mulai di masa depan', () => {
    const result = filterKonfigurasiBerlaku(konfigurasi, '2024-06-15');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id_konfigurasi, 1);
  });

  it('harus exclude yang berlaku_sampai di masa lalu', () => {
    const result = filterKonfigurasiBerlaku(konfigurasi, '2024-08-01');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id_konfigurasi, 2);
  });

  it('harus exclude yang nonaktif', () => {
    // 2024-11-01: id 2 (berlaku_sampai null, aktif), id 4 (dalam range, aktif), id 3 (nonaktif)
    // Gunakan array terpisah untuk test ini
    const allKonfig = [
      { id_konfigurasi: 2, status: 'aktif', berlaku_mulai: '2024-07-01', berlaku_sampai: null },
      { id_konfigurasi: 3, status: 'nonaktif', berlaku_mulai: '2024-01-01', berlaku_sampai: null },
      { id_konfigurasi: 4, status: 'aktif', berlaku_mulai: '2024-10-01', berlaku_sampai: '2024-12-31' },
    ];
    const result = filterKonfigurasiBerlaku(allKonfig, '2024-11-01');
    assert.strictEqual(result.length, 2);
    assert.ok(result.find(k => k.id_konfigurasi === 2));
    assert.ok(result.find(k => k.id_konfigurasi === 4));
    assert.ok(!result.find(k => k.id_konfigurasi === 3));
  });

  it('harus include yang berlaku_sampai null (tidak terbatas)', () => {
    const result = filterKonfigurasiBerlaku(konfigurasi, '2025-01-01');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id_konfigurasi, 2);
  });

  it('harus include semua yang berlaku pada tanggal tersebut', () => {
    // 2024-11-01: id 2 (null) dan id 4 (10-01 sd 12-31)
    const allKonfig = [
      { id_konfigurasi: 2, status: 'aktif', berlaku_mulai: '2024-07-01', berlaku_sampai: null },
      { id_konfigurasi: 4, status: 'aktif', berlaku_mulai: '2024-10-01', berlaku_sampai: '2024-12-31' },
    ];
    const result = filterKonfigurasiBerlaku(allKonfig, '2024-11-01');
    assert.strictEqual(result.length, 2);
  });
});

describe('filterKonfigurasiMinPenjualan()', () => {
  const konfigurasi = [
    { id_konfigurasi: 1, min_penjualan: 10000000 },
    { id_konfigurasi: 2, min_penjualan: 50000000 },
    { id_konfigurasi: 3, min_penjualan: 25000000 },
    { id_konfigurasi: 4, min_penjualan: 100000000 },
  ];

  it('harus filter yang memenuhi min_penjualan', () => {
    const result = filterKonfigurasiMinPenjualan(konfigurasi, 30000000);
    assert.strictEqual(result.length, 2);
    assert.ok(result.find(k => k.id_konfigurasi === 1));
    assert.ok(result.find(k => k.id_konfigurasi === 3));
  });

  it('harus return kosong jika tidak ada yang memenuhi', () => {
    const result = filterKonfigurasiMinPenjualan(konfigurasi, 5000000);
    assert.strictEqual(result.length, 0);
  });

  it('harus include semua jika penjualan sangat besar', () => {
    const result = filterKonfigurasiMinPenjualan(konfigurasi, 200000000);
    assert.strictEqual(result.length, 4);
  });
});

describe('pilihKonfigurasi()', () => {
  it('harus pilih yang min_penjualan tertinggi', () => {
    const konfigurasi = [
      { id_konfigurasi: 1, nama_konfigurasi: 'Tier 1', tipe_bonus: 'persentase', nilai: 2, min_penjualan: 10000000, berlaku_mulai: '2024-01-01' },
      { id_konfigurasi: 2, nama_konfigurasi: 'Tier 2', tipe_bonus: 'persentase', nilai: 3, min_penjualan: 50000000, berlaku_mulai: '2024-01-01' },
      { id_konfigurasi: 3, nama_konfigurasi: 'Tier 3', tipe_bonus: 'persentase', nilai: 5, min_penjualan: 100000000, berlaku_mulai: '2024-01-01' },
    ];

    const result = pilihKonfigurasi(konfigurasi);
    assert.strictEqual(result.id_konfigurasi, 3);
    assert.strictEqual(result.nama_konfigurasi, 'Tier 3');
    assert.strictEqual(result.nilai, 5);
  });

  it('jika tie min_penjualan, pilih yang berlaku_mulai terbaru', () => {
    const konfigurasi = [
      { id_konfigurasi: 1, nama_konfigurasi: 'Lama', tipe_bonus: 'persentase', nilai: 3, min_penjualan: 50000000, berlaku_mulai: '2024-01-01' },
      { id_konfigurasi: 2, nama_konfigurasi: 'Baru', tipe_bonus: 'persentase', nilai: 4, min_penjualan: 50000000, berlaku_mulai: '2024-06-01' },
    ];

    const result = pilihKonfigurasi(konfigurasi);
    assert.strictEqual(result.id_konfigurasi, 2);
    assert.strictEqual(result.nama_konfigurasi, 'Baru');
  });

  it('harus return null jika array kosong', () => {
    const result = pilihKonfigurasi([]);
    assert.strictEqual(result, null);
  });
});

describe('hitungJumlahBonus()', () => {
  it('bonus persentase: total x nilai / 100', () => {
    const konfigurasi = { tipe_bonus: 'persentase', nilai: 2 };
    assert.strictEqual(hitungJumlahBonus(konfigurasi, 10000000), 200000);
    assert.strictEqual(hitungJumlahBonus(konfigurasi, 50000000), 1000000);
  });

  it('bonus nominal: nilai langsung', () => {
    const konfigurasi = { tipe_bonus: 'nominal', nilai: 500000 };
    assert.strictEqual(hitungJumlahBonus(konfigurasi, 10000000), 500000);
    assert.strictEqual(hitungJumlahBonus(konfigurasi, 50000000), 500000);
  });

  it('bonus null/undefined: return 0', () => {
    assert.strictEqual(hitungJumlahBonus(null, 10000000), 0);
    assert.strictEqual(hitungJumlahBonus(undefined, 10000000), 0);
  });

  it('pembulatan ke bilangan bulat', () => {
    const konfigurasi = { tipe_bonus: 'persentase', nilai: 3 };
    assert.strictEqual(hitungJumlahBonus(konfigurasi, 15000000), 450000);
  });
});

describe('prosesBonus() - integrated', () => {
  const semuaKonfigurasi = [
    { id_konfigurasi: 1, nama_konfigurasi: 'Tier 2%', tipe_bonus: 'persentase', nilai: 2, min_penjualan: 10000000, berlaku_mulai: '2024-01-01', berlaku_sampai: null, status: 'aktif' },
    { id_konfigurasi: 2, nama_konfigurasi: 'Tier 3%', tipe_bonus: 'persentase', nilai: 3, min_penjualan: 50000000, berlaku_mulai: '2024-01-01', berlaku_sampai: null, status: 'aktif' },
    { id_konfigurasi: 3, nama_konfigurasi: 'Nonaktif', tipe_bonus: 'persentase', nilai: 5, min_penjualan: 100000000, berlaku_mulai: '2024-01-01', berlaku_sampai: null, status: 'nonaktif' },
    { id_konfigurasi: 4, nama_konfigurasi: 'Future', tipe_bonus: 'persentase', nilai: 10, min_penjualan: 100000000, berlaku_mulai: '2025-01-01', berlaku_sampai: null, status: 'aktif' },
  ];

  it('harus proses bonus dengan 15jt penjualan', () => {
    const result = prosesBonus(semuaKonfigurasi, 15000000, '2024-06-15');

    assert.ok(result.konfigurasi);
    assert.strictEqual(result.konfigurasi.id_konfigurasi, 1);
    assert.strictEqual(result.konfigurasi.nama_konfigurasi, 'Tier 2%');
    assert.strictEqual(result.jumlah_bonus, 300000); // 15000000 * 2%
  });

  it('harus proses bonus dengan 60jt penjualan (pilih tier lebih tinggi)', () => {
    const result = prosesBonus(semuaKonfigurasi, 60000000, '2024-06-15');

    assert.ok(result.konfigurasi);
    assert.strictEqual(result.konfigurasi.id_konfigurasi, 2);
    assert.strictEqual(result.konfigurasi.nama_konfigurasi, 'Tier 3%');
    assert.strictEqual(result.jumlah_bonus, 1800000); // 60000000 * 3%
  });

  it('harus return null jika tidak ada yang memenuhi', () => {
    const result = prosesBonus(semuaKonfigurasi, 5000000, '2024-06-15');

    assert.strictEqual(result.konfigurasi, null);
    assert.strictEqual(result.jumlah_bonus, 0);
  });

  it('harus exclude yang tidak aktif', () => {
    const result = prosesBonus(semuaKonfigurasi, 150000000, '2024-06-15');

    assert.ok(result.konfigurasi);
    assert.notStrictEqual(result.konfigurasi.id_konfigurasi, 3); // Bukan yang nonaktif
    assert.strictEqual(result.konfigurasi.id_konfigurasi, 2);
  });

  it('harus exclude yang belum berlaku', () => {
    const result = prosesBonus(semuaKonfigurasi, 150000000, '2024-12-31');

    // Tidak ada yang memenuhi karena Tier 4 belum berlaku
    assert.ok(result.konfigurasi);
    assert.strictEqual(result.konfigurasi.id_konfigurasi, 2); // Tier 3%
  });
});
