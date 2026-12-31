import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasProductHistory } from '../src/routes/master.routes.js';

describe('hasProductHistory()', () => {
  it('checks all supported history tables and returns false when unused', async () => {
    const seen = [];
    const used = await hasProductHistory(17, async (sql, params) => {
      seen.push({ sql, params });
      return [];
    });
    assert.equal(used, false);
    assert.equal(seen.length, 3);
    assert.match(seen[0].sql, /riwayat_stok.*id_produk/);
    assert.match(seen[1].sql, /detail_pesanan.*id_produk/);
    assert.match(seen[2].sql, /detail_produk_live.*produk_id/);
    assert.ok(seen.every(({ params }) => params[0] === 17));
  });

  it('stops at the first history reference', async () => {
    const seen = [];
    const used = await hasProductHistory(23, async (sql) => {
      seen.push(sql);
      return sql.includes('detail_produk_live') ? [{ used: 1 }] : [];
    });
    assert.equal(used, true);
    assert.equal(seen.length, 3);
  });
});
