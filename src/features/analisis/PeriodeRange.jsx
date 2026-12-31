import React from 'react';

/**
 * Kontrol periode tanggal: rentang "Dari" sampai "Sampai".
 * Dipakai di halaman Analisis Penjualan agar seluruh grafik dan tabel
 * memakai periode yang sama.
 *
 * @param {Object} props
 * @param {string} props.dari - Tanggal mulai (YYYY-MM-DD)
 * @param {string} props.sampai - Tanggal akhir (YYYY-MM-DD)
 * @param {Function} props.onChange - Dipanggil dengan {dari, sampai} baru
 */
export function PeriodeRange({ dari, sampai, onChange }) {
  const handleDari = (e) => {
    const nilai = e.target.value;
    // Tanggal mulai tidak boleh melewati tanggal akhir
    if (nilai && sampai && nilai > sampai) {
      onChange({ dari: nilai, sampai: nilai });
      return;
    }
    onChange({ dari: nilai, sampai });
  };

  const handleSampai = (e) => {
    const nilai = e.target.value;
    // Tanggal akhir tidak boleh mendahului tanggal mulai
    if (nilai && dari && nilai < dari) {
      onChange({ dari, sampai: nilai });
      return;
    }
    onChange({ dari, sampai: nilai });
  };

  return (
    <div className="flex items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-gray-500">Dari</span>
        <input
          type="date"
          value={dari}
          max={sampai}
          onChange={handleDari}
          aria-label="Tanggal mulai periode"
          className="h-9 rounded-lg border border-border bg-white px-3 text-sm text-gray-700 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-gray-500">Sampai</span>
        <input
          type="date"
          value={sampai}
          min={dari}
          onChange={handleSampai}
          aria-label="Tanggal akhir periode"
          className="h-9 rounded-lg border border-border bg-white px-3 text-sm text-gray-700 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
        />
      </label>
    </div>
  );
}

export default PeriodeRange;
