import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

import api from '@/api/client';
import { RunAnalysisDialog } from '@/features/analisis/AnalisisCommon';

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <RunAnalysisDialog open onClose={() => {}} />
    </QueryClientProvider>,
  );
}

describe('Dialog jalankan analisis - level analisis', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({
      data: {
        data: {
          id_run: 9,
          parameter: { periode_mulai: '2025-10-01', periode_akhir: '2026-10-31', level: 'jenis' },
          preprocessing: { total_input: 100, total_output: 95 },
          segmen_stats: {},
          statistik: { total_rules: 8, total_rekomendasi: 4 },
        },
      },
    });
  });

  it('menyediakan pilihan level jenis dan SKU', async () => {
    renderDialog();

    const pilihan = await screen.findByLabelText('Level analisis');
    const nilai = [...pilihan.options].map((o) => o.value);
    expect(nilai).toContain('jenis');
    expect(nilai).toContain('produk');
    // Bawaan analisis memakai level jenis
    expect(pilihan.value).toBe('jenis');
  });

  it('menyimpan parameter bawaan level jenis, support 2%, confidence 30%', async () => {
    renderDialog();

    fireEvent.click(screen.getByRole('button', { name: /Mulai Analisis/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [, body] = api.post.mock.calls[0];
    expect(body.level).toBe('jenis');
    expect(body.min_support).toBe(0.02);
    expect(body.min_confidence).toBe(0.3);
  });

  it('mengirim level jenis saat dipilih', async () => {
    renderDialog();

    const pilihan = await screen.findByLabelText('Level analisis');
    fireEvent.change(pilihan, { target: { value: 'jenis' } });
    fireEvent.click(screen.getByRole('button', { name: /Mulai Analisis/i }));

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [, body] = api.post.mock.calls[0];
    expect(body.level).toBe('jenis');
  });

  it('menampilkan level analisis pada ringkasan hasil', async () => {
    renderDialog();

    const pilihan = await screen.findByLabelText('Level analisis');
    fireEvent.change(pilihan, { target: { value: 'jenis' } });
    fireEvent.click(screen.getByRole('button', { name: /Mulai Analisis/i }));

    await waitFor(() => expect(screen.getByText('Per jenis produk')).toBeTruthy());
  });
});
