// Helper fungsi tanggal

/**
 * Format tanggal ke string YYYY-MM-DD
 * @param {Date|string} date
 * @returns {string}
 */
export function formatDate(date) {
  if (!date) return null;
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

/**
 * Format datetime ke string YYYY-MM-DD HH:mm:ss
 * @param {Date|string} date
 * @returns {string}
 */
export function formatDateTime(date) {
  if (!date) return null;
  const d = new Date(date);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Parse periode YYYY-MM ke tanggal mulai dan akhir
 * @param {string} periode - Format YYYY-MM
 * @returns {{ mulai: string, akhir: string }}
 */
export function parsePeriode(periode) {
  const [year, month] = periode.split('-');
  const mulai = `${periode}-01`;
  // Akhir bulan
  const lastDay = new Date(year, month, 0).getDate();
  const akhir = `${periode}-${String(lastDay).padStart(2, '0')}`;
  return { mulai, akhir };
}

/**
 * Ambil periode saat ini (YYYY-MM)
 * @returns {string}
 */
export function getCurrentPeriode() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Cek apakah string adalah tanggal valid
 * @param {string} dateStr
 * @returns {boolean}
 */
export function isValidDate(dateStr) {
  if (!dateStr) return false;
  const date = new Date(dateStr);
  return date instanceof Date && !isNaN(date);
}

export default { formatDate, formatDateTime, parsePeriode, getCurrentPeriode, isValidDate };
