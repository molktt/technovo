import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      // 401 - Unauthorized: clear session and redirect to login
      if (status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
        return Promise.reject({ status, message: 'Sesi berakhir, silakan login kembali' });
      }

      // Transform error to uniform format
      const errorObj = {
        status,
        message: data.message || 'Terjadi kesalahan',
        details: data.details || null,
      };
      return Promise.reject(errorObj);
    }

    // Network error
    return Promise.reject({
      status: 0,
      message: 'Tidak dapat terhubung ke server',
      details: null,
    });
  }
);

export default api;
