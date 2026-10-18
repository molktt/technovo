// Konfigurasi menu berdasarkan role
// Semua path dan ikon untuk sidebar

import {
  LayoutDashboard,
  Database,
  ShoppingCart,
  Radio,
  TrendingUp,
  Lightbulb,
  History,
  FileBarChart,
  UserCircle,
} from 'lucide-react';

// Label role
export const ROLE_LABELS = {
  leader: 'Leader',
  admin_operasional: 'Admin Operasional',
  host: 'Host Live',
};

// Groups dan items menu
export const MENU_GROUPS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    path: '/dashboard',
    roles: ['leader', 'admin_operasional', 'host'],
    standalone: true,
  },
  {
    id: 'data-master',
    label: 'Data Master',
    icon: Database,
    roles: ['leader', 'admin_operasional'],
    items: [
      { id: 'produk', label: 'Produk', path: '/produk', roles: ['leader', 'admin_operasional'] },
      { id: 'pelanggan', label: 'Pelanggan', path: '/pelanggan', roles: ['leader', 'admin_operasional'] },
      { id: 'host', label: 'Host', path: '/host', roles: ['leader'] },
      { id: 'kategori', label: 'Kategori', path: '/kategori', roles: ['leader', 'admin_operasional'] },
      { id: 'kondisi', label: 'Kondisi', path: '/kondisi', roles: ['leader', 'admin_operasional'] },
      { id: 'platform', label: 'Platform', path: '/platform', roles: ['leader', 'admin_operasional', 'host'] },
      { id: 'bonus-config', label: 'Aturan Bonus', path: '/bonus-config', roles: ['leader'] },
    ],
  },
  {
    id: 'marketplace',
    label: 'Marketplace',
    icon: ShoppingCart,
    roles: ['leader', 'admin_operasional'],
    items: [
      { id: 'pesanan', label: 'Penjualan', path: '/pesanan', roles: ['leader', 'admin_operasional'] },
      { id: 'stok', label: 'Stok Produk', path: '/stok', roles: ['leader', 'admin_operasional'] },
      { id: 'import-pesanan', label: 'Import Excel', path: '/import/pesanan', roles: ['admin_operasional'] },
    ],
  },
  {
    id: 'live-streaming',
    label: 'Live Streaming',
    icon: Radio,
    roles: ['leader', 'admin_operasional', 'host'],
    items: [
      { id: 'jadwal-live', label: 'Jadwal Live', path: '/jadwal-live', roles: ['leader', 'host'] },
      { id: 'laporan-live', label: 'Laporan Live', path: '/laporan-live', roles: ['leader', 'host'] },
      { id: 'import-laporan-live', label: 'Import Laporan', path: '/import/laporan-live', roles: ['host'] },
      { id: 'bonus', label: 'Bonus Saya', path: '/bonus', roles: ['leader', 'host'] },
    ],
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: FileBarChart,
    path: '/laporan',
    roles: ['leader', 'admin_operasional'],
    standalone: true,
  },
  {
    id: 'analisis',
    label: 'Analisis',
    icon: TrendingUp,
    roles: ['leader'],
    items: [
      { id: 'analisis-penjualan', label: 'Analisis Penjualan', path: '/analisis/penjualan', roles: ['leader'] },
      { id: 'analisis-rfm', label: 'Analisis Pelanggan (RFM)', path: '/analisis/rfm', roles: ['leader'] },
      { id: 'analisis-apriori', label: 'Pola Pembelian (Apriori)', path: '/analisis/apriori', roles: ['leader'] },
      { id: 'analisis-live', label: 'Analisis Live', path: '/analisis/live', roles: ['leader'] },
    ],
  },
  {
    id: 'rekomendasi',
    label: 'Pusat Rekomendasi',
    icon: Lightbulb,
    path: '/rekomendasi',
    roles: ['leader'],
    standalone: true,
  },
  {
    id: 'log-aktivitas',
    label: 'Log Aktivitas',
    icon: History,
    path: '/log-aktivitas',
    roles: ['leader'],
    standalone: true,
  },
];

// Profile item (di luar groups)
export const PROFILE_ITEM = {
  id: 'profil',
  label: 'Profil',
  path: '/profil',
  icon: UserCircle,
  roles: ['leader', 'admin_operasional', 'host'],
};

/**
 * Ambil menu untuk role tertentu
 * @param {string} role - Role user
 * @returns {Array} Menu yang bisa diakses
 */
export function getMenuForRole(role) {
  if (!role) return [];

  return MENU_GROUPS.map(group => {
    // Cek apakah group boleh dilihat role ini
    if (!group.roles.includes(role)) return null;

    // Jika standalone, langsung return
    if (group.standalone) {
      return {
        ...group,
        items: null,
      };
    }

    // Filter items berdasarkan role
    const filteredItems = group.items?.filter(item => item.roles.includes(role)) || [];

    if (filteredItems.length === 0) return null;

    return {
      ...group,
      items: filteredItems,
    };
  }).filter(Boolean);
}

/**
 * Ambil semua path yang bisa diakses role tertentu
 * @param {string} role - Role user
 * @returns {Array} Array path
 */
export function getAllPathsForRole(role) {
  if (!role) return [];

  const paths = [];

  MENU_GROUPS.forEach(group => {
    if (!group.roles.includes(role)) return;

    if (group.standalone && group.path) {
      paths.push(group.path);
    }

    group.items?.forEach(item => {
      if (item.roles.includes(role) && item.path) {
        paths.push(item.path);
      }
    });
  });

  // Tambah profil
  if (PROFILE_ITEM.roles.includes(role)) {
    paths.push(PROFILE_ITEM.path);
  }

  // Dashboard juga boleh diakses
  paths.push('/dashboard');

  return paths;
}

/**
 * Cek apakah path bisa diakses role tertentu
 * @param {string} path - Path yang dicek
 * @param {string} role - Role user
 * @returns {boolean}
 */
export function canAccessPath(path, role) {
  if (!role) return false;

  // Dashboard selalu boleh
  if (path === '/dashboard') return true;

  // Profil selalu boleh
  if (path === '/profil') return PROFILE_ITEM.roles.includes(role);

  // Cek di menu groups
  for (const group of MENU_GROUPS) {
    if (!group.roles.includes(role)) continue;

    if (group.standalone && group.path === path) return true;

    const item = group.items?.find(i => i.path === path);
    if (item && item.roles.includes(role)) return true;
  }

  return false;
}

/**
 * Cek apakah user punya role tertentu
 * @param {string} userRole - Role user
 * @param {Array} allowedRoles - Role yang dizinkan
 * @returns {boolean}
 */
export function hasRole(userRole, allowedRoles) {
  if (!userRole || !Array.isArray(allowedRoles)) return false;
  return allowedRoles.includes(userRole);
}

/**
 * Cek apakah user adalah leader
 * @param {string} role
 * @returns {boolean}
 */
export function isLeader(role) {
  return role === 'leader';
}

/**
 * Cek apakah user adalah admin
 * @param {string} role
 * @returns {boolean}
 */
export function isAdmin(role) {
  return role === 'admin_operasional';
}

/**
 * Cek apakah user adalah host
 * @param {string} role
 * @returns {boolean}
 */
export function isHost(role) {
  return role === 'host';
}
