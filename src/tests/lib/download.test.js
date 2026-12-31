import { describe, it, expect, vi, beforeEach } from 'vitest';
import { downloadFile } from '@/lib/download';

// Mock axios client (vi.hoisted karena vi.mock di-hoist ke atas file)
const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));
vi.mock('@/api/client', () => ({
  default: { get: mockGet },
}));

// Mock window.URL
const mockRevokeObjectURL = vi.fn();
global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
global.URL.revokeObjectURL = mockRevokeObjectURL;
global.document.body.appendChild = vi.fn();
global.document.body.removeChild = vi.fn();

describe('download helper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('downloadFile', () => {
    it('mengunduh file dengan response blob', async () => {
      const blobData = new ArrayBuffer(8);
      mockGet.mockResolvedValue({
        data: blobData,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': 'attachment; filename="laporan.xlsx"',
        },
      });

      await downloadFile('/test');

      expect(mockGet).toHaveBeenCalledWith('/test', expect.objectContaining({
        responseType: 'blob',
      }));
      expect(global.URL.createObjectURL).toHaveBeenCalled();
      expect(global.document.body.appendChild).toHaveBeenCalled();
      expect(global.document.body.removeChild).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
    });

    it('ekstrak filename dari content-disposition header', async () => {
      const blobData = new ArrayBuffer(8);
      mockGet.mockResolvedValue({
        data: blobData,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': 'attachment; filename="export_marketplace_2026-01-15.xlsx"',
        },
      });

      await downloadFile('/test');
      const link = global.document.body.appendChild.mock.calls[0][0];
      expect(link.download).toBe('export_marketplace_2026-01-15.xlsx');
    });

    it('ekstrak filename dengan filename* (RFC 5987)', async () => {
      const blobData = new ArrayBuffer(8);
      mockGet.mockResolvedValue({
        data: blobData,
        headers: {
          'content-disposition': "attachment; filename*=UTF-8''laporan%20test.xlsx",
        },
      });

      await downloadFile('/test');
      const link = global.document.body.appendChild.mock.calls[0][0];
      expect(link.download).toBe('laporan test.xlsx');
    });

    it('gunakan default filename saat content-disposition tidak ada', async () => {
      const blobData = new ArrayBuffer(8);
      mockGet.mockResolvedValue({
        data: blobData,
        headers: { 'content-type': 'application/octet-stream' },
      });

      await downloadFile('/test');
      const link = global.document.body.appendChild.mock.calls[0][0];
      expect(link.download).toBe('download.xlsx');
    });

    it('meneruskan filter unduhan ke query parameter', async () => {
      mockGet.mockResolvedValue({ data: new ArrayBuffer(8), headers: {} });
      await downloadFile('/files/test', { periode: '2026-10' });
      expect(mockGet).toHaveBeenCalledWith('/files/test', expect.objectContaining({ params: { periode: '2026-10' } }));
    });

    it('throw error dengan pesan dari response saat gagal', async () => {
      const error = new Error('Network error');
      mockGet.mockRejectedValue(error);

      await expect(downloadFile('/test')).rejects.toThrow('Network error');
    });

    it('throw error dengan message backend saat response.error', async () => {
      mockGet.mockRejectedValue({
        message: 'Token kadaluarsa',
        response: { data: { message: 'Token tidak valid' } },
      });

      await expect(downloadFile('/test')).rejects.toThrow('Token tidak valid');
    });
  });


});
