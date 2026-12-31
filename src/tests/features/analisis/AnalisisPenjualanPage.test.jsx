import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/components/charts', () => ({
  AreaTrendChart: ({ data, name1 }) => (
    <div data-testid="trend-chart" data-name={name1} data-length={data?.length || 0}>Tren</div>
  ),
  GrowthBarChart: ({ data }) => <div data-testid="growth-chart" data-length={data?.length || 0}>Growth</div>,
  GroupedBarChart: ({ data }) => <div data-testid="grouped-chart" data-length={data?.length || 0}>Grouped</div>,
  DonutChart: ({ data }) => <div data-testid="donut-chart" data-length={data?.length || 0}>Donut</div>,
  HorizontalBarChart: ({ data }) => <div data-testid="hbar-chart" data-length={data?.length || 0}>HBar</div>,
}));

import api from '@/api/client';
import { AnalisisPenjualanPage } from '@/features/analisis/AnalisisPenjualanPage';

// Menampilkan query string saat ini untuk memeriksa navigasi tab
function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

function renderPage(path = '/analisis/penjualan?tab=produk') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <LocationDisplay />
        <Routes>
          <Route path="/analisis/penjualan" element={<AnalisisPenjualanPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Parameter untuk satu dimensi pada endpoint penjualan (panggilan terakhir) */
function penjualanParams(dimensi) {
  const calls = api.get.mock.calls.filter(([path, options]) => (
    path === '/analisis/penjualan' && options.params.dimensi === dimensi
  ));
  return calls.length ? calls[calls.length - 1][1].params : {};
}

describe('AnalisisPenjualanPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockResolvedValue({ data: { data: { id_run: 9 } } });
  });

  // ==================== Rendering ====================

  it('menampilkan judul halaman', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByText('Analisis Penjualan')).toBeInTheDocument();
    expect(screen.getByText(/Analisis tren, produk/)).toBeInTheDocument();
  });

  it('menampilkan skeleton saat data sedang dimuat', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  // ==================== Tab Switching ====================

  it('tab default ke ringkasan saat tidak ada query string', async () => {
    api.get.mockResolvedValue({ data: { data: { tren_bulanan: [], perbandingan_mingguan: [] } } });
    renderPage('/analisis/penjualan');
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /ringkasan/i })).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('mengubah query string saat tab berubah', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    const produkTab = screen.getByRole('tab', { name: /produk/i });
    fireEvent.click(produkTab);
    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('tab=produk');
    });
  });

  it('menampilkan tab Pelanggan untuk segmentasi RFM', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan');
    expect(screen.getByRole('tab', { name: /pelanggan/i })).toBeInTheDocument();
  });

  // ==================== API Call Params ====================

  it('mengirim dimensi=ringkasan untuk tab ringkasan', async () => {
    api.get.mockResolvedValue({ data: { data: { tren_bulanan: [], perbandingan_mingguan: [] } } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(penjualanParams('ringkasan')).toMatchObject({ dimensi: 'ringkasan' });
  });

  it('mengirim dimensi dan periode tanggal untuk tab produk', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=produk');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    const params = penjualanParams('produk');
    expect(params).toMatchObject({ dimensi: 'produk' });
    expect(params.dari).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(params.sampai).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('mengirim dimensi=platform saat tab platform aktif', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=platform');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(api.get).toHaveBeenCalledWith('/analisis/penjualan', expect.objectContaining({
      params: expect.objectContaining({ dimensi: 'platform' }),
    }));
  });

  it('mengirim dimensi=kategori saat tab kategori aktif', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=kategori');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(api.get).toHaveBeenCalledWith('/analisis/penjualan', expect.objectContaining({
      params: expect.objectContaining({ dimensi: 'kategori' }),
    }));
  });

  it('mengirim dimensi=pelanggan dengan id_run saat tab pelanggan aktif', async () => {
    api.get.mockResolvedValue({ data: { data: { segmen: [], ringkasan: {} } } });
    renderPage('/analisis/penjualan?tab=pelanggan');
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/analisis/penjualan', expect.objectContaining({
      params: expect.objectContaining({ dimensi: 'pelanggan', id_run: '9' }),
    })));
  });

  // ==================== Level dan parameter analisis ====================

  it('menjalankan analisis dengan level jenis, support 2%, confidence 30%', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=produk');

    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [, body] = api.post.mock.calls[0];
    expect(body.level).toBe('jenis');
    expect(body.min_support).toBe(0.02);
    expect(body.min_confidence).toBe(0.3);
    expect(body.periode_mulai).toBe('2025-10-01');
    expect(body.periode_akhir).toBe('2026-10-31');
  });

  it('menyediakan pemilih level jenis dan SKU', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=produk');

    const pilihan = await screen.findByLabelText('Level analisis');
    expect([...pilihan.options].map((o) => o.value)).toEqual(expect.arrayContaining(['jenis', 'produk']));
    expect(pilihan.value).toBe('jenis');
  });

  it('menjalankan analisis ulang dengan level SKU saat dipilih', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=produk');

    const pilihan = await screen.findByLabelText('Level analisis');
    fireEvent.change(pilihan, { target: { value: 'produk' } });

    await waitFor(() => {
      const level = api.post.mock.calls.map(([, body]) => body.level);
      expect(level).toContain('produk');
    });
  });

  // ==================== Empty States ====================

  it('menampilkan empty state saat produk tidak ada', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=produk');
    expect(await screen.findByText('Belum ada data penjualan pada periode ini')).toBeInTheDocument();
  });

  it('menampilkan empty state untuk tab platform', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=platform');
    expect((await screen.findAllByText('Belum ada data penjualan pada periode ini')).length).toBeGreaterThan(0);
  });

  it('menampilkan empty state untuk tab kategori', async () => {
    api.get.mockResolvedValue({ data: { data: [] } });
    renderPage('/analisis/penjualan?tab=kategori');
    expect((await screen.findAllByText('Belum ada data penjualan pada periode ini')).length).toBeGreaterThan(0);
  });

  // ==================== Error State ====================

  it('menampilkan pesan error dan aksi coba lagi', async () => {
    api.get.mockRejectedValue(new Error('Backend mati'));
    renderPage('/analisis/penjualan?tab=produk');
    expect(await screen.findByText('Backend mati')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeInTheDocument();
  });

  it('retry tombol memanggil ulang API', async () => {
    api.get.mockImplementation(async (path, options) => {
      if (options?.params?.dimensi === 'produk') throw new Error('Error');
      return { data: { data: [] } };
    });
    renderPage('/analisis/penjualan?tab=produk');
    await screen.findByText('Error');
    fireEvent.click(screen.getByRole('button', { name: 'Coba Lagi' }));
    await waitFor(() => {
      const calls = api.get.mock.calls.filter(([, options]) => options?.params?.dimensi === 'produk');
      expect(calls.length).toBeGreaterThan(1);
    });
  });

  // ==================== Periode ====================

  it('pilihan periode menampilkan rentang tanggal', async () => {
    api.get.mockResolvedValue({ data: { data: { tren_bulanan: [], perbandingan_mingguan: [] } } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => expect(screen.getByLabelText('Tanggal mulai periode')).toBeInTheDocument());
    expect(screen.getByLabelText('Tanggal mulai periode').value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByLabelText('Tanggal akhir periode').value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('mengirim periode tanggal ke tab ringkasan', async () => {
    api.get.mockResolvedValue({ data: { data: { tren_bulanan: [], perbandingan_mingguan: [] } } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    const params = penjualanParams('ringkasan');
    expect(params).toMatchObject({ dimensi: 'ringkasan' });
    expect(params.dari).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(params.sampai).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('mengubah periode dan mengirim tanggal baru ke backend', async () => {
    api.get.mockResolvedValue({ data: { data: { tren_bulanan: [], perbandingan_mingguan: [] } } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    const input = await screen.findByLabelText('Tanggal mulai periode');
    fireEvent.change(input, { target: { value: '2026-01-01' } });
    await waitFor(() => {
      expect(penjualanParams('ringkasan').dari).toBe('2026-01-01');
    });
  });

  // ==================== Data Display ====================

  it('menampilkan data produk dalam tabel', async () => {
    const produkData = [
      {
        id_produk: 1,
        nama_produk: 'Laptop X',
        kode_sku: 'LX001',
        nama_kategori: 'Laptop',
        total_terjual: 10,
        total_penjualan: 15000000,
        pertumbuhan: 12,
      },
    ];
    api.get.mockImplementation(async (path, options) => {
      if (options?.params?.dimensi === 'produk') {
        return { data: { data: produkData, meta: { rata_pertumbuhan: 12 } } };
      }
      return { data: { data: [] } };
    });
    renderPage('/analisis/penjualan?tab=produk');
    await waitFor(() => {
      expect(screen.getByText('Laptop X')).toBeInTheDocument();
    });
    expect(screen.getByText('Laptop')).toBeInTheDocument();
  });

  it('menampilkan data platform dalam grafik', async () => {
    const platformData = [
      { id_platform: 1, nama_platform: 'Shopee', marketplace: 8000000, live: 2000000, total: 10000000, persentase: 100 },
    ];
    api.get.mockResolvedValue({ data: { data: platformData } });
    renderPage('/analisis/penjualan?tab=platform');
    await waitFor(() => {
      expect(screen.getByTestId('donut-chart')).toBeInTheDocument();
    });
  });

  it('tab Ringkasan menampilkan grafik tren bulanan dan tren jumlah transaksi', async () => {
    const ringkasanData = {
      ringkasan: {},
      tren_bulanan: [
        {
          bulan: '2026-01',
          marketplace: { total: 260000000, pertumbuhan: null },
          live: { total: 105000000, pertumbuhan: null },
        },
        {
          bulan: '2026-02',
          marketplace: { total: 270000000, pertumbuhan: 3.8 },
          live: { total: 110000000, pertumbuhan: 4.7 },
        },
      ],
      perbandingan_mingguan: [
        {
          minggu_ke: 1,
          marketplace: { total: 60000000, jumlah_transaksi: 138 },
          live: { total: 17000000, jumlah_sesi: 15 },
        },
      ],
    };
    api.get.mockResolvedValue({ data: { data: ringkasanData } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => {
      expect(screen.getByTestId('growth-chart')).toBeInTheDocument();
    });
    expect(screen.getByText('Tren Penjualan')).toBeInTheDocument();
    expect(screen.getByText('Tren Jumlah Transaksi')).toBeInTheDocument();
    const charts = screen.getAllByTestId('trend-chart');
    expect(charts).toHaveLength(2);
    // Grafik kedua memakai jumlah transaksi, bukan omzet
    expect(charts[1]).toHaveAttribute('data-name', 'Transaksi Marketplace');
    expect(charts[1]).toHaveAttribute('data-length', '1');
  });

  it('tab Ringkasan melewati bulan dengan pertumbuhan null', async () => {
    const ringkasanData = {
      tren_bulanan: [
        { bulan: '2026-01', marketplace: { total: 100, pertumbuhan: null }, live: { total: 50, pertumbuhan: null } },
        { bulan: '2026-02', marketplace: { total: 200, pertumbuhan: 10 }, live: { total: 60, pertumbuhan: 20 } },
      ],
      perbandingan_mingguan: [],
    };
    api.get.mockResolvedValue({ data: { data: ringkasanData } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => {
      expect(screen.getByTestId('growth-chart')).toHaveAttribute('data-length', '1');
    });
  });

  it('tab Ringkasan menampilkan insight bisnis dari data insight', async () => {
    const ringkasanData = {
      tren_bulanan: [],
      perbandingan_mingguan: [],
      insight: {
        produk: [{ nama_produk: 'Laptop X', qty: 10, pertumbuhan: 18 }],
        kategori: [],
        platform: [],
        jam: [],
      },
    };
    api.get.mockResolvedValue({ data: { data: ringkasanData } });
    renderPage('/analisis/penjualan?tab=ringkasan');
    await waitFor(() => {
      expect(screen.getByText('Insight Bisnis')).toBeInTheDocument();
    });
    expect(screen.getByText(/Laptop X meningkat 18%/)).toBeInTheDocument();
  });

  // ==================== Tab Produk (Apriori) ====================

  it('tab Produk menampilkan pola pembelian dari Apriori', async () => {
    api.get.mockImplementation(async (path) => {
      if (path === '/analisis/itemset') {
        return {
          data: {
            data: [{
              level: 2,
              item_names: ['Laptop ASUS', 'SSD Kingston 512GB'],
              jumlah_transaksi: 89,
              support: 0.12,
            }],
            meta: { total: 1 },
          },
        };
      }
      if (path === '/analisis/aturan') {
        return {
          data: {
            data: [{
              antecedent_names: ['Laptop ASUS'],
              consequent_names: ['SSD Kingston 512GB'],
              lift: 3.15,
              confidence: 0.82,
            }],
            meta: { total: 1 },
          },
        };
      }
      return { data: { data: [] } };
    });
    renderPage('/analisis/penjualan?tab=produk');
    await waitFor(() => {
      expect(screen.getByText('Apa Artinya untuk Bisnis Anda')).toBeInTheDocument();
    });
    expect(screen.getByText('Frekuensi Kombinasi Pembelian')).toBeInTheDocument();
    expect(screen.getByText('Kekuatan Hubungan Pembelian')).toBeInTheDocument();
    expect(screen.getByText(/Laptop ASUS \+ SSD Kingston 512GB/)).toBeInTheDocument();
    expect(screen.getByText(/89 kali terjadi dalam satu transaksi/)).toBeInTheDocument();
  });

  // ==================== Tab Pelanggan ====================

  it('tab Pelanggan menampilkan ringkasan segmen RFM', async () => {
    const pelangganData = {
      segmen: [
        {
          segmen: 'Champions',
          jumlah_pelanggan: 3,
          persentase: 18.8,
          total_monetary: 21500000,
          rata_monetary: 7166666,
          rata_frequency: 5,
          total_transaksi: 15,
          nilai_per_order: 1433333,
          kontribusi_persen: 45,
          skor_kebaruan: 4.5,
          skor_frekuensi: 4.5,
          skor_nilai: 4.3,
          platform_favorit: 'Shopee',
          kota_terbanyak: 'Jakarta',
        },
      ],
      ringkasan: {
        total_pelanggan: 16,
        total_monetary: 144900000,
        total_transaksi: 178,
        rata_belanja: 9056250,
        rata_transaksi: 11.1,
      },
    };
    api.get.mockImplementation(async (path) => {
      if (path === '/analisis/penjualan') {
        return { data: { data: pelangganData } };
      }
      return { data: { data: [] } };
    });
    renderPage('/analisis/penjualan?tab=pelanggan');
    await waitFor(() => {
      expect(screen.getByText('Distribusi Segmen Pelanggan')).toBeInTheDocument();
    });
    expect(screen.getByText('Total Pelanggan')).toBeInTheDocument();
    expect(screen.getAllByText('Champion').length).toBeGreaterThan(0);
    expect(screen.getByText('Detail Karakteristik Tiap Segmen')).toBeInTheDocument();
    // Tiga grafik karakteristik (kebaruan, frekuensi, nilai belanja)
    expect(screen.getAllByTestId('hbar-chart')).toHaveLength(3);
    expect(screen.getByText('Kebaruan')).toBeInTheDocument();
    expect(screen.getByText('Frekuensi')).toBeInTheDocument();
    expect(screen.getByText('Nilai Belanja')).toBeInTheDocument();
  });
});
