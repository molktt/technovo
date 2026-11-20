import { describe, expect, it } from 'vitest';
import { canImportMarketplace, mapMarketplaceImportError, toggleSelectedStatus } from '@/features/import/marketplaceImportUtils';

describe('langkah import marketplace', () => {
  const preview = { jumlah_pesanan_lolos: 2 };

  it('hanya mengaktifkan impor jika ada pesanan, dikonfirmasi, dan pratinjau terbaru', () => {
    expect(canImportMarketplace({ preview, confirmed: true })).toBe(true);
    expect(canImportMarketplace({ preview, confirmed: false })).toBe(false);
    expect(canImportMarketplace({ preview: { jumlah_pesanan_lolos: 0 }, confirmed: true })).toBe(false);
    expect(canImportMarketplace({ preview, confirmed: true, pending: true })).toBe(false);
    expect(canImportMarketplace({ preview, confirmed: true, stale: true })).toBe(false);
  });

  it('menunggu pilihan format tanggal untuk pratinjau ambigu', () => {
    const ambiguous = { ...preview, peringatan_ambiguitas_tanggal: { jumlah_baris: 3 } };
    expect(canImportMarketplace({ preview: ambiguous, confirmed: true })).toBe(false);
    expect(canImportMarketplace({ preview: ambiguous, confirmed: true, formatTanggal: 'dmy' })).toBe(true);
  });

  it('menambah dan menghapus status terpilih tanpa mengubah pilihan lain', () => {
    expect(toggleSelectedStatus([], 'Selesai')).toEqual(['Selesai']);
    expect(toggleSelectedStatus(['Selesai', 'Dikirim'], 'Selesai')).toEqual(['Dikirim']);
  });

  it('menyajikan hasil parsial 422 dan pesan konflik 409', () => {
    expect(mapMarketplaceImportError({ status: 422, message: 'Sebagian gagal', data: { data: { baris_berhasil: 1 }, errors: [{ baris: 4, pesan: 'Gagal' }] } })).toEqual({
      kind: 'result', message: 'Sebagian gagal', result: { baris_berhasil: 1 }, errors: [{ baris: 4, pesan: 'Gagal' }],
    });
    expect(mapMarketplaceImportError({ status: 409, message: 'Konflik', data: { message: 'Pesanan berubah saat diproses' } })).toEqual({
      kind: 'conflict', message: 'Pesanan berubah saat diproses',
    });
  });
});
