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
  // Analisis
  OUTLIER_IQR_K: z.string().default('3').transform(Number),
  MIN_COUNT_RULE: z.string().default('2').transform(Number),
  MIN_TRX_PER_SEGMEN: z.string().default('30').transform(Number),
  RFM_VALID_HOURS: z.string().default('24').transform(Number),
  MIN_SUPPORT: z.string().default('0.02').transform(Number),
  MIN_CONFIDENCE: z.string().default('0.3').transform(Number),
  // Batas angka untuk rekomendasi berbasis aturan
  REK_LAPTOP_REPEAT_MIN: z.string().default('0.1').transform(Number),
  REK_LAPTOP_RANK_TOP: z.string().default('5').transform(Number),
  REK_STOK_HARI_MAKS: z.string().default('90').transform(Number),
  REK_STOK_WINDOW_HARI: z.string().default('90').transform(Number),
  REK_TREN_TURUN_MIN: z.string().default('0.15').transform(Number),
  REK_SLOT_MIN_SESI: z.string().default('5').transform(Number),
  REK_SLOT_TOP: z.string().default('3').transform(Number),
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
