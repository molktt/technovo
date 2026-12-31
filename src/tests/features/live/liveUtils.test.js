import { describe, expect, it } from 'vitest';
import { canTransitionStatus, validateJadwal, validateLaporan } from '@/features/live/liveUtils';

describe('transisi status jadwal', () => {
  it('hanya mengizinkan transisi sesuai aturan', () => {
    expect(canTransitionStatus('terjadwal', 'berlangsung')).toBe(true);
    expect(canTransitionStatus('terjadwal', 'dibatalkan')).toBe(true);
    expect(canTransitionStatus('berlangsung', 'selesai')).toBe(true);
    expect(canTransitionStatus('selesai', 'berlangsung')).toBe(false);
    expect(canTransitionStatus('dibatalkan', 'selesai')).toBe(false);
  });
});

describe('validasi form live', () => {
  it('menolak jam selesai yang tidak setelah jam mulai', () => {
    const errors = validateJadwal({ id_host: '2', id_platform: '1', judul: 'UJI-Live', tanggal: '2026-10-23', jam_mulai: '12:00', jam_selesai: '12:00' });
    expect(errors.jam_selesai).toMatch(/setelah jam mulai/);
    expect(validateJadwal({ id_host: '2', id_platform: '1', judul: 'UJI-Live', tanggal: '2026-10-23', jam_mulai: '12:00', jam_selesai: '13:00' })).toEqual({});
  });

  it('mewajibkan penugasan jadwal ke Host Live', () => {
    expect(validateJadwal({ id_platform: '1', judul: 'UJI-Live', tanggal: '2026-10-23', jam_mulai: '12:00', jam_selesai: '13:00' }).id_host).toMatch(/wajib dipilih/);
  });

  it('menolak metrik laporan kosong atau negatif', () => {
    expect(validateLaporan({ views: '0', likes: '1', comments: '2', shares: '0', produk_terjual: '3', total_penjualan: '0' })).toEqual({});
    expect(validateLaporan({ views: '-1', likes: '', comments: '0', shares: '0', produk_terjual: '0', total_penjualan: '0' })).toMatchObject({ views: expect.any(String), likes: expect.any(String) });
  });
});
