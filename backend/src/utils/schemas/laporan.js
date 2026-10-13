// Zod schemas untuk laporan live
import { z } from 'zod';

export const createLaporanSchema = z.object({
  id_jadwal: z.number().int().positive('ID jadwal tidak valid'),
  views: z.number().int().min(0).default(0),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
  produk_terjual: z.number().int().min(0).default(0),
  total_penjualan: z.number().min(0).default(0),
});

export const updateLaporanSchema = z.object({
  views: z.number().int().min(0).optional(),
  likes: z.number().int().min(0).optional(),
  comments: z.number().int().min(0).optional(),
  shares: z.number().int().min(0).optional(),
  produk_terjual: z.number().int().min(0).optional(),
  total_penjualan: z.number().min(0).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default { createLaporanSchema, updateLaporanSchema };
