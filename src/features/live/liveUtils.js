export const STATUS_TRANSITIONS = {
  terjadwal: ['berlangsung', 'dibatalkan'],
  berlangsung: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

export function canTransitionStatus(current, next) {
  return (STATUS_TRANSITIONS[current] || []).includes(next);
}

export function validateJadwal(values) {
  const errors = {};
  if (!values.id_host) errors.id_host = 'Host wajib dipilih';
  if (!values.id_platform) errors.id_platform = 'Platform wajib dipilih';
  if (!values.judul?.trim()) errors.judul = 'Judul wajib diisi';
  if (!values.tanggal) errors.tanggal = 'Tanggal wajib diisi';
  if (!values.jam_mulai) errors.jam_mulai = 'Jam mulai wajib diisi';
  if (!values.jam_selesai) errors.jam_selesai = 'Jam selesai wajib diisi';
  else if (values.jam_mulai && values.jam_selesai <= values.jam_mulai) errors.jam_selesai = 'Jam selesai harus setelah jam mulai';
  return errors;
}

export function validateLaporan(values) {
  const errors = {};
  for (const field of ['views', 'likes', 'comments', 'shares', 'produk_terjual', 'total_penjualan']) {
    const value = values[field];
    if (value === '' || value == null || !Number.isFinite(Number(value)) || Number(value) < 0) errors[field] = 'Isi angka 0 atau lebih';
  }
  return errors;
}
