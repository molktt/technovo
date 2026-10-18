import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '@/api/client';
import { queryClient } from '@/lib/queryClient';

// Key untuk localStorage
const TOKEN_KEY = 'technovo_token';
const USER_KEY = 'technovo_user';

const AuthContext = createContext(null);

/**
 * AuthProvider - menyimpan state autentikasi aplikasi
 * - Token dan user di simpan di localStorage
 * - Saat load, validasi token dengan GET /auth/me
 * - Logout membersihkan token dan cache TanStack Query
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  // Validasi sesi saat aplikasi dimuat
  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = localStorage.getItem(USER_KEY);

    if (storedToken) {
      // Ada token tersimpan, validasi dengan backend
      validateSession(storedToken, storedUser);
    } else {
      setLoading(false);
    }
  }, []);

  /**
   * Validasi sesi dengan backend
   */
  const validateSession = useCallback(async (_tokenToValidate, _storedUser) => {
    try {
      const response = await api.get('/auth/me');
      const userData = response.data.data;

      // Simpan user terbaru
      setUser(userData);
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
    } catch {
      // Token tidak valid, bersihkan sesi
      clearSession();
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Login user
   * @param {string} email
   * @param {string} password
   * @returns {Object} Data user
   */
  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const { token: newToken, user: userData } = response.data.data;

    // Simpan token dan user
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));

    setToken(newToken);
    setUser(userData);

    return userData;
  }, []);

  /**
   * Logout user
   * - Panggil API logout
   * - Bersihkan token dan user dari localStorage
   * - Bersihkan cache TanStack Query
   */
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Abaikan error logout API
    } finally {
      clearSession();
    }
  }, []);

  /**
   * Bersihkan sesi (tanpa panggil API)
   */
  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    setToken(null);
    setUser(null);

    // Bersihkan cache TanStack Query
    queryClient.clear();
  }, []);

  /**
   * Update data user
   */
  const updateUser = useCallback((userData) => {
    setUser(userData);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
  }, []);

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    login,
    logout,
    updateUser,
    clearSession,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook untuk mengakses auth context
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return context;
}

export default AuthContext;
