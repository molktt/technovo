import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lightbulb, TrendingUp, Grid3X3, Radio, Clock } from 'lucide-react';

import api from '@/api/client';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AreaTrendChart, GrowthBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { mapGrowthData, mapTrendData, mapTrenTransaksi } from '@/lib/format';
import { susunInsight } from '../insight';

const IKON_INSIGHT = {
  produk: TrendingUp,
  kategori: Grid3X3,
  platform: Radio,
  waktu: Clock,
};

/**
 * Tab Ringkasan: tren penjualan, pertumbuhan, perbandingan mingguan, dan insight.
 * Seluruh data mengikuti periode tanggal yang dipilih di halaman.
 */
export function RingkasanTab({ dari, sampai, labelPeriode }) {
  const query = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'ringkasan', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'ringkasan', dari, sampai },
    })).data.data,
  });

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message={query.error?.response?.data?.message || query.error.message || 'Gagal memuat data'}
        onRetry={() => query.refetch()}
      />
    );
  }

  const data = query.data || {};
  const trendData = mapTrendData(data.tren_bulanan || []);
  const pertumbuhanData = mapGrowthData(data.tren_bulanan || []);
  const transaksiData = mapTrenTransaksi(data.perbandingan_mingguan || []);
  // Graik yang seluruhnya nol sama dengan tidak ada aktivitas pada periode ini
  const adaTransaksi = transaksiData.some(
    (t) => t.marketplace > 0 || t.live > 0,
  );
  const insight = susunInsight(data.insight);

  return (
    <div className="space-y-4">
      {/* Tren Penjualan */}
      <Card>
        <CardHeader
          title="Tren Penjualan"
          subtitle={`Perbandingan penjualan marketplace dan live streaming · ${labelPeriode}`}
        />
        {trendData.length > 0 ? (
          <AreaTrendChart
            data={trendData}
            dataKey1="marketplace"
            dataKey2="live"
            name1="Marketplace"
            name2="Live"
            xKey="bulan"
            height={280}
          />
        ) : (
          <EmptyState
            title="Belum ada data tren"
            description="Data tren penjualan bulanan akan muncul setelah ada data penjualan."
          />
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Tingkat Pertumbuhan */}
        <Card>
          <CardHeader
            title="Tingkat Pertumbuhan"
            subtitle="Month-over-Month growth rate (%)"
          />
          {pertumbuhanData.length > 0 ? (
            <GrowthBarChart
              data={pertumbuhanData}
              valueKey="pertumbuhan"
              labelKey="bulan"
              height={220}
            />
          ) : (
            <EmptyState
              title="Belum ada data pertumbuhan"
              description="Data pertumbuhan akan muncul setelah ada data perbandingan bulan."
            />
          )}
        </Card>

        {/* Tren Jumlah Transaksi */}
        <Card>
          <CardHeader
            title="Tren Jumlah Transaksi"
            subtitle={`Perubahan aktivitas pembelian dari waktu ke waktu · ${labelPeriode}`}
          />
          {transaksiData.length > 0 && adaTransaksi ? (
            <AreaTrendChart
              data={transaksiData}
              dataKey1="marketplace"
              dataKey2="live"
              name1="Transaksi Marketplace"
              name2="Sesi Live"
              xKey="label"
              height={220}
              yFormatter={(value) => `${Number(value || 0).toLocaleString('id-ID')}`}
              valueFormatter={(value) => `${Number(value || 0).toLocaleString('id-ID')} transaksi`}
            />
          ) : (
            <EmptyState
              title="Belum ada data transaksi"
              description={
                transaksiData.length > 0
                  ? 'Tidak ada transaksi marketplace maupun sesi live pada periode ini.'
                  : 'Data jumlah transaksi per minggu akan muncul setelah ada data penjualan.'
              }
            />
          )}
        </Card>
      </div>

      {/* Insight Bisnis */}
      {insight.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800">
              <Lightbulb size={16} className="text-primary" aria-hidden="true" />
              Insight Bisnis
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Ringkasan otomatis dari data penjualan dan pola belanja pelanggan.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {insight.map((item) => {
              const Icon = IKON_INSIGHT[item.key] || Lightbulb;
              return (
                <Card key={item.key}>
                  <div className="flex items-start gap-3">
                    <span className="rounded-lg bg-primary-light p-2">
                      <Icon size={16} className="text-primary" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800">{item.judul}</h3>
                      <p className="mt-1 text-sm text-gray-600">{item.deskripsi}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default RingkasanTab;
