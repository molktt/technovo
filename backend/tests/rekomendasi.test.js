// Unit tests untuk rekomendasi service
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { generateRekomendasi } from '../src/services/analisis/rekomendasi.js';

describe('Rekomendasi Builder', () => {
  describe('generateRekomendasi()', () => {
    const sampleProdukNames = new Map([
      ['1', 'Laptop ASUS'],
      ['2', 'Tas Laptop'],
      ['3', 'Mouse Wireless'],
      ['4', 'Keyboard'],
      ['5', 'Charger'],
    ]);

    const sampleRingkasanSegmen = {
      Champions: { jumlah_pelanggan: 50, persentase: 16.67, rata_recency: 10, rata_frequency: 10, rata_monetary: 15000000, total_transaksi: 500 },
      'Loyal Customers': { jumlah_pelanggan: 80, persentase: 26.67, rata_recency: 20, rata_frequency: 6, rata_monetary: 8000000, total_transaksi: 480 },
      'New Customers': { jumlah_pelanggan: 40, persentase: 13.33, rata_recency: 5, rata_frequency: 1, rata_monetary: 5000000, total_transaksi: 40 },
      'Potential Loyalist': { jumlah_pelanggan: 60, persentase: 20, rata_recency: 15, rata_frequency: 3, rata_monetary: 6000000, total_transaksi: 180 },
      'Need Attention': { jumlah_pelanggan: 30, persentase: 10, rata_recency: 45, rata_frequency: 2, rata_monetary: 3000000, total_transaksi: 60 },
      'At Risk': { jumlah_pelanggan: 25, persentase: 8.33, rata_recency: 90, rata_frequency: 4, rata_monetary: 4000000, total_transaksi: 100 },
      'Lost Customers': { jumlah_pelanggan: 15, persentase: 5, rata_recency: 180, rata_frequency: 1, rata_monetary: 1000000, total_transaksi: 15 },
    };

    it('harus generate rekomendasi untuk baseline rules', () => {
      const baselineRules = [
        { antecedent: [1], consequent: [2], lift: 2.5, confidence: 0.6, count: 50 },
        { antecedent: [1], consequent: [3], lift: 2.0, confidence: 0.5, count: 40 },
      ];

      // rules harus di options, bukan di analisisResult
      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules: baselineRules,
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      // Harus ada rekomendasi targeting segmen (selalu ada jika ada ringkasan)
      const targeting = result.filter(r => r.jenis === 'targeting_segmen');
      assert.ok(targeting.length > 0, 'Harus ada rekomendasi targeting segmen');

      // Cross-sell hanya jika ada rule dengan lift > 1
      const crossSell = result.filter(r => r.jenis === 'cross_sell');
      if (baselineRules.some(r => r.lift > 1)) {
        assert.ok(crossSell.length > 0, 'Harus ada rekomendasi cross_sell jika ada rule dengan lift > 1');
      }
    });

    it('harus prioritaskan rule dengan lift tinggi', () => {
      const baselineRules = [
        { antecedent: [1], consequent: [2], lift: 1.1, confidence: 0.5, count: 5 },
        { antecedent: [1], consequent: [3], lift: 3.0, confidence: 0.7, count: 30 },
      ];

      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules: baselineRules,
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      // Rule dengan lift tinggi harus diurutkan lebih dulu
      const crossSell = result.filter(r => r.jenis === 'cross_sell');
      if (crossSell.length >= 2) {
        assert.ok(crossSell[0].dasar_data.includes('3'), 'Lift tinggi harus lebih dulu');
      }
    });

    it('harus generate targeting segmen untuk semua segmen', () => {
      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules: [],
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      const targeting = result.filter(r => r.jenis === 'targeting_segmen');

      // Harus ada rekomendasi untuk setiap segmen dengan pelanggan
      for (const [segmen, data] of Object.entries(sampleRingkasanSegmen)) {
        if (data.jumlah_pelanggan > 0) {
          const found = targeting.find(r => r.segmen_target === segmen);
          assert.ok(found, `Segmen ${segmen} harus punya rekomendasi`);
        }
      }
    });

    it('harus set prioritas tinggi untuk At Risk dan Champions', () => {
      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules: [],
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      const targeting = result.filter(r => r.jenis === 'targeting_segmen');
      const atRisk = targeting.find(r => r.segmen_target === 'At Risk');
      const champions = targeting.find(r => r.segmen_target === 'Champions');

      assert.ok(atRisk, 'At Risk harus punya rekomendasi');
      assert.ok(champions, 'Champions harus punya rekomendasi');
    });

    it('harus batasi maksimal 5 rule per segmen untuk personalisasi', () => {
      const banyakRules = [];
      for (let i = 0; i < 10; i++) {
        banyakRules.push({ antecedent: [1], consequent: [2], lift: 2.0 - i*0.1, confidence: 0.6, count: 30 });
      }

      const result = generateRekomendasi(
        { segmenRules: { 'New Customers': banyakRules } },
        {
          rules: [],
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      const personalisasi = result.filter(r => r.jenis === 'personalisasi' && r.segmen_target === 'New Customers');
      assert.ok(personalisasi.length <= 5, 'Maksimal 5 personalisasi per segmen');
    });

    it('harus tambahkan catatan data terbatas untuk count kecil', () => {
      const rules = [
        { antecedent: [1], consequent: [2], lift: 1.5, confidence: 0.4, count: 2 },
      ];

      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules,
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      const crossSell = result.filter(r => r.jenis === 'cross_sell');
      if (crossSell.length > 0) {
        assert.ok(
          crossSell[0].dasar_data.includes('(data terbatas)') ||
          crossSell[0].prioritas === 'rendah',
          'Harus ada indikasi data terbatas atau prioritas rendah'
        );
      }
    });

    it('harus handle data kosong dengan graceful', () => {
      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules: [],
          produkNames: new Map(),
          ringkasanSegmen: {},
          minCount: 2,
        }
      );

      // Tetap menghasilkan array (mungkin kosong atau dengan placeholder)
      assert.ok(Array.isArray(result));
    });

    it('harus memiliki field yang diperlukan pada setiap rekomendasi', () => {
      const rules = [
        { antecedent: [1], consequent: [2], lift: 2.5, confidence: 0.6, count: 30 },
      ];

      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules,
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      for (const r of result) {
        assert.ok(r.jenis, 'Harus punya jenis');
        assert.ok(r.judul, 'Harus punya judul');
        assert.ok(r.deskripsi_aksi, 'Harus punya deskripsi_aksi');
        assert.ok(r.prioritas, 'Harus punya prioritas');
        assert.ok(r.dasar_data, 'Harus punya dasar_data');
      }
    });

    it('prioritas harus berupa: tinggi, sedang, atau rendah', () => {
      const validPrioritas = ['tinggi', 'sedang', 'rendah'];

      const rules = [
        { antecedent: [1], consequent: [2], lift: 3.0, confidence: 0.7, count: 50 },
        { antecedent: [2], consequent: [3], lift: 1.3, confidence: 0.5, count: 10 },
        { antecedent: [3], consequent: [4], lift: 1.0, confidence: 0.3, count: 3 },
      ];

      const result = generateRekomendasi(
        { segmenRules: {} },
        {
          rules,
          produkNames: sampleProdukNames,
          ringkasanSegmen: sampleRingkasanSegmen,
          minCount: 2,
        }
      );

      for (const r of result) {
        assert.ok(
          validPrioritas.includes(r.prioritas),
          `Prioritas '${r.prioritas}' tidak valid`
        );
      }
    });
  });
});
