import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';

import { queryClient } from '@/lib/queryClient';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProtectedRoute, RoleRoute, RouteLoader, NotFoundPage } from '@/components/layout/ProtectedRoute';

// Lazy loaded pages (code-splitting per route)
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const ProfilPage = lazy(() => import('@/features/profil/ProfilPage'));
const AnalisisPenjualanPage = lazy(() => import('@/features/analisis/AnalisisPenjualanPage'));
const AppLayout = lazy(() => import('@/components/layout/AppLayout'));
const MasterPages = lazy(() => import('@/features/master/MasterPages'));
const MarketplacePages = lazy(() => import('@/features/marketplace/MarketplacePages'));
const LivePages = lazy(() => import('@/features/live/LivePages'));
const LogAktivitasPage = lazy(() => import('@/features/log/LogAktivitasPage'));
const NotifikasiPage = lazy(() => import('@/features/notifikasi/NotifikasiPage'));
const AnalisisDetailPages = lazy(() => import('@/features/analisis/AnalisisDetailPages'));

// Route wrapper dengan lazy loading
function LazyRoute({ children }) {
  return (
    <Suspense fallback={<RouteLoader />}>
      {children}
    </Suspense>
  );
}

// Route yang dilindungi role
function ImportRoute() {
  const { user } = useAuth();
  return user?.role === 'admin_operasional' ? <Navigate to="/marketplace/pesanan" replace /> : <Navigate to="/live/laporan" replace />;
}
function Guarded({ allowedRoles, children }) {
  return (
    <RoleRoute allowedRoles={allowedRoles}>
      <LazyRoute>{children}</LazyRoute>
    </RoleRoute>
  );
}

/**
 * App Router - semua route aplikasi
 */
function AppRouter() {
  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/login"
        element={
          <LazyRoute>
            <LoginPage />
          </LazyRoute>
        }
      />

      {/* Protected routes dengan AppLayout */}
      <Route
        element={
          <ProtectedRoute>
            <LazyRoute>
              <AppLayout />
            </LazyRoute>
          </ProtectedRoute>
        }
      >
        <Route path="/notifikasi" element={<LazyRoute><NotifikasiPage /></LazyRoute>} />
        {/* Dashboard */}
        <Route
          path="/dashboard"
          element={
            <LazyRoute>
              <DashboardPage />
            </LazyRoute>
          }
        />

        {/* Profil */}
        <Route
          path="/profil"
          element={
            <LazyRoute>
              <ProfilPage />
            </LazyRoute>
          }
        />

        {/* Data Master */}
        <Route path="/master/produk" element={<Guarded allowedRoles={['leader', 'admin_operasional']}><MasterPages /></Guarded>} />
        <Route path="/master/pelanggan" element={<Guarded allowedRoles={['leader', 'admin_operasional']}><MasterPages /></Guarded>} />
        <Route path="/master/host" element={<Guarded allowedRoles={['leader']}><MasterPages /></Guarded>} />
        <Route path="/master/kategori" element={<Guarded allowedRoles={['leader', 'admin_operasional']}><MasterPages /></Guarded>} />
        <Route path="/master/kondisi" element={<Guarded allowedRoles={['leader', 'admin_operasional']}><MasterPages /></Guarded>} />
        <Route path="/master/platform" element={<LazyRoute><MasterPages /></LazyRoute>} />
        <Route path="/master/aturan-bonus" element={<Guarded allowedRoles={['leader']}><MasterPages /></Guarded>} />

        {/* Jalur lama -> dialihkan ke jalur master yang aktif */}
        <Route path="/produk" element={<Navigate to="/master/produk" replace />} />
        <Route path="/pelanggan" element={<Navigate to="/master/pelanggan" replace />} />
        <Route path="/host" element={<Navigate to="/master/host" replace />} />
        <Route path="/kategori" element={<Navigate to="/master/kategori" replace />} />
        <Route path="/kondisi" element={<Navigate to="/master/kondisi" replace />} />
        <Route path="/platform" element={<Navigate to="/master/platform" replace />} />
        <Route path="/bonus-config" element={<Navigate to="/master/aturan-bonus" replace />} />

        {/* Marketplace */}
        <Route path="/marketplace/pesanan" element={<Guarded allowedRoles={['leader', 'admin_operasional']}><MarketplacePages /></Guarded>} />
        <Route path="/pesanan" element={<Navigate to="/marketplace/pesanan" replace />} />
        <Route path="/import/pesanan" element={<Navigate to="/marketplace/pesanan" replace />} />

        {/* Live Streaming */}
        <Route path="/live/jadwal" element={<Guarded allowedRoles={['leader', 'host']}><LivePages /></Guarded>} />
        <Route path="/live/laporan" element={<Guarded allowedRoles={['leader', 'admin_operasional', 'host']}><LivePages /></Guarded>} />
        <Route path="/live/bonus" element={<Guarded allowedRoles={['leader']}><LivePages /></Guarded>} />
        <Route path="/live/bonus-saya" element={<Guarded allowedRoles={['host']}><LivePages /></Guarded>} />
        <Route path="/jadwal-live" element={<Navigate to="/live/jadwal" replace />} />
        <Route path="/laporan-live" element={<Navigate to="/live/laporan" replace />} />
        <Route path="/import/laporan-live" element={<Navigate to="/import" replace />} />
        <Route path="/import" element={<Guarded allowedRoles={['host', 'admin_operasional']}><ImportRoute /></Guarded>} />
        <Route path="/bonus" element={<Navigate to="/live/bonus" replace />} />

        {/* Laporan */}
        <Route path="/laporan" element={<Navigate to="/dashboard" replace />} />

        {/* Analisis */}
        <Route path="/analisis/penjualan" element={<Guarded allowedRoles={['leader']}><AnalisisPenjualanPage /></Guarded>} />
        <Route path="/analisis/live" element={<Guarded allowedRoles={['leader']}><AnalisisDetailPages /></Guarded>} />
        {/* Jalur lama RFM dan Apriori -> digabung ke halaman Analisis Penjualan */}
        <Route path="/analisis/rfm" element={<Navigate to="/analisis/penjualan?tab=pelanggan" replace />} />
        <Route path="/analisis/apriori" element={<Navigate to="/analisis/penjualan?tab=produk" replace />} />

        {/* Pusat Rekomendasi */}
        <Route path="/rekomendasi" element={<Guarded allowedRoles={['leader']}><AnalisisDetailPages /></Guarded>} />

        {/* Log Aktivitas */}
        <Route path="/log-aktivitas" element={<Guarded allowedRoles={['leader']}><LogAktivitasPage /></Guarded>} />
      </Route>

      {/* Redirect root ke dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

/**
 * App utama dengan provider
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRouter />
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{
              duration: 4000,
            }}
          />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
