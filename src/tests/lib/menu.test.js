import { describe, it, expect } from 'vitest';
import {
  getMenuForRole,
  getAllPathsForRole,
  canAccessPath,
  hasRole,
  isLeader,
  isAdmin,
  isHost,
  ROLE_LABELS,
  MENU_GROUPS,
  PROFILE_ITEM,
} from '@/lib/menu';

describe('ROLE_LABELS', () => {
  it('memiliki label untuk semua role', () => {
    expect(ROLE_LABELS.leader).toBe('Leader');
    expect(ROLE_LABELS.admin_operasional).toBe('Admin Operasional');
    expect(ROLE_LABELS.host).toBe('Host Live');
  });
});

describe('getMenuForRole', () => {
  it('mengembalikan array kosong untuk role null', () => {
    expect(getMenuForRole(null)).toEqual([]);
  });

  it('mengembalikan array kosong untuk role undefined', () => {
    expect(getMenuForRole(undefined)).toEqual([]);
  });

  it('mengembalikan menu lengkap untuk leader', () => {
    const menu = getMenuForRole('leader');
    expect(menu.length).toBeGreaterThan(0);
    // Leader dapat mengakses semua grup
    expect(menu.some(g => g.id === 'dashboard')).toBe(true);
    expect(menu.some(g => g.id === 'data-master')).toBe(true);
    expect(menu.some(g => g.id === 'analisis')).toBe(true);
    expect(menu.some(g => g.id === 'log-aktivitas')).toBe(true);
  });

  it('leader tidak melihat import pesanan', () => {
    const menu = getMenuForRole('leader');
    const marketplace = menu.find(g => g.id === 'marketplace');
    const importItem = marketplace?.items?.find(i => i.id === 'import-pesanan');
    expect(importItem).toBeUndefined();
  });

  it('admin memiliki akses data master tanpa host dan bonus-config', () => {
    const menu = getMenuForRole('admin_operasional');
    const dataMaster = menu.find(g => g.id === 'data-master');
    expect(dataMaster).toBeDefined();

    const hasHost = dataMaster.items?.some(i => i.id === 'host');
    const hasBonusConfig = dataMaster.items?.some(i => i.id === 'bonus-config');
    expect(hasHost).toBe(false);
    expect(hasBonusConfig).toBe(false);
  });

  it('admin tidak memiliki menu import pesanan terpisah', () => {
    const menu = getMenuForRole('admin_operasional');
    const marketplace = menu.find(g => g.id === 'marketplace');
    const importItem = marketplace?.items?.find(i => i.id === 'import-pesanan');
    expect(importItem).toBeUndefined();
    expect(marketplace?.items?.find(i => i.id === 'import-marketplace')).toBeUndefined();
    expect(marketplace?.items?.some(i => i.id === 'stok')).toBe(false);
  });

  it('host hanya melihat menu live streaming', () => {
    const menu = getMenuForRole('host');
    expect(menu.some(g => g.id === 'dashboard')).toBe(true);
    expect(menu.some(g => g.id === 'live-streaming')).toBe(true);
    // Host hanya mendapat akses baca ke Platform di grup Data Master
    const master = menu.find(g => g.id === 'data-master');
    expect(master?.items.map(item => item.id)).toEqual(['platform']);
    expect(menu.some(g => g.id === 'analisis')).toBe(false);
  });

  it('host hanya memiliki item live yang sesuai', () => {
    const menu = getMenuForRole('host');
    const liveGroup = menu.find(g => g.id === 'live-streaming');
    expect(liveGroup).toBeDefined();

    // Host tidak punya Bonus Host (leader yang lihat), tapi punya "Bonus Saya"
    const hasBonusSaya = liveGroup.items?.some(i => i.id === 'bonus');
    expect(hasBonusSaya).toBe(true);
  });
});

describe('getAllPathsForRole', () => {
  it('mengembalikan array kosong untuk role null', () => {
    expect(getAllPathsForRole(null)).toEqual([]);
  });

  it('mengembalikan dashboard untuk semua role', () => {
    expect(getAllPathsForRole('leader')).toContain('/dashboard');
    expect(getAllPathsForRole('admin_operasional')).toContain('/dashboard');
    expect(getAllPathsForRole('host')).toContain('/dashboard');
  });

  it('mengembalikan /profil untuk semua role', () => {
    expect(getAllPathsForRole('leader')).toContain('/profil');
    expect(getAllPathsForRole('admin_operasional')).toContain('/profil');
    expect(getAllPathsForRole('host')).toContain('/profil');
  });

  it('leader memiliki path analisis penjualan dan analisis live', () => {
    const paths = getAllPathsForRole('leader');
    expect(paths).toContain('/analisis/penjualan');
    expect(paths).toContain('/analisis/live');
  });

  it('RFM dan Apriori digabung ke halaman analisis penjualan', () => {
    const paths = getAllPathsForRole('leader');
    expect(paths).not.toContain('/analisis/rfm');
    expect(paths).not.toContain('/analisis/apriori');
  });

  it('admin tidak memiliki path analisis', () => {
    const paths = getAllPathsForRole('admin_operasional');
    expect(paths).not.toContain('/analisis/penjualan');
    expect(paths).not.toContain('/analisis/live');
  });

  it('host tidak memiliki path marketplace', () => {
    const paths = getAllPathsForRole('host');
    expect(paths).not.toContain('/pesanan');
    expect(paths).not.toContain('/stok');
  });
});

describe('canAccessPath', () => {
  it('dashboard dapat diakses semua role', () => {
    expect(canAccessPath('/dashboard', 'leader')).toBe(true);
    expect(canAccessPath('/dashboard', 'admin_operasional')).toBe(true);
    expect(canAccessPath('/dashboard', 'host')).toBe(true);
  });

  it('profil dapat diakses semua role', () => {
    expect(canAccessPath('/profil', 'leader')).toBe(true);
    expect(canAccessPath('/profil', 'admin_operasional')).toBe(true);
    expect(canAccessPath('/profil', 'host')).toBe(true);
  });

  it('leader dapat mengakses halaman analisis', () => {
    expect(canAccessPath('/analisis/penjualan', 'leader')).toBe(true);
    expect(canAccessPath('/analisis/live', 'leader')).toBe(true);
  });

  it('jalur RFM dan Apriori tidak lagi menjadi menu', () => {
    expect(canAccessPath('/analisis/rfm', 'leader')).toBe(false);
    expect(canAccessPath('/analisis/apriori', 'leader')).toBe(false);
  });

  it('admin tidak dapat mengakses halaman analisis', () => {
    expect(canAccessPath('/analisis/penjualan', 'admin_operasional')).toBe(false);
    expect(canAccessPath('/analisis/live', 'admin_operasional')).toBe(false);
  });

  it('host tidak dapat mengakses halaman leader', () => {
    expect(canAccessPath('/host', 'host')).toBe(false);
    expect(canAccessPath('/bonus-config', 'host')).toBe(false);
    expect(canAccessPath('/log-aktivitas', 'host')).toBe(false);
  });

  it('path tidak valid mengembalikan false', () => {
    expect(canAccessPath('/tidak-ada', 'leader')).toBe(false);
  });

  it('role null mengembalikan false', () => {
    expect(canAccessPath('/dashboard', null)).toBe(false);
    expect(canAccessPath('/profil', null)).toBe(false);
  });
});

describe('hasRole', () => {
  it('mengembalikan true jika role cocok', () => {
    expect(hasRole('leader', ['leader'])).toBe(true);
    expect(hasRole('admin_operasional', ['admin_operasional'])).toBe(true);
    expect(hasRole('host', ['host'])).toBe(true);
  });

  it('mengembalikan true jika role ada dalam array', () => {
    expect(hasRole('leader', ['leader', 'admin_operasional'])).toBe(true);
    expect(hasRole('admin_operasional', ['leader', 'admin_operasional'])).toBe(true);
  });

  it('mengembalikan false jika role tidak cocok', () => {
    expect(hasRole('host', ['leader'])).toBe(false);
    expect(hasRole('admin_operasional', ['leader'])).toBe(false);
  });

  it('mengembalikan false untuk role null', () => {
    expect(hasRole(null, ['leader'])).toBe(false);
  });

  it('mengembalikan false untuk array kosong', () => {
    expect(hasRole('leader', [])).toBe(false);
  });
});

describe('isLeader', () => {
  it('mengembalikan true untuk leader', () => {
    expect(isLeader('leader')).toBe(true);
  });

  it('mengembalikan false untuk role lain', () => {
    expect(isLeader('admin_operasional')).toBe(false);
    expect(isLeader('host')).toBe(false);
    expect(isLeader(null)).toBe(false);
  });
});

describe('isAdmin', () => {
  it('mengembalikan true untuk admin', () => {
    expect(isAdmin('admin_operasional')).toBe(true);
  });

  it('mengembalikan false untuk role lain', () => {
    expect(isAdmin('leader')).toBe(false);
    expect(isAdmin('host')).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});

describe('isHost', () => {
  it('mengembalikan true untuk host', () => {
    expect(isHost('host')).toBe(true);
  });

  it('mengembalikan false untuk role lain', () => {
    expect(isHost('leader')).toBe(false);
    expect(isHost('admin_operasional')).toBe(false);
    expect(isHost(null)).toBe(false);
  });
});

describe('MENU_GROUPS', () => {
  it('memiliki struktur yang benar', () => {
    expect(Array.isArray(MENU_GROUPS)).toBe(true);
    expect(MENU_GROUPS.length).toBeGreaterThan(0);
  });

  it('setiap grup memiliki id, label, dan icon', () => {
    MENU_GROUPS.forEach(group => {
      expect(group.id).toBeDefined();
      expect(group.label).toBeDefined();
      expect(group.icon).toBeDefined();
      expect(group.roles).toBeDefined();
      expect(Array.isArray(group.roles)).toBe(true);
    });
  });
});

describe('PROFILE_ITEM', () => {
  it('memiliki struktur yang benar', () => {
    expect(PROFILE_ITEM.id).toBe('profil');
    expect(PROFILE_ITEM.label).toBe('Profil');
    expect(PROFILE_ITEM.path).toBe('/profil');
    expect(PROFILE_ITEM.icon).toBeDefined();
    expect(Array.isArray(PROFILE_ITEM.roles)).toBe(true);
  });

  it('semua role dapat mengakses profil', () => {
    expect(PROFILE_ITEM.roles).toContain('leader');
    expect(PROFILE_ITEM.roles).toContain('admin_operasional');
    expect(PROFILE_ITEM.roles).toContain('host');
  });
});
