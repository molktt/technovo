import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { hasRole } from '@/lib/menu';

/**
 * Spinner penuh layar untuk route yang sedang dimuat
 */
function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-gray-500">Memuat...</p>
      </div>
    </div>
  );
}

/**
 * ProtectedRoute - proteksi route yang memerlukan login
 * - Redirect ke /login jika belum login
 * - Simpan location sebelumnya untuk redirect setelah login
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Tampilkan loading sementara sesi diperiksa
  if (loading) {
    return <FullScreenLoader />;
  }

  // Belum login, redirect ke login dengan state returnTo
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={{ returnTo: location.pathname }}
        replace
      />
    );
  }

  return children;
}

/**
 * RoleRoute - proteksi route berdasarkan role
 * @param {Array} allowedRoles - Array role yang dizinkan
 * @param {React.Component} fallback - Komponen fallback (default: 403)
 */
export function RoleRoute({ children, allowedRoles = [], fallback: FallbackComponent }) {
  const { user, loading } = useAuth();

  // Tampilkan loading
  if (loading) {
    return <FullScreenLoader />;
  }

  // Cek role
  if (!user || !hasRole(user.role, allowedRoles)) {
    // Tampilkan 403 atau fallback
    if (FallbackComponent) {
      return <FallbackComponent />;
    }
    return <ForbiddenPage />;
  }

  return children;
}

/**
 * Halaman 403 - Tidak punya akses
 */
export function ForbiddenPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-red-light">
          <svg className="h-10 w-10 text-red" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </div>
        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          Akses Ditolak
        </h1>
        <p className="mb-6 text-gray-500">
          Anda tidak memiliki izin untuk mengakses halaman ini.
          Hubungi administrator jika Anda yakin seharusnya memiliki akses.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 font-medium text-white transition-colors hover:bg-primary-hover"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}

/**
 * Halaman 404 - Halaman tidak ditemukan
 */
export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gray-100">
          <svg className="h-10 w-10 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        </div>
        <h1 className="mb-2 text-2xl font-bold text-gray-900">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mb-6 text-gray-500">
          Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 font-medium text-white transition-colors hover:bg-primary-hover"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  );
}

/**
 * Loading spinner untuk route
 */
export function RouteLoader() {
  return <FullScreenLoader />;
}
