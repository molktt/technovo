// Zod schemas untuk pesanan
import { z } from 'zod';

export const createPesananSchema = z.object({
  id_pelanggan: z.number().int().positive('ID pelanggan tidak valid'),
  id_platform: z.number().int().positive('ID platform tidak valid'),
  tanggal_pesanan: z.string().optional(), // datetime
  items: z.array(z.object({
    id_produk: z.number().int().positive(),
    qty: z.number().int().positive('Qty harus positif'),
    harga_satuan: z.number().positive(),
  })).min(1, 'Minimal 1 item'),
});

export const updateStatusPesananSchema = z.object({
  status: z.enum(['baru', 'diproses', 'dikirim', 'selesai', 'dibatalkan'], {
    errorMap: () => ({ message: 'Status tidak valid' }),
  }),
});

export default { createPesananSchema, updateStatusPesananSchema };
