// Zod schemas untuk master data umum
import { z } from 'zod';

// Kategori Produk
export const createKategoriSchema = z.object({
  nama_kategori: z.string().min(1, 'Nama kategori wajib diisi').max(50),
});

export const updateKategoriSchema = z.object({
  nama_kategori: z.string().min(1).max(50),
});

// Kondisi Produk
export const createKondisiSchema = z.object({
  nama_kondisi: z.string().min(1, 'Nama kondisi wajib diisi').max(30),
});

export const updateKondisiSchema = z.object({
  nama_kondisi: z.string().min(1).max(30),
});

// Platform
export const createPlatformSchema = z.object({
  nama_platform: z.string().min(1, 'Nama platform wajib diisi').max(50),
  jenis: z.enum(['marketplace', 'live', 'keduanya'], {
    errorMap: () => ({ message: 'Jenis harus marketplace, live, atau keduanya' }),
  }),
  status: z.enum(['aktif', 'nonaktif']).default('aktif'),
});

export const updatePlatformSchema = z.object({
  nama_platform: z.string().min(1).max(50).optional(),
  jenis: z.enum(['marketplace', 'live', 'keduanya']).optional(),
  status: z.enum(['aktif', 'nonaktif']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

// Pelanggan
export const createPelangganSchema = z.object({
  nama: z.string().min(1, 'Nama wajib diisi').max(100),
  no_hp: z.string().max(20).optional(),
  email: z.string().email().max(100).optional().or(z.literal('')),
  kota: z.string().max(50).optional(),
});

export const updatePelangganSchema = z.object({
  nama: z.string().min(1).max(100).optional(),
  no_hp: z.string().max(20).optional(),
  email: z.string().email().max(100).optional().or(z.literal('')),
  kota: z.string().max(50).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default {
  createKategoriSchema,
  updateKategoriSchema,
  createKondisiSchema,
  updateKondisiSchema,
  createPlatformSchema,
  updatePlatformSchema,
  createPelangganSchema,
  updatePelangganSchema,
};
