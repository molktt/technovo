import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn() } }));

import api from '@/api/client';
import { AnalisisLivePage } from '@/features/analisis/AnalisisLivePage';

const PERFORMA = {
  ringkasan: {
    jumlah_sesi: 40,
    jumlah_platform: 2,
    total_penjualan: 954300000,
    total_views: 142850,
    total_orders: 210,
    total_produk_terjual: 320,
    engagement_rate: 4.8,
    rata_penjualan: 23857500,
    rata_views: 3571,
  },
  per_hari: [
    { hari: 'Monday', jumlah_sesi: 6, total_penjualan: 300000000, rata_penjualan: 50000000, total_views: 20000, engagement_rate: 3 },
    { hari: 'Tuesday', jumlah_sesi: 5, total_penjualan: 250000000, rata_penjualan: 50000000, total_views: 18000, engagement_rate: 3.5 },
  ],
  per_jam: [{ jam_mulai: 19, jumlah_sesi: 9, total_penjualan: 400000000, rata_penjualan: 44444444, total_views: 60000, engagement_rate: 5 }],
  per_platform: [
    {
      id_platform: 1,
      nama_platform: 'Tokopedia Live',
      jumlah_sesi: 20,
      total_penjualan: 500000000,
      rata_penjualan: 25000000,
      total_views: 80000,
      engagement_rate: 6.1,
      persentase: 52.4,
      total_orders: 120,
    },
  ],
  per_hari_platform: [
    { hari: 'Monday', id_platform: 1, nama_platform: 'Tokopedia Live', jumlah_sesi: 6, total_penjualan: 300000000, total_views: 20000 },
    { hari: 'Tuesday', id_platform: 1, nama_platform: 'Tokopedia Live', jumlah_sesi: 5, total_penjualan: 250000000, total_views: 18000 },
  ],
  slot_terbaik: [
    {
      hari: 'Monday',
      jam_mulai: 19,
      nama_platform: 'Tokopedia Live',
      jumlah_sesi: 4,
      rata_penjualan: 60000000,
      total_penjualan: 240000000,
      total_views: 50000,
      engagement_rate: 7.5,
    },
  ],
  produk_terlaris: [
    { id_produk: 1, kode_sku: 'ASUS-01', nama_produk: 'ASUS Vivobook', total_terjual: 124, total_penjualan: 248000000, jumlah_sesi: 9 },
  ],
};

describe('Analisis Live', () => {
  beforeEach(() => {
    api.get.mockImplementation(async (url) => {
      if (url === '/platform') {
        return { data: { data: [{ id_platform: 1, nama_platform: 'Tokopedia Live' }] } };
      }
      if (url === '/analisis/performa-live') {
        return { data: { data: PERFORMA } };
      }
      return { data: { data: [] } };
    });
  });

  function renderPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <AnalisisLivePage />
      </QueryClientProvider>,
    );
  }

  it('menampilkan kartu ringkasan performa live', async () => {
    renderPage();

    await screen.findByText('Total Sesi Live');
    expect(screen.getByText('40')).toBeInTheDocument();
    expect(screen.getByText('142.850')).toBeInTheDocument();
    expect(screen.getByText('4,8%')).toBeInTheDocument();
    // Kartu ringkasan memakai satuan juta, dengan satuan pada subjudul
    expect(screen.getByText('Rp 954')).toBeInTheDocument();
    expect(screen.getByText(/Juta rupiah/)).toBeInTheDocument();
  });

  it('menampilkan tabel performa platform dan slot live terlaris', async () => {
    renderPage();

    await screen.findByText('Performa Platform Live');
    expect(screen.getAllByText('Tokopedia Live').length).toBeGreaterThan(0);
    expect(screen.getByText('6,1%')).toBeInTheDocument();

    await screen.findByText('Slot Live Terlaris');
    expect(screen.getByText('Senin')).toBeInTheDocument();
    expect(screen.getByText('19:00')).toBeInTheDocument();
  });

  it('menampilkan produk terlaris di live streaming', async () => {
    renderPage();

    await screen.findByText('Produk Terlaris di Live Streaming');
    expect(screen.getByText('ASUS Vivobook')).toBeInTheDocument();
    expect(screen.getByText('124 unit')).toBeInTheDocument();
  });

  it('menampilkan insight dan rekomendasi dari data yang ada', async () => {
    renderPage();

    await screen.findByText('Insight Live');
    expect(screen.getByText('Platform Terbaik')).toBeInTheDocument();
    expect(screen.getByText('Rekomendasi Tindakan')).toBeInTheDocument();
  });

  it('meminta data performa live dengan rentang periode', async () => {
    renderPage();

    await waitFor(() => {
      const panggilan = api.get.mock.calls.find((c) => c[0] === '/analisis/performa-live');
      expect(panggilan).toBeTruthy();
      expect(panggilan[1].params).toHaveProperty('dari');
      expect(panggilan[1].params).toHaveProperty('sampai');
    });
  });
});
