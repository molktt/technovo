// Routes utama
import { Router } from 'express';
import { testConnection } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import masterRoutes from './master.routes.js';
import stokRoutes from './stok.routes.js';
import notifikasiRoutes from './notifikasi.routes.js';
import pesananRoutes from './pesanan.routes.js';
import jadwalRoutes from './jadwal.routes.js';
import laporanLiveRoutes from './laporanLive.routes.js';
import bonusRoutes from './bonus.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import laporanRoutes from './laporan.routes.js';
import logRoutes from './log.routes.js';
import importRoutes from './import.routes.js';
import exportRoutes from './export.routes.js';
import analisisRoutes from './analisis.routes.js';

const router = Router();

// Health check endpoint (tanpa autentikasi)
router.get('/health', async (req, res) => {
  const dbOk = await testConnection();

  if (dbOk) {
    return res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(503).json({
    status: 'degraded',
    database: 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Auth routes (tanpa autentikasi)
router.use('/auth', authRoutes);

// User routes (butuh autentikasi - leader only)
// NOTE: Route spesifik diletakkan sebelum wildcard agar tidak tertangkap middleware
router.use('/users', authenticate, usersRoutes);

// Master data routes
router.use('/', authenticate, masterRoutes);

// Stok routes
router.use('/stok', authenticate, stokRoutes);

// Notifikasi routes
router.use('/notifikasi', authenticate, notifikasiRoutes);

// Pesanan routes (marketplace)
router.use('/pesanan', authenticate, pesananRoutes);

// Jadwal live routes
router.use('/jadwal-live', authenticate, jadwalRoutes);

// Laporan live routes
router.use('/laporan-live', authenticate, laporanLiveRoutes);

// Bonus routes
router.use('/bonus', authenticate, bonusRoutes);

// Dashboard routes
router.use('/dashboard', authenticate, dashboardRoutes);

// Laporan routes
router.use('/laporan', authenticate, laporanRoutes);

// Log aktivitas routes
router.use('/log-aktivitas', authenticate, logRoutes);

// Import routes
router.use('/import', authenticate, importRoutes);

// Export routes
router.use('/export', authenticate, exportRoutes);

// Analisis routes
router.use('/analisis', authenticate, analisisRoutes);

export default router;
