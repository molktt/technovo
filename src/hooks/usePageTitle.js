import { useEffect } from 'react';

const SUFFIX = ' | Technovo';

/**
 * Atur judul tab browser sesuai halaman aktif.
 * Contoh: "Analisis Penjualan | Technovo"
 * @param {string} title - Judul halaman
 */
export function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = `${title}${SUFFIX}`;
    return undefined;
  }, [title]);
}

export default usePageTitle;
