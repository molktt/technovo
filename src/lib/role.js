// Role helpers

export const ROLES = {
  LEADER: 'leader',
  ADMIN: 'admin_operasional',
  HOST: 'host',
};

export const ROLE_LABELS = {
  [ROLES.LEADER]: 'Leader',
  [ROLES.ADMIN]: 'Admin Operasional',
  [ROLES.HOST]: 'Host Live',
};

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || role;
}

export function canAccess(userRole, allowedRoles) {
  return allowedRoles.includes(userRole);
}

export function isLeader(role) {
  return role === ROLES.LEADER;
}

export function isAdmin(role) {
  return role === ROLES.ADMIN;
}

export function isHost(role) {
  return role === ROLES.HOST;
}

// Menu configuration per role
export const MENU_CONFIG = {
  [ROLES.LEADER]: [
    {
      group: 'Dashboard',
      icon: 'LayoutDashboard',
      path: '/dashboard',
    },
    {
      group: 'Data Master',
      icon: 'Database',
      items: [
        { label: 'Produk', path: '/produk' },
        { label: 'Pelanggan', path: '/pelanggan' },
        { label: 'Host', path: '/host' },
        { label: 'Kategori', path: '/kategori' },
        { label: 'Kondisi', path: '/kondisi' },
        { label: 'Platform', path: '/platform' },
        { label: 'Aturan Bonus', path: '/bonus-config' },
      ],
    },
    {
      group: 'Marketplace',
      icon: 'ShoppingCart',
      items: [
        { label: 'Penjualan', path: '/pesanan' },
        { label: 'Stok Produk', path: '/stok' },
      ],
    },
    {
      group: 'Live Streaming',
      icon: 'Radio',
      items: [
        { label: 'Jadwal Live', path: '/jadwal-live' },
        { label: 'Laporan Live', path: '/laporan-live' },
        { label: 'Bonus Host', path: '/bonus' },
      ],
    },
    {
      group: 'Laporan',
      icon: 'FileBarChart',
      path: '/laporan',
    },
    {
      group: 'Analisis',
      icon: 'TrendingUp',
      items: [
        { label: 'Analisis Penjualan', path: '/analisis/penjualan' },
        { label: 'Analisis Pelanggan (RFM)', path: '/analisis/rfm' },
        { label: 'Pola Pembelian (Apriori)', path: '/analisis/apriori' },
        { label: 'Analisis Live', path: '/analisis/live' },
      ],
    },
    {
      group: 'Pusat Rekomendasi',
      icon: 'Lightbulb',
      path: '/rekomendasi',
    },
    {
      group: 'Log Aktivitas',
      icon: 'History',
      path: '/log-aktivitas',
    },
  ],
  [ROLES.ADMIN]: [
    {
      group: 'Dashboard',
      icon: 'LayoutDashboard',
      path: '/dashboard',
    },
    {
      group: 'Data Master',
      icon: 'Database',
      items: [
        { label: 'Produk', path: '/produk' },
        { label: 'Pelanggan', path: '/pelanggan' },
        { label: 'Kategori', path: '/kategori' },
        { label: 'Kondisi', path: '/kondisi' },
        { label: 'Platform', path: '/platform' },
      ],
    },
    {
      group: 'Marketplace',
      icon: 'ShoppingCart',
      items: [
        { label: 'Penjualan', path: '/pesanan' },
        { label: 'Stok Produk', path: '/stok' },
        { label: 'Import Excel', path: '/import/pesanan' },
      ],
    },
    {
      group: 'Laporan',
      icon: 'FileBarChart',
      path: '/laporan',
    },
  ],
  [ROLES.HOST]: [
    {
      group: 'Dashboard',
      icon: 'LayoutDashboard',
      path: '/dashboard',
    },
    {
      group: 'Live Streaming',
      icon: 'Radio',
      items: [
        { label: 'Jadwal Live', path: '/jadwal-live' },
        { label: 'Laporan Live', path: '/laporan-live' },
        { label: 'Import Laporan', path: '/import/laporan-live' },
        { label: 'Bonus Saya', path: '/bonus' },
      ],
    },
  ],
};

export function getMenu(role) {
  return MENU_CONFIG[role] || [];
}
