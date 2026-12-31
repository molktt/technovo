import { describe, expect, it } from 'vitest';
import { aggregateStockUnits, availableOrderTransitions, calculateOrderTotal, mapOrderPayload } from '@/features/marketplace/marketplaceUtils';

describe('fungsi Marketplace',()=>{
  it('hanya mengembalikan transisi status yang sah',()=>{
    expect(availableOrderTransitions('baru')).toEqual(['diproses','dibatalkan']);
    expect(availableOrderTransitions('diproses')).toEqual(['dikirim','dibatalkan']);
    expect(availableOrderTransitions('dikirim')).toEqual(['selesai','dibatalkan']);
    expect(availableOrderTransitions('selesai')).toEqual([]);
    expect(availableOrderTransitions('tidak-dikenal')).toEqual([]);
  });

  it('menghitung total item memakai harga default maupun harga yang diubah',()=>{
    expect(calculateOrderTotal([{qty:2,harga_satuan:12000},{qty:3,harga_satuan:5000}])).toBe(39000);
    expect(calculateOrderTotal([{qty:'2',harga_satuan:'12000'}])).toBe(24000);
  });

  it('memetakan payload form dan menjumlah stok dari seluruh halaman',()=>{
    expect(mapOrderPayload({id_pelanggan:'2',id_platform:'4',tanggal_pesanan:'2026-10-22',items:[{id_produk:'8',qty:'2',harga_satuan:''}]})).toEqual({id_pelanggan:2,id_platform:4,tanggal_pesanan:'2026-10-22',items:[{id_produk:8,qty:2}]});
    expect(aggregateStockUnits([{data:[{stok:3},{stok:0}]},{data:[{stok:7}]}])).toBe(10);
  });
});
