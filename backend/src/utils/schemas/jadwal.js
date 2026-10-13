// Zod schemas untuk jadwal live
import { z } from 'zod';

export const createJadwalSchema = z.object({
  id_platform: z.number().int().positive('ID platform tidak valid'),
  judul: z.string().min(1, 'Judul wajib diisi').max(150),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
  jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
  jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Format jam HH:mm atau HH:mm:ss'),
});

export const updateJadwalSchema = z.object({
  id_platform: z.number().int().positive().optional(),
  judul: z.string().min(1).max(150).optional(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  jam_mulai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  jam_selesai: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  status: z.enum(['terjadwal', 'berlangsung', 'selesai', 'dibatalkan']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default { createJadwalSchema, updateJadwalSchema };
