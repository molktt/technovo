export const MAX_IMPORT_SIZE = 5 * 1024 * 1024;

export function validateImportFile(file) {
  if (!file) return 'Pilih file Excel terlebih dahulu';
  if (!file.name.toLowerCase().endsWith('.xlsx')) return 'Hanya file .xlsx yang diizinkan';
  if (file.type && !['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'].includes(file.type)) return 'Tipe file harus berupa workbook .xlsx';
  if (file.size > MAX_IMPORT_SIZE) return 'Ukuran file maksimal 5 MB';
  return '';
}

export function formatFileSize(size) {
  return size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / (1024 * 1024)).toFixed(2)} MB`;
}
