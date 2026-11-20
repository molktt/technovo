import api from '@/api/client';

export async function getMarketplaceImportProfiles() {
  const response = await api.get('/import/marketplace/profil');
  return response.data?.data || [];
}

export async function previewMarketplaceImport(formData) {
  const response = await api.post('/import/marketplace/pratinjau', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data?.data || {};
}

export async function submitMarketplaceImport(formData) {
  const response = await api.post('/import/marketplace', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
