// Centralized TanStack Query keys

export const queryKeys = {
  // Auth
  me: ['me'],
  profile: ['profile'],

  // Dashboard
  dashboard: (params) => ['dashboard', params],

  // Master Data
  produk: (params) => ['produk', params],
  produkDetail: (id) => ['produk', id],
  kategori: (params) => ['kategori', params],
  kondisi: (params) => ['kondisi', params],
  platform: (params) => ['platform', params],
  pelanggan: (params) => ['pelanggan', params],
  host: (params) => ['host', params],

  // Marketplace
  pesanan: (params) => ['pesanan', params],
  pesananDetail: (id) => ['pesanan', id],
  stok: (params) => ['stok', params],
  stokRingkasan: ['stok', 'ringkasan'],
  stokRiwayat: (params) => ['stok', 'riwayat', params],

  // Live
  jadwalLive: (params) => ['jadwal-live', params],
  jadwalLiveDetail: (id) => ['jadwal-live', id],
  laporanLive: (params) => ['laporan-live', params],
  sesiBelumDilaporkan: ['laporan-live', 'belum-dilaporkan'],
  bonus: (params) => ['bonus', params],
  bonusSaya: (params) => ['bonus', 'saya', params],

  // Analisis
  analisisRuns: (params) => ['analisis', 'runs', params],
  analisisRunDetail: (id) => ['analisis', 'run', id],
  analisisRFM: (params) => ['analisis', 'rfm', params],
  analisisAturan: (params) => ['analisis', 'aturan', params],
  analisisItemset: (params) => ['analisis', 'itemset', params],
  analisisRekomendasi: (params) => ['analisis', 'rekomendasi', params],
  analisisPusatRekomendasi: (params) => ['analisis', 'pusat-rekomendasi', params],
  analisisProdukTerlaris: (params) => ['analisis', 'produk-terlaris', params],
  analisisPerformaLive: (params) => ['analisis', 'performa-live', params],
  analisisPenjualan: (params) => ['analisis', 'penjualan', params],

  // Lain
  notifikasi: (params) => ['notifikasi', params],
  logAktivitas: (params) => ['log-aktivitas', params],
  importRiwayat: (params) => ['import-riwayat', params],
  marketplaceImportProfiles: ['marketplace-import', 'profiles'],
  bonusConfig: (params) => ['bonus-config', params],
};
