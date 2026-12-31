// Unit test untuk perbaikan Apriori, RFM, dan rekomendasi
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  apriori,
  buildTidLists,
  filterRulesBySegment,
  normalisasiParameter,
} from '../src/services/analisis/apriori.js';
import { hitungRFM, tentukanSegmen } from '../src/services/analisis/rfm.js';
import { generateRekomendasi } from '../src/services/analisis/rekomendasi.js';

/**
 * Transaksi contoh: 10 transaksi dengan pola beli bersama yang kuat
 * (produk 1 dan 2 sering dibeli bersamaan, lebih sering dari kebetulan)
 * @returns {Object[]}
 */
function buatTransaksi() {
  return [
    { id_pesanan: 1, items: [1, 2] },
    { id_pesanan: 2, items: [1, 2] },
    { id_pesanan: 3, items: [1, 2] },
    { id_pesanan: 4, items: [1, 2] },
    { id_pesanan: 5, items: [1, 3] },
    { id_pesanan: 6, items: [1, 3] },
    { id_pesanan: 7, items: [2, 4] },
    { id_pesanan: 8, items: [3] },
    { id_pesanan: 9, items: [4] },
    { id_pesanan: 10, items: [4] },
  ];
}

describe('Apriori', () => {
  describe('normalisasiParameter()', () => {
    it('memakai nilai bawaan saat parameter di luar rentang', () => {
      const p = normalisasiParameter({ minSupport: 5, minConfidence: -1, minCount: 0 });
      assert.strictEqual(p.minSupport, 0.02);
      assert.strictEqual(p.minConfidence, 0.3);
      assert.strictEqual(p.minCount, 2);
    });

    it('memakai nilai yang dikirim pemanggil bila valid', () => {
      const p = normalisasiParameter({ minSupport: 0.001, minConfidence: 0.8, minCount: 5 });
      assert.strictEqual(p.minSupport, 0.001);
      assert.strictEqual(p.minConfidence, 0.8);
      assert.strictEqual(p.minCount, 5);
    });
  });

  describe('apriori()', () => {
    it('hanya menyimpan aturan dengan lift di atas 1', () => {
      const { rules } = apriori(buatTransaksi(), {
        minSupport: 0.01,
        minConfidence: 0.1,
        minCount: 2,
      });

      assert.ok(rules.length > 0, 'Harus ada aturan yang dihasilkan');
      for (const rule of rules) {
        assert.ok(rule.lift > 1, `Aturan dengan lift ${rule.lift} tidak boleh disimpan`);
      }
    });

    it('tidak menghasilkan aturan bila seluruh lift di bawah 1', () => {
      // Transaksi tanpa pola asosiasi kuat: setiap item unik
      const transaksi = [];
      for (let i = 1; i <= 6; i++) {
        transaksi.push({ id_pesanan: i, items: [i] });
      }

      const { rules } = apriori(transaksi, { minSupport: 0.01, minConfidence: 0.1, minCount: 1 });
      assert.strictEqual(rules.length, 0, 'Tidak boleh ada aturan tanpa lift di atas 1');
    });

    it('menyimpan jumlah transaksi minimal pada statistik', () => {
      const { stats } = apriori(buatTransaksi(), {
        minSupport: 0.01,
        minConfidence: 0.5,
        minCount: 4,
      });

      // minSupportAbs = max(minCount, ceil(minSupport * totalTransaksi))
      assert.strictEqual(stats.minSupportAbs, 4);
      assert.strictEqual(stats.totalTransactions, 10);
    });
  });

  describe('filterRulesBySegment()', () => {
    it('menghitung ulang count, support, confidence, dan lift dari transaksi segmen', () => {
      // Aturan global: 1 dan 2 muncul bersama 8 dari 10 transaksi
      const global = [{
        antecedent: [1],
        consequent: [2],
        count: 8,
        support: 0.8,
        confidence: 0.8,
        lift: 1.0,
      }];

      // Transaksi segmen: 1 dan 2 hanya muncul bersama 3 dari 4 transaksi
      const segmen = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [1, 2] },
        { id_pesanan: 3, items: [1, 2] },
        { id_pesanan: 4, items: [3] },
      ];

      const hasil = filterRulesBySegment(global, buildTidLists(segmen), {
        minSupport: 0.01,
        minConfidence: 0.5,
        minCount: 2,
      });

      assert.strictEqual(hasil.length, 1, 'Harus ada satu aturan yang lolos');

      const rule = hasil[0];
      assert.strictEqual(rule.count, 3, 'Jumlah transaksi A∪B harus dihitung ulang dari segmen');
      assert.strictEqual(rule.support, 0.75, 'Support harus dihitung ulang dari segmen');
      // confidence = support(A∪B) / support(A) = 3/3
      assert.strictEqual(rule.confidence, 1);
      // consequent 2 muncul di 3 dari 4 transaksi => support = 0.75, lift = 1/0.75
      assert.ok(Math.abs(rule.lift - 1 / 0.75) < 1e-9, `Lift harus dihitung ulang, dapat ${rule.lift}`);
    });

    it('membuang aturan bila jumlah transaksi A∪B di bawah batas minimum', () => {
      const global = [{
        antecedent: [1],
        consequent: [2],
        count: 8,
        support: 0.8,
        confidence: 0.8,
        lift: 2,
      }];

      // Hanya 1 transaksi memuat A∪B, batas minimum 2
      const segmen = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [1] },
        { id_pesanan: 3, items: [2] },
      ];

      const hasil = filterRulesBySegment(global, buildTidLists(segmen), {
        minSupport: 0.01,
        minConfidence: 0.5,
        minCount: 2,
      });

      assert.strictEqual(hasil.length, 0, 'Aturan harus dibuang karena A∪B di bawah batas minimum');
    });

    it('membuang aturan dengan confidence di bawah batas segmen', () => {
      const global = [{
        antecedent: [1],
        consequent: [2],
        count: 2,
        support: 0.5,
        confidence: 0.5,
        lift: 1.5,
      }];

      // Di segmen: 1 muncul 4 kali, 2 hanya 1 kali bersamaan
      const segmen = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [1] },
        { id_pesanan: 3, items: [1] },
        { id_pesanan: 4, items: [1] },
      ];

      const hasil = filterRulesBySegment(global, buildTidLists(segmen), {
        minSupport: 0.01,
        minConfidence: 0.5,
        minCount: 1,
      });

      assert.strictEqual(hasil.length, 0, 'Aturan harus dibuang karena confidence segmen rendah');
    });

    it('membuang aturan dengan lift di bawah 1 pada segmen', () => {
      const global = [{
        antecedent: [1],
        consequent: [2],
        count: 2,
        support: 0.5,
        confidence: 0.5,
        lift: 2,
      }];

      // Di segmen: 2 muncul lebih sering dari pada 1 sehingga lift < 1
      const segmen = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [2] },
        { id_pesanan: 3, items: [2] },
        { id_pesanan: 4, items: [2] },
      ];

      const hasil = filterRulesBySegment(global, buildTidLists(segmen), {
        minSupport: 0.01,
        minConfidence: 0.1,
        minCount: 1,
      });

      assert.strictEqual(hasil.length, 0, 'Aturan dengan lift di bawah 1 harus dibuang');
    });
  });
});

describe('RFM', () => {
  it('tidak menghitung pesanan batal atau retur', () => {
    const transaksi = [
      { id_pelanggan: 1, id_pesanan: 1, tanggal: '2026-01-01', total_harga: 100000 },
      { id_pelanggan: 1, id_pesanan: 2, tanggal: '2026-01-05', total_harga: 100000, status: 'dibatalkan' },
      { id_pelanggan: 1, id_pesanan: 3, tanggal: '2026-01-08', total_harga: 100000, status: 'retur' },
    ];

    const hasil = hitungRFM(transaksi, '2026-01-10');
    assert.strictEqual(hasil.pelanggan[0].frequency, 1, 'Pesanan batal dan retur tidak boleh dihitung');
    assert.strictEqual(hasil.pelanggan[0].monetary, 100000);
  });

  it('menghitung satu baris per pesanan saja', () => {
    const transaksi = [
      { id_pelanggan: 1, id_pesanan: 1, tanggal: '2026-01-01', total_harga: 150000 },
      { id_pelanggan: 1, id_pesanan: 1, tanggal: '2026-01-01', total_harga: 150000 },
    ];

    const hasil = hitungRFM(transaksi, '2026-01-10');
    assert.strictEqual(hasil.pelanggan[0].frequency, 1);
    assert.strictEqual(hasil.pelanggan[0].monetary, 150000);
    assert.strictEqual(hasil.stats.total_transaksi, 1);
  });

  it('menormalkan total_harga yang bukan angka', () => {
    const transaksi = [
      { id_pelanggan: 1, id_pesanan: 1, tanggal: '2026-01-01', total_harga: '150000' },
      { id_pelanggan: 1, id_pesanan: 2, tanggal: '2026-01-02', total_harga: null },
    ];

    const hasil = hitungRFM(transaksi, '2026-01-10');
    assert.strictEqual(hasil.pelanggan[0].monetary, 150000);
  });

  it('Potential Loyalist adalah pelanggan baru saja belanja dengan nilai belum tinggi', () => {
    // R tinggi, frekuensi lebih dari 1, frekuensi dan nilai belum tinggi
    assert.strictEqual(tentukanSegmen(5, 2, 2, 3), 'Potential Loyalist');
    // Satu transaksi saja tetap New Customers
    assert.strictEqual(tentukanSegmen(5, 1, 1, 1), 'New Customers');
  });
});

describe('Rekomendasi', () => {
  const produkNames = new Map([
    ['1', 'Laptop ASUS'],
    ['2', 'Tas Laptop'],
  ]);

  const ringkasanSegmen = {
    Champions: { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 1000000 },
    'Loyal Customers': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 800000 },
    'Potential Loyalist': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 600000 },
    'Need Attention': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 500000 },
    'At Risk': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 400000 },
    'Lost Customers': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 200000 },
    'New Customers': { jumlah_pelanggan: 10, total_transaksi: 20, rata_monetary: 300000 },
  };

  it('memberi prioritas tinggi pada Champions dan At Risk, sisanya sedang', () => {
    const hasil = generateRekomendasi(
      { segmenRules: {} },
      { rules: [], produkNames, ringkasanSegmen, minCount: 2 }
    );

    const targeting = hasil.filter(r => r.jenis === 'targeting_segmen');
    const prioritas = (nama) => targeting.find(r => r.segmen_target === nama)?.prioritas;

    assert.strictEqual(prioritas('Champions'), 'tinggi');
    assert.strictEqual(prioritas('At Risk'), 'tinggi');
    assert.strictEqual(prioritas('Loyal Customers'), 'sedang');
    assert.strictEqual(prioritas('Potential Loyalist'), 'sedang');
    assert.strictEqual(prioritas('Need Attention'), 'sedang');
    assert.strictEqual(prioritas('Lost Customers'), 'sedang');
    assert.strictEqual(prioritas('New Customers'), 'sedang');
  });

  it('menggabungkan aksi aturan produk dengan aksi strategi segmen pada personalisasi', () => {
    const rules = [
      { antecedent: [1], consequent: [2], lift: 2.5, confidence: 0.6, count: 30 },
    ];

    const hasil = generateRekomendasi(
      { segmenRules: { Champions: rules } },
      { rules: [], produkNames, ringkasanSegmen, minCount: 2 }
    );

    const personalisasi = hasil.filter(r => r.jenis === 'personalisasi');
    assert.strictEqual(personalisasi.length, 1);

    const aksi = personalisasi[0].deskripsi_aksi;
    assert.ok(aksi.includes('Laptop ASUS'), 'Harus memuat aksi dari aturan produk');
    assert.ok(aksi.includes('keuntungan eksklusif'), 'Harus memuat aksi dari strategi segmen');
  });

  it('tidak memakai aturan dengan lift di bawah 1 untuk jadwal live dan prioritas stok', () => {
    const rules = [
      { antecedent: [1], consequent: [2], lift: 0.8, confidence: 0.6, count: 30 },
    ];

    const hasil = generateRekomendasi(
      { segmenRules: {} },
      {
        rules,
        produkNames,
        ringkasanSegmen,
        performaLive: [
          { hari: 'Monday', jam_mulai: 19, nama_platform: 'TikTok', jumlah_sesi: 3, rata_penjualan: 1000000 },
        ],
        stokRendah: [{ id_produk: 1, nama_produk: 'Laptop ASUS', stok: 0, stok_minimum: 5 }],
        minCount: 2,
      }
    );

    const waktu = hasil.find(r => r.jenis === 'waktu_platform');
    assert.ok(!waktu.judul.includes('Bundle'), 'Bundle dengan lift di bawah 1 tidak boleh dipakai');

    const stok = hasil.filter(r => r.jenis === 'prioritas_stok');
    assert.strictEqual(stok.length, 1);
    assert.ok(stok[0].judul.includes('Pastikan Stok Terjaga'), 'Prioritas stok tanpa aturan lift di atas 1');
  });

  it('menampilkan nama produk pada bundle jadwal live', () => {
    const rules = [
      { antecedent: [1], consequent: [2], lift: 2.5, confidence: 0.6, count: 30 },
    ];

    const hasil = generateRekomendasi(
      { segmenRules: {} },
      {
        rules,
        produkNames,
        ringkasanSegmen,
        slotLive: [
          { hari: 'Monday', jam_mulai: 19, jumlah_sesi: 6, rata_penjualan: 1000000, platform: { nama_platform: 'TikTok' } },
        ],
        minCount: 2,
      }
    );

    const waktu = hasil.find(r => r.jenis === 'waktu_platform');
    assert.ok(waktu.judul.includes('Slot 1'), 'Slot live terbaik harus ditampilkan');
    assert.ok(
      waktu.deskripsi_aksi.includes('Laptop ASUS') && waktu.deskripsi_aksi.includes('Tas Laptop'),
      'Bundle harus memakai nama produk'
    );
    assert.ok(!waktu.deskripsi_aksi.includes('Produk 1'), 'Bundle tidak boleh memakai "Produk {id}"');
  });

  it('menghapus karakter asing pada judul live', () => {
    const hasil = generateRekomendasi(
      { segmenRules: {} },
      {
        rules: [],
        produkNames,
        ringkasanSegmen,
        performaLive: [{ hari: 'Monday', jam_mulai: 19, nama_platform: 'TikTok', jumlah_sesi: 1, rata_penjualan: 1000000 }],
        minCount: 2,
      }
    );

    const waktu = hasil.find(r => r.jenis === 'waktu_platform');
    assert.strictEqual(waktu.judul, 'Tambah Data Live');
  });
});
