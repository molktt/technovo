import { z } from 'zod';

const positiveNumber = z.coerce.number().positive('Nilai harus lebih besar dari 0');
export const productSchema = z.object({
  kode_sku: z.string().trim().min(1, 'SKU wajib diisi').max(30),
  nama_produk: z.string().trim().min(1, 'Nama produk wajib diisi').max(150),
  id_kategori: z.coerce.number().int().positive('Kategori wajib dipilih'),
  id_kondisi: z.coerce.number().int().positive('Kondisi wajib dipilih'),
  harga_jual: positiveNumber,
  stok: z.coerce.number().int().min(0).optional(),
  stok_minimum: z.coerce.number().int().min(0),
  status: z.enum(['aktif', 'nonaktif']),
});

export const bonusRuleSchema = z.object({
  nama_konfigurasi: z.string().trim().min(1, 'Nama aturan wajib diisi').max(100),
  tipe_bonus: z.enum(['persentase', 'nominal']),
  nilai: positiveNumber,
  min_penjualan: z.coerce.number().min(0),
  berlaku_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai wajib diisi'),
  berlaku_sampai: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  status: z.enum(['aktif', 'nonaktif']),
}).superRefine((data, ctx) => {
  if (data.tipe_bonus === 'persentase' && data.nilai > 100) ctx.addIssue({ code: 'custom', path: ['nilai'], message: 'Persentase maksimal 100' });
  if (data.berlaku_sampai && data.berlaku_sampai < data.berlaku_mulai) ctx.addIssue({ code: 'custom', path: ['berlaku_sampai'], message: 'Tanggal akhir tidak boleh sebelum tanggal mulai' });
});
