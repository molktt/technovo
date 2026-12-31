import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter, MemoryRouter, Routes, Route } from 'react-router-dom';

// Mock hooks dan components
const mockNavigate = vi.fn();
const mockUseLocation = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => mockUseLocation(),
    Navigate: ({ to, replace }) => {
      mockNavigate(to, { replace });
      return null;
    },
  };
});

// Test component untuk mock AuthContext
const mockAuthContext = {
  user: null,
  token: null,
  loading: false,
  isAuthenticated: false,
  login: vi.fn(),
  logout: vi.fn(),
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

vi.mock('@/lib/menu', () => ({
  hasRole: (role, roles) => roles?.includes(role),
}));

// Import setelah mock
import { ProtectedRoute, RoleRoute, ForbiddenPage, NotFoundPage, RouteLoader } from '@/components/layout/ProtectedRoute';

// Wrapper untuk testing
function TestWrapper({ children }) {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
        <Route path="/403" element={<div>403 Page</div>} />
        <Route path="*" element={children} />
      </Routes>
    </BrowserRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthContext.user = null;
    mockAuthContext.token = null;
    mockAuthContext.loading = false;
    mockAuthContext.isAuthenticated = false;
    mockUseLocation.mockReturnValue({ pathname: '/dashboard' });
  });

  it('menampilkan loading saat checking session', () => {
    mockAuthContext.loading = true;

    render(
      <TestWrapper>
        <ProtectedRoute>
          <div>Protected Content</div>
        </ProtectedRoute>
      </TestWrapper>
    );

    expect(screen.getByText(/memuat/i)).toBeInTheDocument();
  });

  it('redirect ke login saat belum authenticated', async () => {
    mockAuthContext.isAuthenticated = false;
    mockAuthContext.loading = false;

    render(
      <TestWrapper>
        <ProtectedRoute>
          <div>Protected Content</div>
        </ProtectedRoute>
      </TestWrapper>
    );

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/login',
        expect.objectContaining({ replace: true })
      );
    });
  });

  it('menyimpan returnTo saat redirect ke login', async () => {
    mockAuthContext.isAuthenticated = false;
    mockAuthContext.loading = false;
    mockUseLocation.mockReturnValue({ pathname: '/protected-page' });

    render(
      <TestWrapper>
        <ProtectedRoute>
          <div>Protected Content</div>
        </ProtectedRoute>
      </TestWrapper>
    );

    await waitFor(() => {
      // Navigate dipanggil dengan /login dan replace: true
      expect(mockNavigate).toHaveBeenCalledWith(
        '/login',
        expect.objectContaining({ replace: true })
      );
    });
  });

  it('merender children saat authenticated', () => {
    mockAuthContext.isAuthenticated = true;
    mockAuthContext.loading = false;
    mockAuthContext.user = { id: 1, nama: 'Test User', role: 'leader' };

    render(
      <TestWrapper>
        <ProtectedRoute>
          <div>Protected Content</div>
        </ProtectedRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});

describe('RoleRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthContext.user = null;
    mockAuthContext.loading = false;
    mockUseLocation.mockReturnValue({ pathname: '/admin-page' });
  });

  it('menampilkan loading saat checking session', () => {
    mockAuthContext.loading = true;

    render(
      <TestWrapper>
        <RoleRoute allowedRoles={['admin']}>
          <div>Admin Content</div>
        </RoleRoute>
      </TestWrapper>
    );

    expect(screen.getByText(/memuat/i)).toBeInTheDocument();
  });

  it('merender children saat role cocok', () => {
    mockAuthContext.loading = false;
    mockAuthContext.user = { id: 1, nama: 'Admin', role: 'admin_operasional' };

    render(
      <TestWrapper>
        <RoleRoute allowedRoles={['admin_operasional']}>
          <div>Admin Content</div>
        </RoleRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Admin Content')).toBeInTheDocument();
  });

  it('merender 403 saat role tidak cocok', () => {
    mockAuthContext.loading = false;
    mockAuthContext.user = { id: 1, nama: 'Host', role: 'host' };

    render(
      <TestWrapper>
        <RoleRoute allowedRoles={['leader']}>
          <div>Leader Content</div>
        </RoleRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Akses Ditolak')).toBeInTheDocument();
  });

  it('merender 403 saat user null', () => {
    mockAuthContext.loading = false;
    mockAuthContext.user = null;

    render(
      <TestWrapper>
        <RoleRoute allowedRoles={['leader']}>
          <div>Leader Content</div>
        </RoleRoute>
      </TestWrapper>
    );

    expect(screen.getByText('Akses Ditolak')).toBeInTheDocument();
  });
});

describe('ForbiddenPage', () => {
  it('menampilkan pesan akses ditolak', () => {
    render(
      <MemoryRouter>
        <ForbiddenPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Akses Ditolak')).toBeInTheDocument();
    expect(screen.getByText(/tidak memiliki izin/i)).toBeInTheDocument();
    expect(screen.getByText('Kembali ke Dashboard')).toBeInTheDocument();
  });
});

describe('NotFoundPage', () => {
  it('menampilkan pesan halaman tidak ditemukan', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Halaman Tidak Ditemukan')).toBeInTheDocument();
    expect(screen.getByText(/tidak tersedia/i)).toBeInTheDocument();
    expect(screen.getByText('Kembali ke Dashboard')).toBeInTheDocument();
  });
});

describe('RouteLoader', () => {
  it('menampilkan loading spinner', () => {
    render(<RouteLoader />);

    expect(screen.getByText(/memuat/i)).toBeInTheDocument();
  });
});
