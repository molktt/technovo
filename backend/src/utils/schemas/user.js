// Zod schemas untuk user management
import { z } from 'zod';

export const createUserSchema = z.object({
  nama: z.string().min(1, 'Nama wajib diisi').max(100),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  role: z.enum(['leader', 'admin_operasional', 'host'], {
    errorMap: () => ({ message: 'Role harus leader, admin_operasional, atau host' }),
  }),
});

export const updateUserSchema = z.object({
  nama: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  role: z.enum(['leader', 'admin_operasional', 'host']).optional(),
  status: z.enum(['aktif', 'nonaktif']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'Minimal satu field harus diisi',
});

export default { createUserSchema, updateUserSchema };
