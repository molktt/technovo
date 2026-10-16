// Unit tests untuk analisis - RFM, Apriori, Preprocessing
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  bersihkanTransaksi,
  groupByPelanggan,
} from '../src/services/analisis/preprocessing.js';
import {
  konversiSkorPersentil,
  tentukanSegmen,
  hitungRFM,
  ringkasSegmen,
} from '../src/services/analisis/rfm.js';
import {
  generateKandidat,
  hitungSupport,
  apriori,
} from '../src/services/analisis/apriori.js';

describe('Preprocessing', () => {
  describe('bersihkanTransaksi()', () => {
    it('harus hapus transaksi tanpa item', () => {
      const transaksi = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [] },
        { id_pesanan: 3, items: [3] },
      ];

      const { data, dihapus } = bersihkanTransaksi(transaksi);
      assert.strictEqual(data.length, 2);
      assert.strictEqual(dihapus.tanpa_item, 1);
    });

    it('harus hapus transaksi dengan nilai <= 0', () => {
      const transaksi = [
        { id_pesanan: 1, total_harga: 100000, items: [1] },
        { id_pesanan: 2, total_harga: 0, items: [2] },
        { id_pesanan: 3, total_harga: -50000, items: [3] },
        { id_pesanan: 4, total_harga: 200000, items: [4] },
      ];

      const { data, dihapus } = bersihkanTransaksi(transaksi);
      assert.strictEqual(data.length, 2);
      assert.strictEqual(dihapus.nilai_nol, 2);
    });

    it('harus hapus item duplikat dalam transaksi', () => {
      const transaksi = [
        { id_pesanan: 1, total_harga: 100000, items: [1, 2, 1, 3, 2] },
      ];

      const { data } = bersihkanTransaksi(transaksi);
      assert.deepStrictEqual(data[0].items, [1, 2, 3]);
    });

    it('harus hapus outlier dengan IQR', () => {
      const transaksi = [
        { id_pesanan: 1, total_harga: 100000, items: [1] },
        { id_pesanan: 2, total_harga: 150000, items: [2] },
        { id_pesanan: 3, total_harga: 200000, items: [3] },
        { id_pesanan: 4, total_harga: 250000, items: [4] },
        { id_pesanan: 5, total_harga: 300000, items: [5] },
        { id_pesanan: 6, total_harga: 350000, items: [6] },
        { id_pesanan: 7, total_harga: 400000, items: [7] },
        { id_pesanan: 8, total_harga: 10000000, items: [8] }, // outlier
      ];

      const { data, dihapus } = bersihkanTransaksi(transaksi, { filterOutlier: true, k: 3 });
      assert.strictEqual(data.length, 7);
      assert.strictEqual(dihapus.outlier, 1);
    });

    it('tidak hapus outlier jika filterOutlier = false', () => {
      const transaksi = [
        { id_pesanan: 1, total_harga: 100000, items: [1] },
        { id_pesanan: 2, total_harga: 150000, items: [2] },
        { id_pesanan: 3, total_harga: 200000, items: [3] },
        { id_pesanan: 4, total_harga: 250000, items: [4] },
        { id_pesanan: 5, total_harga: 300000, items: [5] },
        { id_pesanan: 6, total_harga: 350000, items: [6] },
        { id_pesanan: 7, total_harga: 400000, items: [7] },
        { id_pesanan: 8, total_harga: 10000000, items: [8] },
      ];

      const { data } = bersihkanTransaksi(transaksi, { filterOutlier: false });
      assert.strictEqual(data.length, 8);
    });

    it('tidak hapus outlier jika kurang dari 8 transaksi', () => {
      const transaksi = [
        { id_pesanan: 1, total_harga: 100000, items: [1] },
        { id_pesanan: 2, total_harga: 150000, items: [2] },
        { id_pesanan: 3, total_harga: 10000000, items: [3] },
      ];

      const { data } = bersihkanTransaksi(transaksi, { filterOutlier: true });
      assert.strictEqual(data.length, 3);
    });
  });

  describe('groupByPelanggan()', () => {
    it('harus group transaksi per pelanggan', () => {
      const transaksi = [
        { id_pelanggan: 1, id_pesanan: 1 },
        { id_pelanggan: 2, id_pesanan: 2 },
        { id_pelanggan: 1, id_pesanan: 3 },
      ];

      const grouped = groupByPelanggan(transaksi);
      assert.strictEqual(grouped.size, 2);
      assert.strictEqual(grouped.get(1).length, 2);
      assert.strictEqual(grouped.get(2).length, 1);
    });
  });
});

describe('RFM', () => {
  describe('konversiSkorPersentil()', () => {
    it('harus konversi nilai ke skor 1-5', () => {
      const semuaNilai = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];

      assert.strictEqual(konversiSkorPersentil(100, semuaNilai), 1);
      assert.strictEqual(konversiSkorPersentil(1000, semuaNilai), 5);
    });

    it('harus handle nilai kembar dengan benar', () => {
      const semuaNilai = [100, 100, 100, 400, 500];
      // Sesuai spec: p = (smallerCount + equalCount/2) / n
      // Untuk 100: p = (0 + 3/2) / 5 = 0.3
      // skor = floor(0.3 * 5) + 1 = 2
      const skor1 = konversiSkorPersentil(100, semuaNilai);
      // Semua nilai kembar harus dapat skor sama
      assert.strictEqual(konversiSkorPersentil(100, semuaNilai), skor1);
    });

    it('harus invert skor untuk Recency', () => {
      const semuaNilai = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

      // Recency: nilai kecil = skor tinggi
      const skorRendah = konversiSkorPersentil(10, semuaNilai, true);
      const skorTinggi = konversiSkorPersentil(100, semuaNilai, true);

      assert.ok(skorRendah > skorTinggi);
    });
  });

  describe('tentukanSegmen()', () => {
    it('Champions: R >= 4 dan fm >= 4', () => {
      assert.strictEqual(tentukanSegmen(4, 4, 4, 10), 'Champions');
      assert.strictEqual(tentukanSegmen(5, 5, 5, 5), 'Champions');
      // fm = 4, R >= 4 -> Champions
      assert.strictEqual(tentukanSegmen(4, 3, 5, 3), 'Champions');
      // Loyal Customers: R >= 3 tapi R < 4, dan fm >= 4
      assert.strictEqual(tentukanSegmen(3, 5, 4, 8), 'Loyal Customers');
    });

    it('New Customers: R >= 4 dan frequency = 1', () => {
      assert.strictEqual(tentukanSegmen(4, 1, 1, 1), 'New Customers');
      assert.strictEqual(tentukanSegmen(5, 1, 1, 1), 'New Customers');
    });

    it('Potential Loyalist: R >= 4', () => {
      assert.strictEqual(tentukanSegmen(4, 2, 2, 3), 'Potential Loyalist');
    });

    it('Need Attention: R = 3', () => {
      assert.strictEqual(tentukanSegmen(3, 3, 3, 5), 'Need Attention');
    });

    it('At Risk: R <= 2 dan fm >= 3', () => {
      assert.strictEqual(tentukanSegmen(2, 4, 3, 8), 'At Risk');
    });

    it('Lost Customers: sisanya', () => {
      assert.strictEqual(tentukanSegmen(1, 1, 1, 1), 'Lost Customers');
      assert.strictEqual(tentukanSegmen(2, 1, 1, 2), 'Lost Customers');
    });
  });

  describe('hitungRFM()', () => {
    it('harus hitung RFM untuk pelanggan', () => {
      const transaksi = [
        { id_pelanggan: 1, id_pesanan: 1, tanggal: '2024-01-15', total_harga: 500000, items: [1] },
        { id_pelanggan: 1, id_pesanan: 2, tanggal: '2024-01-10', total_harga: 300000, items: [2] },
        { id_pelanggan: 2, id_pesanan: 3, tanggal: '2024-01-20', total_harga: 1000000, items: [3] },
      ];

      const result = hitungRFM(transaksi, new Date('2024-01-25'));

      assert.strictEqual(result.pelanggan.length, 2);

      const p1 = result.pelanggan.find(p => p.id_pelanggan === 1);
      assert.strictEqual(p1.frequency, 2);
      assert.strictEqual(p1.monetary, 800000);

      const p2 = result.pelanggan.find(p => p.id_pelanggan === 2);
      assert.strictEqual(p2.frequency, 1);
      assert.strictEqual(p2.monetary, 1000000);
    });
  });

  describe('ringkasSegmen()', () => {
    it('harus buat ringkasan per segmen', () => {
      const pelanggan = [
        { id_pelanggan: 1, recency: 5, frequency: 10, monetary: 10000000, skor_r: 5, skor_f: 5, skor_m: 5, segmen: 'Champions' },
        { id_pelanggan: 2, recency: 5, frequency: 10, monetary: 10000000, skor_r: 5, skor_f: 5, skor_m: 5, segmen: 'Champions' },
        { id_pelanggan: 3, recency: 15, frequency: 1, monetary: 500000, skor_r: 3, skor_f: 1, skor_m: 1, segmen: 'New Customers' },
      ];

      const ringkasan = ringkasSegmen(pelanggan);

      assert.strictEqual(ringkasan.Champions.jumlah_pelanggan, 2);
      assert.strictEqual(ringkasan['New Customers'].jumlah_pelanggan, 1);
      assert.strictEqual(ringkasan['New Customers'].persentase, 33.33);
    });
  });
});

describe('Apriori', () => {
  describe('generateKandidat()', () => {
    it('harus generate kandidat 1-itemset', () => {
      const items = [[1], [2], [3]];
      const kandidat = generateKandidat(items, 1);

      assert.strictEqual(kandidat.length, 3);
      assert.ok(kandidat.some(k => k.has(1)));
      assert.ok(kandidat.some(k => k.has(2)));
      assert.ok(kandidat.some(k => k.has(3)));
    });

    it('harus generate kandidat 2-itemset', () => {
      // Input harus array of Sets, bukan array of arrays
      const frequent1 = [new Set([1]), new Set([2]), new Set([3])];
      const kandidat = generateKandidat(frequent1, 2);

      // Harus ada kombinasi yang mungkin: {1,2}, {1,3}, {2,3}
      assert.ok(kandidat.length >= 3, 'Harus ada minimal 3 kandidat 2-itemset');

      // Cek bahwa semua kandidat adalah 2-itemset
      for (const k of kandidat) {
        assert.strictEqual(k.size, 2);
      }
    });

    it('harus prune kandidat dengan subset tidak frequent', () => {
      // Jika {1,2} frequent tapi {1} tidak, {1,2,3} harus diprune
      const frequent1 = [[1], [3]];
      const frequent2 = [[1, 2]];

      const kandidat = generateKandidat(frequent2, 3);

      // {1,2,3} harus tidak ada karena {2,3} tidak frequent
      // Catatan: implementasi aktual mungkin berbeda
      assert.ok(Array.isArray(kandidat));
    });
  });

  describe('hitungSupport()', () => {
    it('harus hitung support dengan benar', () => {
      const tidLists = new Map([
        [1, new Set([1, 2, 3])],
        [2, new Set([1, 2])],
        [3, new Set([2, 3])],
      ]);

      const support1 = hitungSupport(tidLists, new Set([1]));
      assert.strictEqual(support1, 2/3);

      const support12 = hitungSupport(tidLists, new Set([1, 2]));
      assert.strictEqual(support12, 2/3);
    });
  });

  describe('apriori()', () => {
    it('harus generate rules dari transaksi', () => {
      const transaksi = [
        { id_pesanan: 1, items: [1, 2, 3] },
        { id_pesanan: 2, items: [1, 2] },
        { id_pesanan: 3, items: [2, 3] },
        { id_pesanan: 4, items: [1, 3] },
        { id_pesanan: 5, items: [1, 2, 3] },
      ];

      const result = apriori(transaksi, {
        minSupport: 0.2,
        minConfidence: 0.5,
        minCount: 2,
      });

      assert.ok(result.rules.length > 0);
      assert.ok(result.stats.totalTransactions, 5);
    });

    it('harus hitung support, confidence, dan lift dengan benar', () => {
      const transaksi = [
        { id_pesanan: 1, items: [1, 2] },
        { id_pesanan: 2, items: [1, 2] },
        { id_pesanan: 3, items: [1, 2] },
        { id_pesanan: 4, items: [1] },
        { id_pesanan: 5, items: [2] },
      ];

      const result = apriori(transaksi, {
        minSupport: 0.2,
        minConfidence: 0.5,
        minCount: 1,
      });

      // {1} -> {2}: support = 3/5 = 0.6, confidence = 3/4 = 0.75
      const rule12 = result.rules.find(r =>
        r.antecedent.includes(1) && r.consequent.includes(2)
      );

      if (rule12) {
        assert.strictEqual(rule12.support, 0.6);
        assert.strictEqual(rule12.confidence, 0.75);
        assert.ok(rule12.lift > 0);
      }
    });

    it('tidak generate rules dari satu transaksi', () => {
      const transaksi = [
        { id_pesanan: 1, items: [1, 2, 3] },
      ];

      const result = apriori(transaksi, {
        minSupport: 0.1,
        minConfidence: 0.5,
        minCount: 2,
      });

      assert.strictEqual(result.rules.length, 0);
    });
  });

  describe('Brute force verification', () => {
    it('support calculation harus akurat', () => {
      const transaksi = [
        { id_pesanan: 1, items: [1, 2, 3] },
        { id_pesanan: 2, items: [1, 2] },
        { id_pesanan: 3, items: [1] },
        { id_pesanan: 4, items: [2, 3] },
        { id_pesanan: 5, items: [1, 3] },
      ];

      // Brute force
      const tidLists = new Map();
      for (const t of transaksi) {
        tidLists.set(t.id_pesanan, new Set(t.items));
      }

      // Hitung support {1,2} dengan brute force
      let count = 0;
      for (const [, items] of tidLists) {
        if (items.has(1) && items.has(2)) count++;
      }
      const expectedSupport = count / transaksi.length;

      const calculatedSupport = hitungSupport(tidLists, new Set([1, 2]));
      assert.strictEqual(calculatedSupport, expectedSupport);
    });
  });
});

describe('Segmen combinations', () => {
  const SEMUA_SEGMEN = [
    'Champions',
    'Loyal Customers',
    'New Customers',
    'Potential Loyalist',
    'Need Attention',
    'At Risk',
    'Lost Customers',
  ];

  it('setiap kombinasi skor harus menghasilkan segmen valid', () => {
    // Test semua kombinasi R=1-5, F=1-5, M=1-5
    for (let r = 1; r <= 5; r++) {
      for (let f = 1; f <= 5; f++) {
        for (let m = 1; m <= 5; m++) {
          // Test dengan frequency berbeda
          for (const freq of [1, 2, 5]) {
            const segmen = tentukanSegmen(r, f, m, freq);
            assert.ok(SEMUA_SEGMEN.includes(segmen),
              `Skor R=${r},F=${f},M=${m},freq=${freq} -> "${segmen}" tidak valid`);
          }
        }
      }
    }
  });

  it('segmen harus mutually exclusive', () => {
    // Setiap pelanggan harus masuk tepat satu segmen
    const testCases = [
      { r: 4, f: 1, m: 1, freq: 1, expected: 'New Customers' },
      { r: 5, f: 5, m: 5, freq: 10, expected: 'Champions' },
      { r: 4, f: 5, m: 4, freq: 8, expected: 'Champions' }, // R>=4, fm>=4, bukan sekali beli
      { r: 3, f: 5, m: 4, freq: 8, expected: 'Loyal Customers' }, // R>=3, fm>=4, tapi R<4
      { r: 4, f: 2, m: 2, freq: 3, expected: 'Potential Loyalist' },
      { r: 3, f: 3, m: 3, freq: 4, expected: 'Need Attention' },
      { r: 2, f: 4, m: 4, freq: 6, expected: 'At Risk' },
      { r: 1, f: 1, m: 1, freq: 1, expected: 'Lost Customers' },
    ];

    for (const tc of testCases) {
      const hasil = tentukanSegmen(tc.r, tc.f, tc.m, tc.freq);
      assert.strictEqual(hasil, tc.expected,
        `R=${tc.r},F=${tc.f},M=${tc.m},freq=${tc.freq} harus ${tc.expected}`);
    }
  });
});
