import api from './client';

export async function login(email, password) {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
}

export async function logout() {
  const response = await api.post('/auth/logout');
  return response.data;
}

export async function getMe() {
  const response = await api.get('/auth/me');
  return response.data;
}

export async function changePassword(passwordLama, passwordBaru) {
  const response = await api.put('/auth/me/password', {
    password_lama: passwordLama,
    password_baru: passwordBaru,
  });
  return response.data;
}
