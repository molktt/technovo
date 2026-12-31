import { describe, expect, it } from 'vitest';
import { bonusRuleSchema, productSchema } from '@/lib/validation/masterSchemas';

const validProduct = { kode_sku:'UJI-SKU',nama_produk:'Produk Uji',id_kategori:'1',id_kondisi:'1',harga_jual:'15000',stok:'0',stok_minimum:'5',status:'aktif' };
const validBonus = { nama_konfigurasi:'UJI-Bonus',tipe_bonus:'persentase',nilai:'2',min_penjualan:'0',berlaku_mulai:'2026-10-01',berlaku_sampai:'',status:'aktif' };

describe('master form schemas', () => {
  it('memvalidasi produk dan mengonversi field angka dari form', () => {
    const result = productSchema.safeParse(validProduct);
    expect(result.success).toBe(true);
    expect(result.data.harga_jual).toBe(15000);
    expect(productSchema.safeParse({ ...validProduct, stok:'-1' }).success).toBe(false);
  });

  it('menolak nilai bonus persentase di atas 100 dan tanggal akhir lebih awal', () => {
    expect(bonusRuleSchema.safeParse(validBonus).success).toBe(true);
    expect(bonusRuleSchema.safeParse({ ...validBonus, nilai:'101' }).success).toBe(false);
    expect(bonusRuleSchema.safeParse({ ...validBonus, berlaku_sampai:'2026-09-30' }).success).toBe(false);
  });
});
