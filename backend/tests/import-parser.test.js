// Unit tests untuk import parser
import { describe, it } from 'node:test';
import assert from 'node:assert';
import ExcelJS from 'exceljs';
import {
  normalisasiHeader,
  parseTanggal,
  parseJam,
  parseAngka,
  ALIAS_KOLOM,
  KOLOM_WAJIB,
  MAKSIMAL_BARIS,
  barisKeObjek,
  siapkanLaporanLive,
  bacaWorkbook,
} from '../src/services/import.parser.js';

describe('normalisasiHeader()', () => {
  it('harus normalisasi ke huruf kecil', () => {
    assert.strictEqual(normalisasiHeader('NAMA_PRODUK'), 'nama_produk');
    assert.strictEqual(normalisasiHeader('Nama Produk'), 'nama_produk');
  });

  it('harus konversi spasi dan tanda hubung ke underscore', () => {
    assert.strictEqual(normalisasiHeader('nama produk'), 'nama_produk');
    assert.strictEqual(normalisasiHeader('nama-produk'), 'nama_produk');
    assert.strictEqual(normalisasiHeader('nama produk-xyz'), 'nama_produk_xyz');
  });

  it('harus resolve alias kolom', () => {
    assert.strictEqual(normalisasiHeader('sku'), 'kode_sku');
    assert.strictEqual(normalisasiHeader('jumlah'), 'qty');
    assert.strictEqual(normalisasiHeader('pelanggan'), 'nama_pelanggan');
    assert.strictEqual(normalisasiHeader('customer'), 'nama_pelanggan');
  });

  it('harus handle empty/null input', () => {
    assert.strictEqual(normalisasiHeader(''), '');
    assert.strictEqual(normalisasiHeader(null), '');
    assert.strictEqual(normalisasiHeader(undefined), '');
  });
});

describe('parseTanggal()', () => {
  it('harus parse format YYYY-MM-DD', () => {
    assert.strictEqual(parseTanggal('2024-01-15'), '2024-01-15');
    assert.strictEqual(parseTanggal('2024-12-31'), '2024-12-31');
  });

  it('harus parse format YYYY-MM-DD HH:MM:SS', () => {
    assert.strictEqual(parseTanggal('2024-01-15 10:30:00'), '2024-01-15');
  });

  it('harus parse format DD/MM/YYYY', () => {
    assert.strictEqual(parseTanggal('15/01/2024'), '2024-01-15');
    assert.strictEqual(parseTanggal('31-12-2024'), '2024-12-31');
  });

  it('harus parse Excel serial date', () => {
    // Excel serial 45291 = 2024-01-01
    assert.strictEqual(parseTanggal(45291), '2024-01-01');
    // Excel serial 44926 = 2023-01-01
    assert.strictEqual(parseTanggal(44926), '2023-01-01');
  });

  it('harus parse Date object', () => {
    const date = new Date('2024-06-15');
    assert.strictEqual(parseTanggal(date), '2024-06-15');
  });

  it('harus return null untuk format tidak valid', () => {
    assert.strictEqual(parseTanggal('invalid'), null);
    assert.strictEqual(parseTanggal(''), null);
    assert.strictEqual(parseTanggal(null), null);
  });
});

describe('parseJam()', () => {
  it('harus parse format HH:MM', () => {
    assert.strictEqual(parseJam('10:30'), '10:30');
    assert.strictEqual(parseJam('9:5'), '09:05');
  });

  it('harus parse format HH:MM:SS', () => {
    assert.strictEqual(parseJam('10:30:45'), '10:30');
  });

  it('harus parse format Indonesia HH.MM', () => {
    assert.strictEqual(parseJam('10.30'), '10:30');
    assert.strictEqual(parseJam('9.05'), '09:05');
  });

  it('harus parse pecahan hari Excel', () => {
    // 0.5 = 12:00
    assert.strictEqual(parseJam(0.5), '12:00');
    // 0.25 = 06:00
    assert.strictEqual(parseJam(0.25), '06:00');
    // 0.75 = 18:00
    assert.strictEqual(parseJam(0.75), '18:00');
  });

  it('harus return null untuk format tidak valid', () => {
    assert.strictEqual(parseJam('invalid'), null);
    assert.strictEqual(parseJam(''), null);
    assert.strictEqual(parseJam(null), null);
  });
});

describe('parseAngka()', () => {
  it('harus parse angka biasa', () => {
    assert.strictEqual(parseAngka(100), 100);
    assert.strictEqual(parseAngka(1234.56), 1234.56);
  });

  it('harus parse string angka biasa', () => {
    assert.strictEqual(parseAngka('100'), 100);
    assert.strictEqual(parseAngka('1234.56'), 1234.56);
  });

  it('harus parse format Indonesia (titik ribuan, koma desimal)', () => {
    assert.strictEqual(parseAngka('1.234.567'), 1234567);
    assert.strictEqual(parseAngka('1.234.567,89'), 1234567.89);
    assert.strictEqual(parseAngka('Rp 1.500.000'), 1500000);
  });

  it('harus parse format English (koma ribuan, titik desimal)', () => {
    assert.strictEqual(parseAngka('1,234,567'), 1234567);
    assert.strictEqual(parseAngka('1,234.56'), 1234.56);
  });

  it('harus return null untuk input tidak valid', () => {
    assert.strictEqual(parseAngka(''), null);
    assert.strictEqual(parseAngka('abc'), null);
    assert.strictEqual(parseAngka(null), null);
  });
});

describe('barisKeObjek()', () => {
  it('harus konversi array ke objek', () => {
    const headers = ['nama', 'qty', 'harga'];
    const row = ['Produk A', 5, 100000];
    const result = barisKeObjek(headers, row);

    assert.deepStrictEqual(result, {
      nama: 'Produk A',
      qty: 5,
      harga: 100000,
    });
  });

  it('harus handle panjang berbeda', () => {
    const headers = ['nama', 'qty', 'harga'];
    const row = ['Produk A', 5];
    const result = barisKeObjek(headers, row);

    // Row with fewer items should only have keys for available items
    assert.strictEqual(result.nama, 'Produk A');
    assert.strictEqual(result.qty, 5);
    assert.strictEqual(result.harga, undefined);
  });
});

describe('siapkanLaporanLive()', () => {
  const sesi = { tanggal: '2026-10-23', jam_mulai: '10:00', jam_selesai: '12:00', nama_platform: 'Shopee', views: 100, likes: 5, comments: 2, shares: 1, produk_terjual: 0, total_penjualan: 0 };

  it('menerima laporan tanpa rincian produk dan mempertahankan metrik sesi', () => {
    const { data, errors } = siapkanLaporanLive([{ ...sesi, qty_produk: 0, peak_viewers: 25, product_clicks: 8, total_orders: 0, catatan: 'Performa baik' }]);
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(data.length, 1);
    assert.strictEqual(data[0].nama_produk, null);
    assert.strictEqual(data[0].qty_produk, null);
    assert.strictEqual(data[0].produk_terjual, 0);
    assert.strictEqual(data[0].total_penjualan, 0);
    assert.strictEqual(data[0].peak_viewers, 25);
    assert.strictEqual(data[0].product_clicks, 8);
    assert.strictEqual(data[0].catatan, 'Performa baik');
  });

  it('memvalidasi dan menerima rincian saat ada satu produk terjual', () => {
    const { data, errors } = siapkanLaporanLive([{ ...sesi, produk_terjual: 2, total_penjualan: 20000, nama_produk: 'Produk A', qty_produk: 2, harga_jual_produk: 10000 }]);
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(data[0].qty_produk, 2);
  });

  it('menerima beberapa baris produk untuk satu sesi', () => {
    const { data, errors } = siapkanLaporanLive([
      { ...sesi, produk_terjual: 3, total_penjualan: 35000, nama_produk: 'Produk A', qty_produk: 2, harga_jual_produk: 10000 },
      { ...sesi, produk_terjual: 3, total_penjualan: 35000, nama_produk: 'Produk B', qty_produk: 1, harga_jual_produk: 15000 },
    ]);
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(data.length, 2);
  });

  it('tetap mewajibkan nama dan qty valid jika terdapat data penjualan', () => {
    const { errors } = siapkanLaporanLive([{ ...sesi, produk_terjual: 1, total_penjualan: 10, nama_produk: '', qty_produk: 1, harga_jual_produk: 10 }]);
    assert.match(errors[0].pesan, /nama_produk wajib diisi/);
  });

  it('memproses Excel tanpa produk, dengan satu produk, dan beberapa produk', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Laporan Live');
    sheet.addRow(['tanggal', 'jam_mulai', 'jam_selesai', 'nama_platform', 'judul', 'views', 'likes', 'comments', 'shares', 'total_produk', 'total_penjualan', 'nama_produk', 'qty_produk', 'harga_jual']);
    sheet.addRow(['2026-10-23', '10:00', '12:00', 'Shopee', 'Tanpa penjualan', 100, 5, 2, 1, 0, 0, '', 0, '']);
    sheet.addRow(['2026-10-24', '10:00', '12:00', 'Shopee', 'Satu produk', 100, 5, 2, 1, 1, 10000, 'Produk A', 1, 10000]);
    sheet.addRow(['2026-10-25', '10:00', '12:00', 'Shopee', 'Beberapa produk', 100, 5, 2, 1, 3, 35000, 'Produk A', 2, 10000]);
    sheet.addRow(['2026-10-25', '10:00', '12:00', 'Shopee', 'Beberapa produk', 100, 5, 2, 1, 3, 35000, 'Produk B', 1, 15000]);

    const excel = Buffer.from(await workbook.xlsx.writeBuffer());
    const parsed = await bacaWorkbook(excel, { jenis: 'laporan-live' });
    assert.deepStrictEqual(parsed.errors, []);
    const { data, errors } = siapkanLaporanLive(parsed.rows.map(row => barisKeObjek(parsed.headers, row)));
    assert.deepStrictEqual(errors, []);
    assert.strictEqual(data.length, 4);
    assert.strictEqual(data[0].produk_terjual, 0);
    assert.strictEqual(data[0].total_penjualan, 0);
    assert.strictEqual(data[0].nama_produk, null);
    assert.strictEqual(data[1].qty_produk, 1);
    assert.strictEqual(data[2].nama_produk, 'Produk A');
    assert.strictEqual(data[3].nama_produk, 'Produk B');
  });
});

describe('Konstanta', () => {
  it('harus memiliki alias kolom yang lengkap', () => {
    assert.ok(ALIAS_KOLOM['sku']);
    assert.ok(ALIAS_KOLOM['qty']);
    assert.ok(ALIAS_KOLOM['jumlah']);
    assert.ok(ALIAS_KOLOM['customer']); // alias untuk nama_pelanggan
    assert.ok(ALIAS_KOLOM['tanggal']);
    assert.ok(ALIAS_KOLOM['shares']);
  });

  it('harus memiliki kolom wajib untuk pesanan', () => {
    const wajib = KOLOM_WAJIB['pesanan'];
    assert.ok(wajib.includes('no_pesanan'));
    assert.ok(wajib.includes('tanggal_pesanan'));
    assert.ok(wajib.includes('nama_pelanggan'));
    assert.ok(wajib.includes('nama_platform'));
    assert.ok(wajib.includes('kode_sku'));
    assert.ok(wajib.includes('qty'));
  });

  it('harus memiliki kolom wajib untuk laporan-live', () => {
    const wajib = KOLOM_WAJIB['laporan-live'];
    assert.ok(wajib.includes('tanggal'));
    assert.ok(wajib.includes('jam_mulai'));
    assert.ok(wajib.includes('nama_platform'));
    assert.ok(wajib.includes('views'));
    assert.ok(wajib.includes('total_penjualan'));
  });

  it('harus memiliki batas maksimal baris', () => {
    assert.strictEqual(MAKSIMAL_BARIS, 20000);
  });
});

describe('Template Generation', () => {
  it('harus bisa generate template pesanan', async () => {
    const { buatTemplate } = await import('../src/services/import.parser.js');
    const buffer = await buatTemplate('pesanan');

    assert.ok(buffer instanceof Buffer);
    assert.ok(buffer.length > 0);
  });

  it('harus bisa generate template laporan-live', async () => {
    const { buatTemplate } = await import('../src/services/import.parser.js');
    const buffer = await buatTemplate('laporan-live');

    assert.ok(buffer instanceof Buffer);
    assert.ok(buffer.length > 0);
  });
});
