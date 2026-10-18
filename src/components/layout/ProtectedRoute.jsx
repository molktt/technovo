import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { hasRole } from '@/lib/menu';

/**
 * ProtectedRoute - proteksi route yang memerlukan login
 * - Redirect ke /login jika belum login
 * - Simpan location sebelumnya untuk redirect setelah login
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Tampilkan loading sementara проверка
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Memuat...</p>
        </div>
      </div>
    );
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
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Memuat...</p>
        </div>
      </div>
    );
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
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-red-light flex items-center justify-center">
          <svg className="w-10 h-10 text-red" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          Akses Ditolak
        </h1>
        <p className="text-gray-500 mb-6">
          Anda tidak memiliki izin untuk mengakses halaman ini.
          Hubungi administrator jika Anda yakin seharusnya memiliki akses.
        </p>
        <a
          href="/dashboard"
          className="inline-flex items-center justify-center px-5 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary-hover transition-colors"
        >
          Kembali ke Dashboard
        </a>
      </div>
    </div>
  );
}

/**
 * Halaman 404 - Halaman tidak ditemukan
 */
export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gray-100 flex items-center justify-center">
          <svg className="w-10 h-10 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-gray-500 mb-6">
          Halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <a
          href="/dashboard"
          className="inline-flex items-center justify-center px-5 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-primary-hover transition-colors"
        >
          Kembali ke Dashboard
        </a>
      </div>
    </div>
  );
}

/**
 * Loading spinner untuk route
 */
export function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Memuat...</p>
      </div>
    </div>
  );
}
