// Zod schemas untuk autentikasi
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export const changePasswordSchema = z.object({
  password_lama: z.string().min(1, 'Password lama wajib diisi'),
  password_baru: z.string().min(8, 'Password minimal 8 karakter'),
});

export default { loginSchema, changePasswordSchema };
