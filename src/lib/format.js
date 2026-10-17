// Format helpers untuk UI

export function rupiah(value) {
  if (value == null) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function juta(value) {
  if (value == null) return '-';
  const jt = value / 1000000;
  if (jt >= 1000) {
    return `Rp ${(jt / 1000).toFixed(1)}M`;
  }
  return `Rp ${jt.toFixed(0)}Jt`;
}

export function jutaSimple(value) {
  if (value == null) return '-';
  const jt = value / 1000000;
  return `Rp ${jt.toFixed(0)}`;
}

export function tanggalIndonesia(dateStr) {
  if (!dateStr) return '-';
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const date = new Date(dateStr);
  const day = String(date.getDate()).padStart(2, '0');
  const month = bulan[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

export function angka(value) {
  if (value == null) return '-';
  return new Intl.NumberFormat('id-ID').format(value);
}

export function persen(value, decimals = 1) {
  if (value == null) return '-';
  return `${Number(value).toFixed(decimals)}%`;
}

export function pertumbuhan(value) {
  if (value == null || value === 0) return '-';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

export function durasiMenit(menit) {
  if (!menit) return '-';
  const jam = Math.floor(menit / 60);
  const menitSisa = menit % 60;
  if (jam > 0) {
    return `${jam}j ${menitSisa}m`;
  }
  return `${menitSisa}m`;
}

export function truncate(str, length = 30) {
  if (!str) return '';
  if (str.length <= length) return str;
  return str.substring(0, length) + '...';
}
