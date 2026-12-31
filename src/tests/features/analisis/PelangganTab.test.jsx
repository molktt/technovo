import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/charts', () => ({
  DonutChart: () => <div data-testid="donut-chart">Donut</div>,
  HorizontalBarChart: ({ data, height, barSize, labelWidth }) => (
    <div
      data-testid="hbar-chart"
      data-length={data?.length || 0}
      data-height={height}
      data-bar-size={barSize}
      data-label-width={labelWidth}
    >
      HBar
    </div>
  ),
}));

import api from '@/api/client';
import { PelangganTab } from '@/features/analisis/tabs/PelangganTab';

const SEGmen = [
  {
    segmen: 'Champions',
    jumlah_pelanggan: 120,
    persentase: 30,
    total_monetary: 120000000,
    kontribusi_persen: 40,
    nilai_per_order: 250000,
    platform_favorit: 'Tokopedia',
    kota_terbanyak: 'Bandung',
    rata_frequency: 3.2,
    skor_kebaruan: 4.5,
    skor_frekuensi: 4.2,
    skor_nilai: 4.1,
  },
  {
    segmen: 'At Risk',
    jumlah_pelanggan: 80,
    persentase: 20,
    total_monetary: 40000000,
    kontribusi_persen: 15,
    nilai_per_order: 180000,
    platform_favorit: 'Shopee',
    kota_terbanyak: 'Surabaya',
    rata_frequency: 1.8,
    skor_kebaruan: 2.1,
    skor_frekuensi: 2.4,
    skor_nilai: 2.2,
  },
  {
    segmen: 'Lost Customers',
    jumlah_pelanggan: 60,
    persentase: 15,
    total_monetary: 20000000,
    kontribusi_persen: 8,
    nilai_per_order: 120000,
    platform_favorit: 'Tokopedia',
    kota_terbanyak: 'Jakarta',
    rata_frequency: 1.1,
    skor_kebaruan: 1.4,
    skor_frekuensi: 1.6,
    skor_nilai: 1.3,
  },
];

function mockApi() {
  api.get.mockImplementation((path) => {
    if (path === '/analisis/penjualan') {
      return Promise.resolve({
        data: {
          data: {
            segmen: SEGmen,
            ringkasan: {
              total_pelanggan: 260,
              total_monetary: 180000000,
              total_transaksi: 900,
              rata_belanja: 692307,
              rata_transaksi: 3.5,
            },
            periode: {
              id_run: 40,
              periode_mulai: '2025-10-01',
              periode_akhir: '2026-10-31',
              total_transaksi: 3904,
            },
          },
        },
      });
    }
    return Promise.resolve({ data: { data: [] } });
  });
}

function renderTab() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <PelangganTab idRun="40" running={false} galat="" />
    </QueryClientProvider>,
  );
}

describe('PelangganTab - karakteristik RFM', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  it('menampilkan periode analisis dan jumlah transaksi yang dipakai', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText(/Periode analisis:/)).toBeTruthy();
    });

    const info = screen.getByText(/Periode analisis:/).textContent;
    expect(info).toContain('2025');
    expect(info).toContain('3.904');
    expect(info).toContain('transaksi dipakai');
  });

  it('menggambar grafik karakteristik dengan ukuran yang terbaca', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getAllByTestId('hbar-chart').length).toBeGreaterThan(0);
    });

    // Tiga grafik karakteristik (kebaruan, frekuensi, nilai belanja)
    const charts = screen.getAllByTestId('hbar-chart');
    expect(charts.length).toBe(3);

    for (const chart of charts) {
      // Tinggi minimum dan batang yang cukup tebal supaya grafik tidak kecil
      expect(Number(chart.getAttribute('data-height'))).toBeGreaterThanOrEqual(300);
      expect(Number(chart.getAttribute('data-bar-size'))).toBeGreaterThanOrEqual(30);
      expect(Number(chart.getAttribute('data-label-width'))).toBeGreaterThanOrEqual(160);
      // Tiap segmen punya satu batang
      expect(Number(chart.getAttribute('data-length'))).toBe(3);
    }
  });
});
