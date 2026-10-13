// Zod schemas untuk bonus
import { z } from 'zod';

export const createKonfigurasiBonusSchema = z.object({
  nama_konfigurasi: z.string().min(1, 'Nama konfigurasi wajib diisi').max(100),
  tipe_bonus: z.enum(['persentase', 'nominal'], {
    errorMap: () => ({ message: 'Tipe harus persentase atau nominal' }),
  }),
  nilai: z.number().positive('Nilai harus positif'),
  min_penjualan: z.number().min(0).default(0),
  berlaku_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
  berlaku_sampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD').optional().nullable(),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

export const updateKonfigurasiBonusSchema = z.object({
  nama_konfigurasi: z.string().min(1).max(100).optional(),
  tipe_bonus: z.enum(['persentase', 'nominal']).optional(),
  nilai: z.number().positive().optional(),
  min_penjualan: z.number().min(0).optional(),
  berlaku_mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  berlaku_sampai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(['aktif', 'nonaktif']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default { createKonfigurasiBonusSchema, updateKonfigurasiBonusSchema };
