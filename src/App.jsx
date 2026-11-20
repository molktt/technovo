import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';

import { queryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute, RouteLoader, NotFoundPage } from '@/components/layout';

// Lazy loaded pages
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const ProfilPage = lazy(() => import('@/features/profil/ProfilPage'));
const ImportPage = lazy(() => import('@/features/import/ImportPage'));
const AppLayout = lazy(() => import('@/components/layout/AppLayout'));
const PlaceholderPage = lazy(() => import('@/features/placeholder/PlaceholderPage'));

// Route wrapper dengan lazy loading
function LazyRoute({ children }) {
  return (
    <Suspense fallback={<RouteLoader />}>
      {children}
    </Suspense>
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

        {/* Data Master - Placeholder pages */}
        <Route path="/produk" element={<LazyRoute><PlaceholderPage title="Produk" /></LazyRoute>} />
        <Route path="/pelanggan" element={<LazyRoute><PlaceholderPage title="Pelanggan" /></LazyRoute>} />
        <Route path="/host" element={<LazyRoute><PlaceholderPage title="Host" /></LazyRoute>} />
        <Route path="/kategori" element={<LazyRoute><PlaceholderPage title="Kategori" /></LazyRoute>} />
        <Route path="/kondisi" element={<LazyRoute><PlaceholderPage title="Kondisi" /></LazyRoute>} />
        <Route path="/platform" element={<LazyRoute><PlaceholderPage title="Platform" /></LazyRoute>} />
        <Route path="/bonus-config" element={<LazyRoute><PlaceholderPage title="Aturan Bonus" /></LazyRoute>} />

        {/* Marketplace */}
        <Route path="/pesanan" element={<LazyRoute><PlaceholderPage title="Penjualan Marketplace" /></LazyRoute>} />
        <Route path="/stok" element={<LazyRoute><PlaceholderPage title="Stok Produk" /></LazyRoute>} />
        <Route path="/import/pesanan" element={<Navigate to="/import" replace />} />

        {/* Live Streaming */}
        <Route path="/jadwal-live" element={<LazyRoute><PlaceholderPage title="Jadwal Live" /></LazyRoute>} />
        <Route path="/laporan-live" element={<LazyRoute><PlaceholderPage title="Laporan Live" /></LazyRoute>} />
        <Route path="/import/laporan-live" element={<Navigate to="/import" replace />} />
        <Route path="/import" element={<LazyRoute><ImportPage /></LazyRoute>} />
        <Route path="/bonus" element={<LazyRoute><PlaceholderPage title="Bonus Host" /></LazyRoute>} />

        {/* Laporan */}
        <Route path="/laporan" element={<LazyRoute><PlaceholderPage title="Laporan" /></LazyRoute>} />

        {/* Analisis */}
        <Route path="/analisis/penjualan" element={<LazyRoute><PlaceholderPage title="Analisis Penjualan" /></LazyRoute>} />
        <Route path="/analisis/rfm" element={<LazyRoute><PlaceholderPage title="Analisis Pelanggan (RFM)" /></LazyRoute>} />
        <Route path="/analisis/apriori" element={<LazyRoute><PlaceholderPage title="Pola Pembelian (Apriori)" /></LazyRoute>} />
        <Route path="/analisis/live" element={<LazyRoute><PlaceholderPage title="Analisis Live" /></LazyRoute>} />

        {/* Pusat Rekomendasi */}
        <Route path="/rekomendasi" element={<LazyRoute><PlaceholderPage title="Pusat Rekomendasi" /></LazyRoute>} />

        {/* Log Aktivitas */}
        <Route path="/log-aktivitas" element={<LazyRoute><PlaceholderPage title="Log Aktivitas" /></LazyRoute>} />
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
