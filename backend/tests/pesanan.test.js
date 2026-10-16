// Unit tests untuk pesanan service
import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import {
  TRANSISI_STATUS,
  STATUS_PESANAN,
  gabungItem,
  validasiTransisiStatus,
  generateNomorPesanan,
} from '../src/services/pesanan.service.js';

describe('TRANSISI_STATUS', () => {
  it('harus memiliki semua status pesanan', () => {
    STATUS_PESANAN.forEach(status => {
      assert.ok(TRANSISI_STATUS.hasOwnProperty(status), `Status ${status} harus ada di TRANSISI_STATUS`);
    });
  });

  it('status final (selesai, dibatalkan) tidak boleh memiliki transisi', () => {
    assert.deepStrictEqual(TRANSISI_STATUS.selesai, [], 'selesai harus final');
    assert.deepStrictEqual(TRANSISI_STATUS.dibatalkan, [], 'dibatalkan harus final');
  });

  it('status baru bisa transisi ke diproses atau dibatalkan', () => {
    assert.deepStrictEqual(TRANSISI_STATUS.baru, ['diproses', 'dibatalkan']);
  });

  it('status diproses bisa transisi ke dikirim atau dibatalkan', () => {
    assert.deepStrictEqual(TRANSISI_STATUS.diproses, ['dikirim', 'dibatalkan']);
  });

  it('status dikirim bisa transisi ke selesai atau dibatalkan', () => {
    assert.deepStrictEqual(TRANSISI_STATUS.dikirim, ['selesai', 'dibatalkan']);
  });
});

describe('gabungItem()', () => {
  it('harus menggabung item dengan id_produk yang sama', () => {
    const items = [
      { id_produk: 1, qty: 2, harga_satuan: 1000 },
      { id_produk: 2, qty: 3, harga_satuan: 2000 },
      { id_produk: 1, qty: 3, harga_satuan: 1000 }, // id_produk sama dengan item pertama
    ];

    const result = gabungItem(items);

    assert.strictEqual(result.length, 2, 'Harus ada 2 item setelah digabung');

    // Item 1 harus memiliki qty = 5 (2 + 3)
    const item1 = result.find(i => i.id_produk === 1);
    assert.ok(item1, 'Item dengan id_produk 1 harus ada');
    assert.strictEqual(item1.qty, 5, 'Qty item 1 harus 5');

    // Item 2 harus tetap qty = 3
    const item2 = result.find(i => i.id_produk === 2);
    assert.ok(item2, 'Item dengan id_produk 2 harus ada');
    assert.strictEqual(item2.qty, 3, 'Qty item 2 harus 3');
  });

  it('harus mengembalikan array kosong jika input kosong', () => {
    const result = gabungItem([]);
    assert.deepStrictEqual(result, []);
  });

  it('harus menangani array dengan satu item', () => {
    const items = [{ id_produk: 1, qty: 5, harga_satuan: 1000 }];
    const result = gabungItem(items);
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].qty, 5);
  });

  it('harus menggabung 3+ item dengan id_produk sama', () => {
    const items = [
      { id_produk: 1, qty: 1, harga_satuan: 1000 },
      { id_produk: 1, qty: 2, harga_satuan: 1000 },
      { id_produk: 1, qty: 3, harga_satuan: 1000 },
      { id_produk: 2, qty: 4, harga_satuan: 2000 },
    ];

    const result = gabungItem(items);

    assert.strictEqual(result.length, 2);
    const item1 = result.find(i => i.id_produk === 1);
    assert.strictEqual(item1.qty, 6, 'Total qty item 1 harus 6');
  });

  it('tidak mengubah item asli', () => {
    const items = [
      { id_produk: 1, qty: 2, harga_satuan: 1000 },
      { id_produk: 1, qty: 3, harga_satuan: 1000 },
    ];
    const itemsCopy = JSON.parse(JSON.stringify(items));
    gabungItem(items);

    assert.deepStrictEqual(items, itemsCopy, 'Array asli tidak boleh berubah');
  });
});

describe('validasiTransisiStatus()', () => {
  it('transisi valid: baru -> diproses', () => {
    const result = validasiTransisiStatus('baru', 'diproses');
    assert.strictEqual(result.valid, true);
    assert.deepStrictEqual(result.allowed, ['diproses', 'dibatalkan']);
  });

  it('transisi valid: baru -> dibatalkan', () => {
    const result = validasiTransisiStatus('baru', 'dibatalkan');
    assert.strictEqual(result.valid, true);
  });

  it('transisi valid: diproses -> dikirim', () => {
    const result = validasiTransisiStatus('diproses', 'dikirim');
    assert.strictEqual(result.valid, true);
  });

  it('transisi valid: dikirim -> selesai', () => {
    const result = validasiTransisiStatus('dikirim', 'selesai');
    assert.strictEqual(result.valid, true);
  });

  it('transisi tidak valid: baru -> dikirim', () => {
    const result = validasiTransisiStatus('baru', 'dikirim');
    assert.strictEqual(result.valid, false);
    assert.deepStrictEqual(result.allowed, ['diproses', 'dibatalkan']);
  });

  it('transisi tidak valid: baru -> selesai', () => {
    const result = validasiTransisiStatus('baru', 'selesai');
    assert.strictEqual(result.valid, false);
  });

  it('transisi tidak valid: diproses -> selesai', () => {
    const result = validasiTransisiStatus('diproses', 'selesai');
    assert.strictEqual(result.valid, false);
  });

  it('transisi tidak valid: selesai -> apapun', () => {
    const result = validasiTransisiStatus('selesai', 'diproses');
    assert.strictEqual(result.valid, false);
    assert.deepStrictEqual(result.allowed, []);
  });

  it('transisi tidak valid: dibatalkan -> apapun', () => {
    const result = validasiTransisiStatus('dibatalkan', 'diproses');
    assert.strictEqual(result.valid, false);
    assert.deepStrictEqual(result.allowed, []);
  });

  it('transisi tidak valid: status tidak dikenal', () => {
    const result = validasiTransisiStatus('tidak_ada', 'diproses');
    assert.strictEqual(result.valid, false);
    assert.deepStrictEqual(result.allowed, []);
  });
});

describe('generateNomorPesanan()', () => {
  it('harus menghasilkan format TCH-YYYYMMDD-XXXXXX', () => {
    const result = generateNomorPesanan();
    const regex = /^TCH-\d{8}-\d{6}$/;
    assert.ok(regex.test(result), `Nomor pesanan ${result} tidak sesuai format`);
  });

  it('harus menghasilkan nomor yang unik (random)', () => {
    const results = new Set();
    for (let i = 0; i < 100; i++) {
      results.add(generateNomorPesanan());
    }
    assert.ok(results.size > 90, 'Harus menghasilkan nomor yang mostly unik');
  });

  it('tanggal harus sesuai dengan tanggal sekarang', () => {
    const result = generateNomorPesanan();
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    assert.ok(result.startsWith(`TCH-${today}`), 'Tanggal harus sesuai dengan hari ini');
  });
});
