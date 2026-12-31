// Unit test untuk helper perhitungan engagement live.
// Fungsi ini murni dan tidak menyentuh database.
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { hitungEngagement } from '../src/services/statistik.service.js';

describe('hitungEngagement', () => {
  it('menghitung interaksi dibanding tayangan dalam persen', () => {
    // 100 tayangan dengan 3 like, 1 komentar, 1 share = 5%
    assert.equal(hitungEngagement(100, 3, 1, 1), 5);
  });

  it('membulatkan dua angka desimal', () => {
    // 300 tayangan dengan 10 interaksi = 3,3333% -> 3,33%
    assert.equal(hitungEngagement(300, 10, 0, 0), 3.33);
  });

  it('mengembalikan nol bila tidak ada tayangan', () => {
    assert.equal(hitungEngagement(0, 10, 5, 5), 0);
    assert.equal(hitungEngagement(null, 10, 5, 5), 0);
  });

  it('menganggap nilai bukan angka sebagai nol', () => {
    assert.equal(hitungEngagement(100, 'abc', 2, 3), 5);
  });
});
