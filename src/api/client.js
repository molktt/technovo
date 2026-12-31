import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';
const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('technovo_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const isLoginRequest = error.config?.url?.includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('technovo_token');
      localStorage.removeItem('technovo_user');
      if (window.location.pathname !== '/login') window.location.assign('/login');
      return Promise.reject({ status, message: data?.message || 'Sesi berakhir, silakan login kembali' });
    }

    return Promise.reject({
      status: status || 0,
      message: data?.message || (status ? 'Terjadi kesalahan' : 'Tidak dapat terhubung ke server'),
      details: data?.details || null,
      data: data || null,
    });
  },
);

export default api;
