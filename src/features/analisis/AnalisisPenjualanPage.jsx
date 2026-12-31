import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Grid3X3, Radio, ShoppingCart, TrendingUp, Users } from 'lucide-react';
import { toast } from 'sonner';

import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Button, Select } from '@/components/ui';
import { downloadFile } from '@/lib/download';
import { tanggalIndonesia } from '@/lib/format';

import { useAnalisisPeriode, StatusAnalisis } from './PeriodeAnalisis';
import { PeriodeRange } from './PeriodeRange';
import { LEVEL_ANALISIS } from './AnalisisCommon';
import { PARAMETER_ANALISIS_BAWAAN } from './analisisUtils';
import { RingkasanTab } from './tabs/RingkasanTab';
import { ProdukTab } from './tabs/ProdukTab';
import { PlatformTab } from './tabs/PlatformTab';
import { KategoriTab } from './tabs/KategoriTab';
import { PelangganTab } from './tabs/PelangganTab';

// Tab analisis penjualan
const TABS = [
  { key: 'ringkasan', label: 'Ringkasan', icon: TrendingUp },
  { key: 'produk', label: 'Produk', icon: ShoppingCart },
  { key: 'platform', label: 'Platform', icon: Radio },
  { key: 'kategori', label: 'Kategori', icon: Grid3X3 },
  { key: 'pelanggan', label: 'Pelanggan', icon: Users },
];

/**
 * Analisis Penjualan - hanya untuk Leader.
 * Halaman ini menggabungkan ringkasan penjualan, produk, platform, kategori,
 * segmentasi pelanggan (RFM), dan pola pembelian (Apriori).
 */
export function AnalisisPenjualanPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);

  // Periode analisis: rentang tanggal yang dipakai semua tab.
  // Bawaan dipakai seluruh rentang data ekspor marketplace
  // (Okt 2025 - Okt 2026) supaya hasil analisis sesuai laporan uji Apriori.
  const [periode, setPeriode] = useState(() => ({
    dari: '2025-10-01',
    sampai: '2026-10-31',
  }));

  const { dari, sampai } = periode;
  const labelPeriode = useMemo(
    () => `${tanggalIndonesia(dari)} - ${tanggalIndonesia(sampai)}`,
    [dari, sampai],
  );

  // Tab dari query string, default 'ringkasan'
  const requestedTab = searchParams.get('tab');
  const activeTab = TABS.some((tab) => tab.key === requestedTab) ? requestedTab : 'ringkasan';

  const handleTabChange = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next);
  };

  // Level analisis Apriori: per jenis produk (bawaan) atau per SKU produk
  const [level, setLevel] = useState(PARAMETER_ANALISIS_BAWAAN.level);

  // Analisis RFM + Apriori hanya dijalankan untuk tab yang membutuhkannya
  const butuhAnalisis = activeTab === 'pelanggan' || activeTab === 'produk';
  const analisis = useAnalisisPeriode({
    dari,
    sampai,
    aktif: butuhAnalisis,
    level,
    minSupport: PARAMETER_ANALISIS_BAWAAN.min_support,
    minConfidence: PARAMETER_ANALISIS_BAWAAN.min_confidence,
    minCount: PARAMETER_ANALISIS_BAWAAN.min_count,
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      // Tanpa id_run, backend memakai run analisis terakhir yang selesai
      await downloadFile('/export/analisis', analisis.runId ? { id_run: analisis.runId } : {});
      toast.success('Laporan analisis berhasil diunduh');
    } catch (e) {
      toast.error(e?.message || 'Gagal mengunduh laporan analisis');
    } finally {
      setExporting(false);
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'produk':
        return <ProdukTab dari={dari} sampai={sampai} idRun={analisis.runId} hasil={analisis.hasil} />;
      case 'platform':
        return <PlatformTab dari={dari} sampai={sampai} />;
      case 'kategori':
        return <KategoriTab dari={dari} sampai={sampai} />;
      case 'pelanggan':
        return <PelangganTab idRun={analisis.runId} running={analisis.running} galat={analisis.galat} />;
      case 'ringkasan':
      default:
        return <RingkasanTab dari={dari} sampai={sampai} labelPeriode={labelPeriode} />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analisis Penjualan</h1>
          <p className="mt-1 text-sm text-gray-500">
            Analisis tren, produk, platform, kategori, dan pelanggan penjualan
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-end gap-3">
          <PeriodeRange dari={dari} sampai={sampai} onChange={setPeriode} />

          <Select
            aria-label="Level analisis"
            label="Level analisis"
            options={LEVEL_ANALISIS}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />

          <Button
            variant="outline"
            onClick={handleExport}
            disabled={exporting}
          >
            <Download size={16} />
            {exporting ? 'Menyiapkan…' : 'Export'}
          </Button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <SegmentedTabs
        tabs={TABS}
        value={activeTab}
        onChange={handleTabChange}
        className="flex-wrap"
      />

      {/* Status analisis berjalan */}
      {butuhAnalisis && <StatusAnalisis running={analisis.running} galat={analisis.galat} />}

      {/* Tab Content */}
      {renderTabContent()}
    </div>
  );
}

export default AnalisisPenjualanPage;
