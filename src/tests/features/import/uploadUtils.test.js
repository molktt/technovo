import { describe, expect, it } from 'vitest';
import { MAX_IMPORT_SIZE, formatFileSize, validateImportFile } from '@/features/import/uploadUtils';

describe('validasi file import Excel', () => {
  it('memastikan ekstensi harus .xlsx', () => {
    expect(validateImportFile({ name: 'pesanan.csv', size: 10 })).toMatch(/\.xlsx/);
    expect(validateImportFile({ name: 'pesanan.XLSX', size: 10 })).toBe('');
    expect(validateImportFile({ name: 'pesanan.xlsx', type: 'text/plain', size: 10 })).toMatch(/Tipe file/);
  });

  it('menolak file yang lebih besar dari 5 MB', () => {
    expect(validateImportFile({ name: 'besar.xlsx', size: MAX_IMPORT_SIZE + 1 })).toMatch(/5 MB/);
    expect(validateImportFile({ name: 'pas.xlsx', size: MAX_IMPORT_SIZE })).toBe('');
  });

  it('meminta file dan memformat ukuran berkas', () => {
    expect(validateImportFile(null)).toMatch(/Pilih file/);
    expect(formatFileSize(1024)).toBe('1 KB');
  });
});
