// Konfigurasi lingkungan - load dari .env
import dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Schema validasi environment
const envSchema = z.object({
  PORT: z.string().default('4000').transform(Number),
  CORS_ORIGIN: z.string().url(),
  DB_HOST: z.string(),
  DB_PORT: z.string().transform(Number),
  DB_USER: z.string(),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string(),
  DB_TIMEZONE: z.string(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string(),
  LOGIN_GENERIC_ERROR: z.enum(['true', 'false']).default('false').transform(v => v === 'true'),
});

// Parse dan validasi
const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('Validasi environment gagal:');
  console.error(result.error.format());
  process.exit(1);
}

const env = result.data;

export default env;
