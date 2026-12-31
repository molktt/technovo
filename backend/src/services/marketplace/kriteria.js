const statusText = value => String(value ?? '').trim().toLocaleLowerCase('id-ID');
const hasValue = value => value !== null && value !== undefined && String(value).trim() !== '';

export function alasanKriteria(row, mode = 'selesai', statusDiimpor = []) {
  if (!['selesai', 'status'].includes(mode)) throw new Error('Mode kriteria harus selesai atau status');
  const status = statusText(row.status_marketplace);
  const jenis = statusText(row.jenis_retur);
  if (/cancel|batal/.test(status) || /cancel|batal/.test(jenis) || hasValue(row.waktu_batal)) return 'dibatalkan';
  // Pesanan yang seluruh barangnya diretur tidak menghasilkan penjualan.
  // Retur sebagian tetap dihitung karena jumlah pesanannya sudah dikurangi
  // jumlah barang yang diretur oleh kolom retur pada file ekspor.
  if (Number(row.qty) === 0) return 'seluruhnya retur';
  if (/unpaid|awaiting payment|belum bayar|menunggu pembayaran/.test(status)) return 'belum dibayar';
  if (mode === 'status') return statusDiimpor.map(statusText).includes(status) ? null : 'status tidak dipilih';
  return hasValue(row.waktu_selesai) ? null : 'belum selesai/diterima';
}

export function distribusiStatus(rows) {
  const counts = new Map();
  for (const r of rows) { const s = String(r.status_marketplace ?? '').trim(); if (s) counts.set(s, (counts.get(s) || 0) + 1); }
  return [...counts].map(([status, jumlah_baris]) => ({ status, jumlah_baris }));
}
