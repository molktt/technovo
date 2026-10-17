import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { DevGallery } from '@/features/dev/DevGallery';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Dev Gallery - only for development */}
          <Route path="/" element={<DevGallery />} />

          {/* Placeholder routes */}
          <Route path="/dashboard" element={<PlaceholderPage title="Dashboard" />} />
          <Route path="/produk" element={<PlaceholderPage title="Produk" />} />
          <Route path="/pelanggan" element={<PlaceholderPage title="Pelanggan" />} />
          <Route path="/host" element={<PlaceholderPage title="Host" />} />
          <Route path="/kategori" element={<PlaceholderPage title="Kategori" />} />
          <Route path="/kondisi" element={<PlaceholderPage title="Kondisi" />} />
          <Route path="/platform" element={<PlaceholderPage title="Platform" />} />
          <Route path="/bonus-config" element={<PlaceholderPage title="Aturan Bonus" />} />
          <Route path="/pesanan" element={<PlaceholderPage title="Penjualan Marketplace" />} />
          <Route path="/stok" element={<PlaceholderPage title="Stok Produk" />} />
          <Route path="/import/pesanan" element={<PlaceholderPage title="Import Pesanan" />} />
          <Route path="/jadwal-live" element={<PlaceholderPage title="Jadwal Live" />} />
          <Route path="/laporan-live" element={<PlaceholderPage title="Laporan Live" />} />
          <Route path="/import/laporan-live" element={<PlaceholderPage title="Import Laporan Live" />} />
          <Route path="/bonus" element={<PlaceholderPage title="Bonus Host" />} />
          <Route path="/laporan" element={<PlaceholderPage title="Laporan" />} />
          <Route path="/analisis/penjualan" element={<PlaceholderPage title="Analisis Penjualan" />} />
          <Route path="/analisis/rfm" element={<PlaceholderPage title="Analisis RFM" />} />
          <Route path="/analisis/apriori" element={<PlaceholderPage title="Analisis Apriori" />} />
          <Route path="/analisis/live" element={<PlaceholderPage title="Analisis Live" />} />
          <Route path="/rekomendasi" element={<PlaceholderPage title="Pusat Rekomendasi" />} />
          <Route path="/log-aktivitas" element={<PlaceholderPage title="Log Aktivitas" />} />
          <Route path="/profil" element={<PlaceholderPage title="Profil" />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  );
}

function PlaceholderPage({ title }) {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">{title}</h1>
        <p className="text-gray-500">Halaman dalam pengembangan...</p>
      </div>
    </div>
  );
}

export default App;
