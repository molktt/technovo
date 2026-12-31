import api from '@/api/client';

/**
 * Download file dari URL dengan blob response
 * @param {string} url - Endpoint URL
 * @param {Object} params - Query params
 * @returns {Promise<void>}
 */
export async function downloadFile(url, params = {}) {
  try {
    const response = await api.get(url, {
      params,
      responseType: 'blob',
    });

    // Ambil filename dari Content-Disposition header
    const contentDisposition = response.headers['content-disposition'];
    let filename = 'download.xlsx';

    if (contentDisposition) {
      const encodedMatch = contentDisposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
      const plainMatch = contentDisposition.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);
      const candidate = encodedMatch?.[1] || plainMatch?.[1] || plainMatch?.[2];
      if (candidate) {
        filename = candidate.trim().replace(/^['"]|['"]$/g, '');
        // Decode URI component
        try {
          filename = decodeURIComponent(filename);
        } catch {
          // Keep original if decode fails
        }
      }
    }

    // Create blob URL
    const blob = new Blob([response.data], {
      type: response.headers['content-type'] || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    // Create download link
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Cleanup
    window.URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    let payload = error?.data || error?.response?.data;
    if (payload instanceof Blob) {
      try {
        payload = JSON.parse(await payload.text());
      } catch {
        payload = null;
      }
    }
    const message = payload?.message || error?.message || 'Gagal mengunduh file';
    throw new Error(message);
  }
}

export default downloadFile;
