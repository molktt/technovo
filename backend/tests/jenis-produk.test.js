// Unit test untuk level jenis produk pada analisis Apriori
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  DAFTAR_LEVEL,
  daftarJenis,
  jenisDariNama,
  jenisProduk,
  jenisProdukLengkap,
  keLevelJenis,
  normalisasiSku,
  petaJenisProduk,
} from '../src/services/analisis/jenisProduk.js';
import { apriori, buildTidLists } from '../src/services/analisis/apriori.js';

describe('Jenis produk', () => {
  it('hanya menyediakan level produk dan jenis', () => {
    assert.deepStrictEqual(DAFTAR_LEVEL, ['produk', 'jenis']);
  });

  it('mengelompokkan seluruh varian laptop menjadi satu jenis Laptop', () => {
    assert.strictEqual(jenisProduk('PRD-001'), 'Laptop', 'Fujitsu Lifebook harus jadi Laptop');
    assert.strictEqual(jenisProduk('PRD-010'), 'Laptop', 'Lenovo ThinkPad T490 harus jadi Laptop');
    assert.strictEqual(jenisProduk('PRD-045'), 'Laptop', 'MacBook Pro harus jadi Laptop');
    assert.strictEqual(jenisProduk('PRD-060'), 'Laptop', 'Acer Aspire harus jadi Laptop');
  });

  it('memakai jenis menurut jenisnya untuk aksesoris', () => {
    assert.strictEqual(jenisProduk('PRD-061'), 'Mouse Kabel');
    assert.strictEqual(jenisProduk('PRD-065'), 'Mouse Bluetooth');
    assert.strictEqual(jenisProduk('PRD-075'), 'RAM');
    assert.strictEqual(jenisProduk('PRD-078'), 'SSD');
    assert.strictEqual(jenisProduk('PRD-085'), 'Headphone');
    assert.strictEqual(jenisProduk('PRD-091'), 'Keyboard Kabel RGB');
    assert.strictEqual(jenisProduk('PRD-097'), 'Printer');
    assert.strictEqual(jenisProduk('PRD-107'), 'Cooling Pad');
    assert.strictEqual(jenisProduk('PRD-116'), 'Mouse Pad');
  });

  it('memisahkan Chromebook dari Laptop', () => {
    assert.strictEqual(jenisProduk('PRD-015'), 'Chromebook');
    assert.strictEqual(jenisProduk('PRD-035'), 'Chromebook');
  });

  it('tidak sensitif pada spasi dan huruf besar kode SKU', () => {
    assert.strictEqual(normalisasiSku(' prd-061 '), 'PRD-061');
    assert.strictEqual(jenisProduk('prd-061'), 'Mouse Kabel');
  });

  it('mengembalikan null untuk SKU yang tidak dikenal', () => {
    assert.strictEqual(jenisProduk('PRD-999'), null);
    assert.strictEqual(jenisProduk(''), null);
  });

  it('memakai aturan cadangan dari nama produk bila SKU tidak ada di master', () => {
    assert.strictEqual(jenisDariNama('Mouse Wireless Baru'), 'Mouse Wireless');
    assert.strictEqual(jenisDariNama('SSD Portabel 1TB'), 'SSD');
    assert.strictEqual(jenisDariNama('ThinkPad T14 Gen 3'), 'Laptop');
    assert.strictEqual(jenisDariNama('Adaptor 90W'), 'Kabel Adaptor');
    assert.strictEqual(jenisDariNama('Produk Tidak Dikenal'), null);
  });

  it('memakai nama produk sebagai cadangan bila SKU tidak ada di master', () => {
    assert.strictEqual(jenisProdukLengkap('PRD-999', 'Logitech Mouse M185'), 'Mouse Kabel');
    assert.strictEqual(jenisProdukLengkap('PRD-061', 'Logitech B100'), 'Mouse Kabel');
  });

  it('membuat peta id produk ke jenis produk', () => {
    const peta = petaJenisProduk([
      { id_produk: 1, kode_sku: 'PRD-001', nama_produk: 'Fujitsu Lifebook A574 i5' },
      { id_produk: 2, kode_sku: 'PRD-061', nama_produk: 'Logitech B100' },
      { id_produk: 3, kode_sku: 'PRD-999', nama_produk: 'Mouse Wireless Baru' },
    ]);

    assert.strictEqual(peta.get(1), 'Laptop');
    assert.strictEqual(peta.get(2), 'Mouse Kabel');
    assert.strictEqual(peta.get(3), 'Mouse Wireless');
    assert.strictEqual(peta.size, 3);
  });

  it('mengubah item transaksi ke level jenis dan menghilangkan duplikat', () => {
    const peta = new Map([[1, 'Laptop'], [2, 'Mouse Kabel'], [3, 'Laptop']]);
    const hasil = keLevelJenis([
      { id_pesanan: 10, items: [1, 2, 3] },
      { id_pesanan: 11, items: [1] },
    ], peta);

    assert.strictEqual(hasil.length, 2);
    assert.deepStrictEqual(hasil[0].items.sort(), ['Laptop', 'Mouse Kabel']);
    assert.deepStrictEqual(hasil[1].items, ['Laptop']);
  });

  it('menyimpan daftar jenis yang dipakai', () => {
    const daftar = daftarJenis();
    assert.ok(daftar.includes('Laptop'));
    assert.ok(daftar.includes('Mouse Pad'));
    assert.strictEqual(daftar.length, new Set(daftar).size, 'Jenis tidak boleh duplikat');
  });
});

describe('Apriori pada level jenis', () => {
  const transaksi = [
    { id_pesanan: 1, items: ['Laptop', 'Mouse Kabel'] },
    { id_pesanan: 2, items: ['Laptop', 'Mouse Kabel'] },
    { id_pesanan: 3, items: ['Laptop', 'Mouse Kabel'] },
    { id_pesanan: 4, items: ['Laptop', 'Mouse Kabel'] },
    { id_pesanan: 5, items: ['Laptop', 'RAM'] },
    { id_pesanan: 6, items: ['Laptop', 'RAM'] },
    { id_pesanan: 7, items: ['Mouse Pad'] },
    { id_pesanan: 8, items: ['Mouse Pad'] },
    { id_pesanan: 9, items: ['Mouse Pad'] },
    { id_pesinan: 10, items: ['Printer'] },
  ];

  it('menghasilkan aturan antara nama jenis produk', () => {
    const { rules } = apriori(transaksi, {
      minSupport: 0.1,
      minConfidence: 0.1,
      minCount: 2,
    });

    assert.ok(rules.length > 0, 'Harus ada aturan yang dihasilkan');

    const aturanLaptopMouse = rules.find(
      r => r.antecedent.includes('Laptop') && r.consequent.includes('Mouse Kabel')
    );
    assert.ok(aturanLaptopMouse, 'Harus ada aturan Laptop -> Mouse Kabel');
    assert.strictEqual(aturanLaptopMouse.count, 4);
    assert.ok(aturanLaptopMouse.lift > 1, 'Lift aturan harus di atas 1');
  });

  it('menghitung dukungan dari transaksi yang memuat kedua jenis', () => {
    const { rules } = apriori(transaksi, {
      minSupport: 0.1,
      minConfidence: 0.1,
      minCount: 2,
    });

    const aturan = rules.find(r => r.antecedent.includes('Laptop') && r.consequent.includes('Mouse Kabel'));
    assert.strictEqual(aturan.support, 0.4, 'Support harus 4 dari 10 transaksi');
  });

  it('menyusun tid-list tanpa mengubah isi transaksi', () => {
    const tid = buildTidLists([{ id_pesanan: 1, items: ['RAM', 'Laptop'] }]);
    const isi = [...tid.get(1)];
    assert.strictEqual(isi.length, 2);
    assert.ok(isi.includes('Laptop') && isi.includes('RAM'));
  });
});
