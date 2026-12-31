import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  user: { role: 'leader' },
}));

vi.mock('@/api/client', () => ({ default: { get: mocks.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));

import api from '@/api/client';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><DashboardPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = { role: 'leader' };
    api.get.mockResolvedValue({ data: { data: {} } });
  });

  it.each([
    ['leader', '/dashboard/leader'],
    ['admin_operasional', '/dashboard/admin'],
    ['host', '/dashboard/host'],
  ])('mengambil data endpoint untuk role %s', async (role, endpoint) => {
    mocks.user = { role };
    renderPage();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(endpoint, { params: { hari: 30 } });
    });
  });

  it('mengirim ulang permintaan saat periode berubah', async () => {
    renderPage();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/dashboard/leader', { params: { hari: 30 } }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Periode dashboard' }), { target: { value: '7' } });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/dashboard/leader', { params: { hari: 7 } }));
  });

  it('menampilkan banner host bila ada sesi yang belum dilaporkan', async () => {
    mocks.user = { role: 'host' };
    api.get.mockResolvedValue({ data: { data: { sesi_belum_dilaporkan: [{ id_jadwal: 2 }] } } });
    renderPage();
    expect(await screen.findByText('Ada 1 sesi yang belum dilaporkan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Isi Laporan' })).toHaveAttribute('href', '/laporan-live');
  });

  it('tidak menampilkan banner host bila tidak ada sesi yang belum dilaporkan', async () => {
    mocks.user = { role: 'host' };
    api.get.mockResolvedValue({ data: { data: { sesi_belum_dilaporkan: [] } } });
    renderPage();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByText(/sesi yang belum dilaporkan/i)).not.toBeInTheDocument();
  });

  it('menampilkan loading dan error state', async () => {
    api.get.mockReturnValue(new Promise(() => {}));
    const view = renderPage();
    expect(screen.getByLabelText('Memuat dashboard')).toBeInTheDocument();
    view.unmount();

    api.get.mockRejectedValue(new Error('Backend bermasalah'));
    renderPage();
    expect(await screen.findByText('Backend bermasalah')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
  });
});
