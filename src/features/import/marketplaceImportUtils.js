export function canImportMarketplace({ preview, confirmed, pending = false, stale = false, formatTanggal }) {
  const ambiguous = Boolean(preview?.peringatan_ambiguitas_tanggal);
  const formatConfirmed = ['dmy', 'mdy'].includes(formatTanggal);
  return Boolean(preview?.jumlah_pesanan_lolos > 0 && confirmed && !pending && !stale && (!ambiguous || formatConfirmed));
}

export function toggleSelectedStatus(selected = [], status) {
  return selected.includes(status)
    ? selected.filter(value => value !== status)
    : [...selected, status];
}

export function mapMarketplaceImportError(error) {
  const status = error?.status ?? error?.response?.status;
  const body = error?.data ?? error?.response?.data;
  const message = body?.message || error?.message || 'Impor gagal. Coba lagi.';

  if (status === 422 && (body?.data || body?.errors)) {
    return {
      kind: 'result',
      message,
      result: body.data || null,
      errors: body.errors || body.data?.errors || [],
    };
  }
  if (status === 409) return { kind: 'conflict', message };
  return { kind: 'error', message };
}

export function marketplaceImportFormData({ file, profile, options, skuMapFile }) {
  const form = new FormData();
  form.append('file', file);
  form.append('profil', profile);
  form.append('mode_kriteria', options.mode_kriteria);
  form.append('basis_harga', options.basis_harga);
  form.append('potong_stok', String(options.potong_stok));
  form.append('gunakan_no_hp', String(options.gunakan_no_hp));
  form.append('pisahkan_tokopedia', String(options.pisahkan_tokopedia));
  if (options.id_laporan_live) form.append('id_laporan_live', String(options.id_laporan_live));
  if (options.format_tanggal) form.append('format_tanggal', options.format_tanggal);
  for (const status of options.status_diimpor) form.append('status_diimpor', status);
  if (skuMapFile) form.append('pemetaan_sku', skuMapFile);
  return form;
}
