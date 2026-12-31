import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/charts', () => ({
  HorizontalBarChart: ({ data, dataKey, labelKey, labelFormatter, labelWidth, barSize }) => (
    <div
      data-testid="hbar-chart"
      data-key={dataKey}
      data-length={data?.length || 0}
      data-labels={(data || []).map((d) => d[labelKey]).join('|')}
      data-has-label-formatter={typeof labelFormatter === 'function' ? 'yes' : 'no'}
      data-label-width={labelWidth}
      data-bar-size={barSize}
    >
      HBar
    </div>
  ),
}));

import api from '@/api/client';
import { ProdukTab } from '@/features/analisis/tabs/ProdukTab';

const ATURAN = [
  {
    id_aturan: 1,
    segmen: 'Semua',
    antecedent: [66],
    consequent: [94],
    antecedent_names: ['Laptop ASUS'],
    consequent_names: ['SSD Kingston 512GB'],
    jumlah_transaksi: 120,
    support: 0.0307,
    confidence: 0.72,
    lift: 3.15,
  },
  {
    id_aturan: 2,
    segmen: 'Semua',
    antecedent: [12, 13],
    consequent: [94],
    antecedent_names: ['Logitech K120', 'Logitech B100'],
    consequent_names: ['SSD Kingston 512GB'],
    jumlah_transaksi: 80,
    support: 0.0205,
    confidence: 0.66,
    lift: 2.4,
  },
];

const ITEMSET = [
  {
    level: 2,
    items: [66, 94],
    item_names: ['Laptop ASUS', 'SSD Kingston 512GB'],
    support: 0.0307,
    jumlah_transaksi: 120,
  },
];

function mockApi() {
  api.get.mockImplementation((path, options) => {
    const dimensi = options?.params?.dimensi;
    if (path === '/analisis/penjualan' && dimensi === 'produk') {
      return Promise.resolve({ data: { data: [], meta: { rata_pertumbuhan: 0 } } });
    }
    if (path === '/analisis/penjualan' && dimensi === 'lambat') {
      return Promise.resolve({ data: { data: [] } });
    }
    if (path === '/analisis/itemset') {
      return Promise.resolve({ data: { data: ITEMSET, meta: { total_transaksi: 3904 } } });
    }
    if (path === '/analisis/aturan') {
      return Promise.resolve({
        data: {
          data: ATURAN,
          meta: { total: ATURAN.length },
          ringkasan: {
            total_rules: ATURAN.length,
            segmen: 'Semua',
            level: 'jenis',
            periode_mulai: '2025-10-01',
            periode_akhir: '2026-10-31',
            total_transaksi: 3904,
            min_support: 0.02,
            min_confidence: 0.3,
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
      <ProdukTab dari="2025-10-01" sampai="2026-10-31" idRun="7" />
    </QueryClientProvider>,
  );
}

describe('ProdukTab - aturan asosiasi', () => {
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

  it('memakai aturan global untuk tabel dan grafik kekuatan hubungan', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText('Laptop ASUS')).toBeTruthy();
    });

    const charts = screen.getAllByTestId('hbar-chart');
    expect(charts.length).toBe(2);

    // Grafik kekuatan hubungan memakai aturan global
    const grafikLift = charts[1];
    expect(grafikLift.getAttribute('data-length')).toBe(String(ATURAN.length));
    expect(grafikLift.getAttribute('data-labels')).toContain('Laptop ASUS');

    // Tabel berisi kolom aturan global
    expect(screen.getAllByText('SSD Kingston 512GB').length).toBeGreaterThan(0);
    expect(screen.getByText('120')).toBeTruthy();
    expect(screen.getByText('3,07%')).toBeTruthy();
    expect(screen.getByText('3,15x')).toBeTruthy();
  });

  it('memakai frequent itemset untuk grafik frekuensi dan kartu combinations', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText('Laptop ASUS')).toBeTruthy();
    });

    const charts = screen.getAllByTestId('hbar-chart');

    // Grafik frekuensi memakai frequent itemset, bukan aturan asosiasi
    const grafikFrekuensi = charts[0];
    expect(grafikFrekuensi.getAttribute('data-length')).toBe(String(ITEMSET.length));
    expect(grafikFrekuensi.getAttribute('data-labels')).toBe('Laptop ASUS + SSD Kingston 512GB');

    // Kartu "Paling sering dibeli bersama" memakai itemset yang sama
    expect(screen.getByText('Laptop ASUS + SSD Kingston 512GB')).toBeTruthy();
  });

  it('tidak menambahkan aturan per segmen ke tabel', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText('Laptop ASUS')).toBeTruthy();
    });

    const requestAturan = api.get.mock.calls.find(([path]) => path === '/analisis/aturan');
    expect(requestAturan[1].params).toEqual({ id_run: '7', page: 1, limit: 10 });
    // segmen tidak dikirim, sehingga backend memakai aturan global
    expect(requestAturan[1].params.segmen).toBeUndefined();
  });

  it('memakai label yang dipotong supaya tidak terpotong di grafik', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText('Laptop ASUS')).toBeTruthy();
    });

    for (const chart of screen.getAllByTestId('hbar-chart')) {
      // Sumbu label punya formatter, sehingga label panjang dipotong rapi
      expect(chart.getAttribute('data-has-label-formatter')).toBe('yes');
      expect(Number(chart.getAttribute('data-label-width'))).toBeGreaterThanOrEqual(200);
      expect(Number(chart.getAttribute('data-bar-size'))).toBeGreaterThanOrEqual(20);
    }
  });

  it('menampilkan parameter analisis dari run yang dipakai', async () => {
    renderTab();

    await waitFor(() => {
      expect(screen.getByText('Laptop ASUS')).toBeTruthy();
    });

    // Badge memuat level, support, confidence, dan batas efektif dari run yang sama
    const badge = screen.getByText(/support 2%/);
    expect(badge.textContent).toContain('level per jenis produk');
    expect(badge.textContent).toContain('confidence 30%');
    // Batas efektif = max(min_count 2, ceil(0,02 x 3.904)) = 79 transaksi
    expect(badge.textContent).toContain('batas efektif 79 transaksi');
  });

  it('menampilkan level analisis yang dipakai run', async () => {
    api.get.mockImplementation((path, options) => {
      const dimensi = options?.params?.dimensi;
      if (path === '/analisis/penjualan' && dimensi === 'produk') {
        return Promise.resolve({ data: { data: [], meta: { rata_pertumbuhan: 0 } } });
      }
      if (path === '/analisis/penjualan' && dimensi === 'lambat') {
        return Promise.resolve({ data: { data: [] } });
      }
      if (path === '/analisis/itemset') {
        return Promise.resolve({ data: { data: ITEMSET, meta: { total_transaksi: 3904 } } });
      }
      if (path === '/analisis/aturan') {
        return Promise.resolve({
          data: {
            data: ATURAN,
            meta: { total: ATURAN.length },
            ringkasan: {
              total_rules: ATURAN.length,
              segmen: 'Semua',
              level: 'jenis',
              periode_mulai: '2025-10-01',
              periode_akhir: '2026-10-31',
              total_transaksi: 3904,
              min_support: 0.02,
              min_confidence: 0.3,
            },
          },
        });
      }
      return Promise.resolve({ data: { data: [] } });
    });

    renderTab();

    await waitFor(() => {
      expect(screen.getByText(/Periode analisis:/)).toBeTruthy();
    });

    expect(screen.getByText(/level analisis/).textContent).toContain('per jenis produk');
  });
});
