// Server entry point
import app from './app.js';
import env from './config/env.js';
import { testConnection, closePool } from './config/db.js';

const PORT = env.PORT;

async function start() {
  console.log('=== Technovo Backend ===');
  console.log(`Memulai server di port ${PORT}...`);

  // Test koneksi database
  console.log('Menghubungkan ke database...');
  const dbConnected = await testConnection();

  if (!dbConnected) {
    console.error('GAGAL: Tidak dapat terhubung ke database');
    console.error('Pastikan MySQL berjalan dan kredensial benar di .env');
    process.exit(1);
  }

  console.log('✓ Koneksi database berhasil');

  // Start server
  const server = app.listen(PORT, () => {
    console.log(`✓ Server berjalan di http://localhost:${PORT}`);
    console.log(`✓ Health check: http://localhost:${PORT}/api/health`);
    console.log('');
  });

  // Tangani error pada server (mis. port sudah dipakai proses lain)
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error('');
      console.error(`GAGAL: Port ${PORT} sudah dipakai proses lain.`);
      console.error('Kemungkinan ada instance server lama yang masih berjalan.');
      console.error('');
      console.error('Perintah untuk menemukan dan menghentikan proses tersebut:');
      console.error(`  netstat -ano | findstr :${PORT}`);
      console.error('  taskkill /PID <PID> /F');
      console.error('');
      console.error('Atau jalankan server dengan port lain lewat .env (PORT=4002).');
    } else {
      console.error('Error pada server:', err.message);
    }
    process.exit(1);
  });

  // Graceful shutdown
  const shutdown = async (signal) => {
    console.log(`\n${signal} diterima, menutup server...`);

    server.close(async () => {
      console.log('HTTP server ditutup');

      try {
        await closePool();
        console.log('Koneksi database ditutup');
      } catch (err) {
        console.error('Error saat menutup database:', err.message);
      }

      console.log('Selesai');
      process.exit(0);
    });

    // Force close setelah 10 detik
    setTimeout(() => {
      console.error('Tidak dapat menutup dengan graceful, force exit');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch(err => {
  console.error('Error saat start:', err);
  process.exit(1);
});
