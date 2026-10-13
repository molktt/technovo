// Zod schemas untuk produk
import { z } from 'zod';

export const createProdukSchema = z.object({
  kode_sku: z.string().min(1, 'SKU wajib diisi').max(30),
  nama_produk: z.string().min(1, 'Nama produk wajib diisi').max(150),
  id_kategori: z.number().int().positive('ID kategori tidak valid'),
  id_kondisi: z.number().int().positive('ID kondisi tidak valid'),
  harga_jual: z.number().positive('Harga jual harus positif'),
  stok: z.number().int().min(0, 'Stok tidak boleh negatif').default(0),
  stok_minimum: z.number().int().min(0).default(5),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

export const updateProdukSchema = z.object({
  kode_sku: z.string().min(1).max(30).optional(),
  nama_produk: z.string().min(1).max(150).optional(),
  id_kategori: z.number().int().positive().optional(),
  id_kondisi: z.number().int().positive().optional(),
  harga_jual: z.number().positive().optional(),
  stok: z.number().int().min(0).optional(),
  stok_minimum: z.number().int().min(0).optional(),
  status: z.enum(['aktif', 'nonaktif']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default { createProdukSchema, updateProdukSchema };
