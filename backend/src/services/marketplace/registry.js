import shopee from './profiles/shopee.js';
import tiktok from './profiles/tiktok.js';

export const profiles = [shopee, tiktok];
export function getProfile(id) { return profiles.find(p => p.id === id) || null; }
export function daftarProfil() { return profiles.map(({ id, label, platform, sheet }) => ({ id, label, platform, sheet, opsi: { mode_kriteria: ['selesai','status'], basis_harga: id === 'tiktok' ? ['harga_awal','setelah_diskon_penjual','setelah_semua_diskon'] : ['harga_awal','setelah_diskon'], potong_stok_default: false, gunakan_no_hp_default: false, pisahkan_tokopedia_default: false } })); }
