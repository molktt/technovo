import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), patch: vi.fn() } }));

import api from '@/api/client';
import { PusatRekomendasiPage } from '@/features/analisis/PusatRekomendasi';

function kartu(overrides = {}) {
  return {
    kunci: 'kunci-1',
    jenis: 'cross_sell',
    kategori: 'produk',
    sumber: 'Apriori · cross-sell',
    sumber_kode: 'apriori',
    prioritas: 'tinggi',
    judul: 'RAM → SSD',
    masalah: 'Pelanggan yang membeli RAM sering juga membeli SSD.',
    angka: [
      { label: 'Support', nilai: '3,1%' },
      { label: 'Confidence', nilai: '54,5%' },
      { label: 'Transaksi', nilai: '206' },
    ],
    aksi: 'Saat pelanggan membeli RAM, tawarkan juga SSD.',
    detail: null,
    sudah_dijalankan: false,
    ditandai_pada: null,
    ...overrides,
  };
}

const REKOMENDASI = [
  kartu(),
  kartu({
    kunci: 'kunci-2',
    jenis: 'tren_kategori',
    kategori: 'penjualan',
    sumber: 'Tren Kategori',
    sumber_kode: 'tren',
    judul: 'Kategori Chromebook turun 25,5%',
    masalah: 'Penjualan turun dari Rp 11.101.600 ke Rp 8.266.000.',
    angka: [
      { label: 'Omzet 2026-09', nilai: 'Rp 11.101.600' },
      { label: 'Omzet 2026-10', nilai: 'Rp 8.266.000' },
    ],
  }),
  kartu({
    kunci: 'kunci-3',
    jenis: 'targeting_segmen',
    kategori: 'pelanggan',
    sumber: 'RFM · segmentasi',
    sumber_kode: 'rfm',
    prioritas: 'sedang',
    judul: 'Fokuskan promosi pada pelanggan Unggulan',
    masalah: 'Segmen Pelanggan Unggulan perlu ditangani dengan strategi tersendiri.',
    angka: [
      { label: 'Pelanggan', nilai: '142' },
      { label: 'Transaksi', nilai: '1.240' },
    ],
  }),
  kartu({
    kunci: 'kunci-4',
    jenis: 'waktu_platform',
    kategori: 'live',
    sumber: 'Jadwal Live',
    sumber_kode: 'live',
    prioritas: 'sedang',
    judul: 'Slot 1: Jumat jam 19',
    masalah: '12 sesi live tercatat pada slot ini.',
    angka: [
      { label: 'Sesi', nilai: '12 kali' },
      { label: 'Rata-rata per sesi', nilai: 'Rp 8.400.000' },
    ],
  }),
  kartu({
    kunci: 'kunci-5',
    jenis: 'personalisasi',
    kategori: 'pelanggan',
    sumber: 'Apriori · personalisasi',
    sumber_kode: 'apriori',
    prioritas: 'rendah',
    judul: 'Menawarkan SSD pada pelanggan Unggulan',
    masalah: 'Pelanggan Unggulan sering membeli RAM.',
    angka: [
      { label: 'Confidence', nilai: '42%' },
      { label: 'Transaksi', nilai: '210' },
    ],
    detail: {
      aturan: [
        { beli: 'RAM', tawarkan: 'SSD', jumlah_transaksi: 20, keyakinan: 0.42 },
        { beli: 'Mouse', tawarkan: 'SSD', jumlah_transaksi: 12, keyakinan: 0.3 },
      ],
    },
  }),
  kartu({
    kunci: 'kunci-6',
    jenis: 'stok_persediaan',
    kategori: 'produk',
    sumber: 'Analisis Stok',
    sumber_kode: 'stok',
    prioritas: 'tinggi',
    judul: 'Stok Mouse Kabel menumpuk',
    masalah: 'Persediaan Mouse Kabel setara 180 hari.',
    angka: [
      { label: 'Stok', nilai: '450 unit' },
      { label: 'Persediaan', nilai: '180 hari' },
    ],
    sudah_dijalankan: true,
    ditandai_pada: '2026-12-25 01:00:00',
  }),
];

const DATA = {
  id_run: 57,
  level: 'jenis',
  periode: { mulai: '2025-10-01', selesai: '2026-10-31' },
  diperbarui: '2026-12-25 03:03:53',
  parameter: { min_support: 0.02, min_confidence: 0.3 },
  ringkasan: { total: 6, prioritas_tinggi: 3, sudah_dijalankan: 1 },
  rekomendasi: REKOMENDASI,
};

function mockApi() {
  api.get.mockImplementation((path) => {
    if (path === '/analisis/pusat-rekomendasi') {
      return Promise.resolve({ data: { data: DATA } });
    }
    return Promise.resolve({ data: { data: [] } });
  });
  api.patch.mockImplementation((path, body) => {
    // Backend menyimpan status lalu mengembalikan data terbaru
    const kartu = DATA.rekomendasi.find((r) => r.kunci === body.kunci);
    if (kartu) {
      kartu.sudah_dijalankan = Boolean(body.sudah_dijalankan);
      kartu.ditandai_pada = '2026-12-25 05:00:00';
    }
    return Promise.resolve({ data: { data: { kunci: body.kunci, sudah_dijalankan: Boolean(body.sudah_dijalankan) } } });
  });
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/rekomendasi']}>
        <Routes>
          <Route path="/rekomendasi" element={<PusatRekomendasiPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Pusat Rekomendasi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi();
  });

  it('menampilkan hasil analisis terbaru tanpa pemilih run atau level', async () => {
    renderPage();

    expect(await screen.findByText('RAM → SSD')).toBeInTheDocument();

    // Tidak ada pemilih run, level, maupun tombol jalankan analisis
    expect(screen.queryByLabelText('Run analisis')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Level analisis')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Jalankan Analisis/i })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/analisis/runs', expect.anything());
  });

  it('menampilkan periode data dan waktu pembaruan', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    expect(screen.getByText(/Periode data:/)).toBeInTheDocument();
    expect(screen.getByText(/01 Okt 2025 – 31 Okt 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Terakhir diperbarui:/)).toBeInTheDocument();
    expect(screen.getByText(/25 Des 2026, 03:03/)).toBeInTheDocument();
  });

  it('menampilkan kartu ringkasan', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    expect(screen.getByText('Total Rekomendasi').parentElement).toHaveTextContent('6');
    expect(screen.getByText('Prioritas Tinggi', { selector: 'p' }).parentElement).toHaveTextContent('3');
    expect(screen.getByText('Sudah Dijalankan').parentElement).toHaveTextContent('1');
  });

  it('menampilkan jumlah rekomendasi pada setiap tab', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    const tab = (nama) => screen.getByRole('tab', { name: new RegExp(nama) });
    expect(tab('Semua')).toHaveTextContent('6');
    expect(tab('Penjualan')).toHaveTextContent('1');
    expect(tab('Produk')).toHaveTextContent('2');
    expect(tab('Pelanggan')).toHaveTextContent('2');
    expect(tab('Live')).toHaveTextContent('1');
  });

  it('menyaring rekomendasi sesuai tab yang dipilih', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    fireEvent.click(screen.getByRole('tab', { name: /Live/ }));

    expect(screen.getByText('Slot 1: Jumat jam 19')).toBeInTheDocument();
    expect(screen.queryByText('RAM → SSD')).not.toBeInTheDocument();
    expect(screen.queryByText('Kategori Chromebook turun 25,5%')).not.toBeInTheDocument();
  });

  it('menyaring rekomendasi sesuai pencarian', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    fireEvent.change(screen.getByLabelText('Cari rekomendasi'), { target: { value: 'chromebook' } });

    await waitFor(() => {
      expect(screen.queryByText('RAM → SSD')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Kategori Chromebook turun 25,5%')).toBeInTheDocument();
  });

  it('menyaring sesuai filter prioritas dan status', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    fireEvent.change(screen.getByLabelText('Filter prioritas'), { target: { value: 'rendah' } });
    await waitFor(() => {
      expect(screen.queryByText('RAM → SSD')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Menawarkan SSD pada pelanggan Unggulan')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter prioritas'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Filter status'), { target: { value: 'sudah' } });
    await waitFor(() => {
      expect(screen.queryByText('RAM → SSD')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Stok Mouse Kabel menumpuk')).toBeInTheDocument();
  });

  it('menampilkan sumber analisis, prioritas, masalah, dan angka pendukung pada kartu', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    const card = screen.getByText('RAM → SSD').closest('article');
    expect(card).toHaveTextContent('Produk');
    expect(card).toHaveTextContent('Pola Pembelian (Apriori)');
    expect(card).toHaveTextContent('Tinggi');
    expect(card).toHaveTextContent('Pelanggan yang membeli RAM sering juga membeli SSD.');
    expect(card).toHaveTextContent('54,5%');
    expect(card).toHaveTextContent('206');
  });

  it('menampilkan penanda sudah dijalankan pada kartu yang ditandai', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    const card = screen.getByText('Stok Mouse Kabel menumpuk').closest('article');
    expect(card).toHaveTextContent('Sudah dijalankan');
  });

  it('menampilkan rincian personalisasi di dialog detail', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    const kartu = screen.getByText('Menawarkan SSD pada pelanggan Unggulan').closest('article');
    fireEvent.click(within(kartu).getByRole('button', { name: /Lihat Detail/ }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Menawarkan SSD pada pelanggan Unggulan');
    expect(dialog).toHaveTextContent('Tindakan yang Disarankan');
    expect(dialog).toHaveTextContent('Saat pelanggan membeli RAM, tawarkan juga SSD.');
    expect(dialog).toHaveTextContent('Data Pendukung');
    expect(dialog).toHaveTextContent('Pola Pembelian');
    expect(dialog).toHaveTextContent('RAM');
    expect(dialog).toHaveTextContent('42%');
  });

  it('menyimpan penanda sudah dijalankan lewat endpoint status', async () => {
    renderPage();

    await screen.findByText('RAM → SSD');

    const kartu = screen.getByText('RAM → SSD').closest('article');
    fireEvent.click(within(kartu).getByRole('button', { name: /Lihat Detail/ }));

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Tandai Sudah Dijalankan' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/analisis/pusat-rekomendasi/status', {
        kunci: 'kunci-1',
        jenis: 'cross_sell',
        judul: 'RAM → SSD',
        sudah_dijalankan: true,
      });
    });

    // Penanda pada kartu ikut berubah setelah data dimuat ulang
    await waitFor(() => {
      const kartu = [...document.querySelectorAll('article')].find((el) => el.textContent.includes('RAM → SSD'));
      expect(kartu).toHaveTextContent('Sudah dijalankan');
    });
    expect(dialog).toBeInTheDocument();
  });
});
