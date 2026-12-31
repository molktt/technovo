import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiGet, apiPost, apiPatch, useAuthMock } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  useAuthMock: vi.fn(),
}));

vi.mock('@/api/client', () => ({ default: { get: apiGet, post: apiPost, patch: apiPatch } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: useAuthMock }));

import { JadwalLivePage } from '@/features/live/LivePages';

function renderPage(role) {
  useAuthMock.mockReturnValue({ user: { id_user: role === 'leader' ? 1 : 2, role } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><JadwalLivePage /></QueryClientProvider>);
}

describe('JadwalLivePage berdasarkan role', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiGet.mockImplementation(async (path) => {
      if (path === '/platform') return { data: { data: [{ id_platform: 1, nama_platform: 'TikTok', jenis: 'live' }] } };
      if (path === '/users') return { data: { data: [{ id_user: 2, nama: 'Host Satu' }] } };
      if (path === '/jadwal-live') return { data: { data: [{ id_jadwal: 7, id_host: 2, nama_host: 'Host Satu', id_platform: 1, nama_platform: 'TikTok', judul: 'Live Pagi', tanggal: '2026-10-23', jam_mulai: '10:00:00', jam_selesai: '12:00:00', status: 'terjadwal' }], meta: { page: 1, limit: 10, total: 1 } } };
      throw new Error(`Endpoint tak terduga: ${path}`);
    });
    apiPost.mockResolvedValue({ data: { data: { id_jadwal: 8 } } });
  });

  it('Leader dapat membuka form dan menyimpan jadwal untuk Host', async () => {
    renderPage('leader');
    fireEvent.click(await screen.findByRole('button', { name: /Tambah Jadwal/ }));
    fireEvent.change(screen.getByLabelText('Host'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Platform Live'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: 'Live Baru' } });
    fireEvent.change(screen.getByLabelText('Tanggal'), { target: { value: '2026-10-24' } });
    fireEvent.change(screen.getByLabelText('Jam mulai'), { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText('Jam selesai'), { target: { value: '12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Jadwal' }));

    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/jadwal-live', expect.objectContaining({
      id_host: 2,
      id_platform: 1,
      judul: 'Live Baru',
    })));
  });

  it('Host dapat melihat jadwal yang ditugaskan tanpa aksi tulis', async () => {
    renderPage('host');

    expect(await screen.findByText('Live Pagi')).toBeInTheDocument();
    expect(screen.getByText('Host Satu')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tambah Jadwal/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Aksi')).not.toBeInTheDocument();
    expect(apiGet).not.toHaveBeenCalledWith('/users', expect.anything());
  });
});
