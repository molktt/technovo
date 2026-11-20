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

/**
 * Export laporan marketplace
 * @param {Date} dari - Tanggal mulai
 * @param {Date} sampai - Tanggal akhir
 */
export async function exportMarketplace(dari, sampai) {
  return downloadFile('/export/marketplace', {
    dari: formatDate(dari),
    sampai: formatDate(sampai),
  });
}

/**
 * Export laporan live
 * @param {Date} dari - Tanggal mulai
 * @param {Date} sampai - Tanggal akhir
 */
export async function exportLive(dari, sampai) {
  return downloadFile('/export/live', {
    dari: formatDate(dari),
    sampai: formatDate(sampai),
  });
}

/**
 * Format tanggal ke YYYY-MM-DD
 * @param {Date} date
 * @returns {string}
 */
function formatDate(date) {
  if (!date) return '';
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default downloadFile;
