import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig, loadEnv } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Target backend harus sama dengan PORT di backend/.env (default 4002).
// Nilai diambil lewat loadEnv karena process.env belum terisi dari berkas .env
// saat berkas konfigurasi ini dievaluasi.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, 'VITE_')
  const BACKEND_URL = env.VITE_BACKEND_URL || 'http://localhost:4002'

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: BACKEND_URL, changeOrigin: true },
      },
    },
  }
})
