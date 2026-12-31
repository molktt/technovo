import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import api from '@/api/client';
import { PARAMETER_ANALISIS_BAWAAN } from './analisisUtils';

/**
 * Jalankan analisis otomatis untuk satu periode tanggal.
 *
 * Analisis (RFM + Apriori) membutuhkan satu kali proses di backend. Hook ini
 * menjalankan proses itu otomatis saat periode berubah, dan tidak mengulang
 * proses bila parameter yang sama dipakai lagi.
 *
 * @param {Object} options
 * @param {string} options.dari - Tanggal mulai periode (YYYY-MM-DD)
 * @param {string} options.sampai - Tanggal akhir periode (YYYY-MM-DD)
 * @param {boolean} options.aktif - Jalankan proses hanya saat dibutuhkan
 * @param {number} options.minSupport
 * @param {number} options.minConfidence
 * @param {number} options.minCount
 * @param {string} options.level - Level analisis Apriori: 'jenis' atau 'produk'
 */
export function useAnalisisPeriode({
  dari = '',
  sampai = '',
  aktif = true,
  minSupport = PARAMETER_ANALISIS_BAWAAN.min_support,
  minConfidence = PARAMETER_ANALISIS_BAWAAN.min_confidence,
  minCount = PARAMETER_ANALISIS_BAWAAN.min_count,
  level = PARAMETER_ANALISIS_BAWAAN.level,
} = {}) {
  const [runId, setRunId] = useState('');
  const [hasil, setHasil] = useState(null);
  const [galat, setGalat] = useState('');

  const mutation = useMutation({
    mutationFn: async (params) => (await api.post('/analisis/run', params)).data.data,
    onSuccess: (data) => {
      setRunId(String(data.id_run));
      setHasil(data);
      setGalat('');
    },
    onError: (e) => {
      setGalat(e?.message || 'Analisis gagal dijalankan');
    },
  });

  // Hanya satu analisis yang berjalan pada satu waktu.
  // Parameter terbaru menunggu sampai analisis yang sedang berjalan selesai.
  const sedangRef = useRef(false);
  const desiresRef = useRef(null);
  const terakhirRef = useRef('');
  const jalankanRef = useRef(null);
  const mutateRef = useRef(null);
  mutateRef.current = mutation.mutate;

  const jalankan = useCallback((params) => {
    const kunci = `${params.periode_mulai}|${params.periode_akhir}|${params.min_support}|${params.min_confidence}|${params.min_count}|${params.level}`;
    if (sedangRef.current) {
      desiresRef.current = params;
      return;
    }
    // Parameter yang sama tidak dianalisis ulang
    if (terakhirRef.current === kunci) return;
    terakhirRef.current = kunci;
    sedangRef.current = true;
    mutateRef.current?.(params, {
      onSettled: () => {
        sedangRef.current = false;
        if (desiresRef.current) {
          const lanjut = desiresRef.current;
          desiresRef.current = null;
          jalankanRef.current?.(lanjut);
        }
      },
    });
  }, []);

  jalankanRef.current = jalankan;

  useEffect(() => {
    if (!aktif || !dari || !sampai) return undefined;
    const params = {
      periode_mulai: dari,
      periode_akhir: sampai,
      min_support: Number(minSupport),
      min_confidence: Number(minConfidence),
      min_count: Number(minCount),
      level,
    };
    jalankan(params);
  }, [dari, sampai, minSupport, minConfidence, minCount, level, aktif, jalankan]);

  return {
    runId,
    hasil,
    galat,
    running: mutation.isPending,
    periode: `${dari} s/d ${sampai}`,
    // Parameter yang dipakai analisis berjalan, dipakai untuk label di UI
    parameter: {
      min_support: Number(minSupport),
      min_confidence: Number(minConfidence),
      min_count: Number(minCount),
      level,
    },
  };
}

/**
 * Penanda analisis sedang berjalan
 */
export function StatusAnalisis({ running, galat }) {
  if (running) {
    return (
      <p className="flex items-center gap-2 text-sm text-gray-500">
        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        Menganalisis periode terpilih…
      </p>
    );
  }
  if (galat) {
    return (
      <p role="alert" className="rounded-lg bg-red-light p-3 text-sm text-red">
        {galat}
      </p>
    );
  }
  return null;
}

export default useAnalisisPeriode;
