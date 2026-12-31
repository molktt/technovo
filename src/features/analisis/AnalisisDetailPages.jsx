import React from 'react';
import { useLocation } from 'react-router-dom';

import { AnalisisLivePage } from './AnalisisLivePage';
import { PusatRekomendasiPage } from './PusatRekomendasi';

export { PusatRekomendasiPage, AnalisisLivePage };

/**
 * Pemilih halaman analisis detail.
 * /analisis/live memakai halaman Analisis Live, rute lain memakai Pusat Rekomendasi.
 */
export default function AnalisisDetailPages() {
  const { pathname } = useLocation();
  if (pathname.endsWith('/live')) return <AnalisisLivePage />;
  return <PusatRekomendasiPage />;
}
