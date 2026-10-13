// Routes utama
import { Router } from 'express';
import { testConnection } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';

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

// Placeholder untuk route lain yang butuh autentikasi
// router.use('/', authenticate, otherRoutes);

export default router;
