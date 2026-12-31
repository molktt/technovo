import React from 'react';
import { useQuery } from '@tanstack/react-query';

import api from '@/api/client';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { DonutChart, GroupedBarChart, HorizontalBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah } from '@/lib/format';

const msg = (e) => e?.message || 'Terjadi kesalahan';

/**
 * Tab Platform: pangsa pasar per platform, penjualan per jam, dan perbandingan platform.
 */
export function PlatformTab({ dari, sampai }) {
  const platformQuery = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'platform', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'platform', dari, sampai },
    })).data,
  });

  const jamQuery = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'jam', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'jam', dari, sampai },
    })).data.data,
  });

  if (platformQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (platformQuery.isError) {
    return (
      <ErrorState
        message={platformQuery.error?.response?.data?.message || msg(platformQuery.error)}
        onRetry={() => platformQuery.refetch()}
      />
    );
  }

  const platform = platformQuery.data?.data || [];
  const jam = jamQuery.data || [];

  const donut = platform.map((p) => ({ name: p.nama_platform, value: p.total }));

  const perbandingan = platform.map((p) => ({
    label: p.nama_platform,
    value: Number(p.persentase || 0),
  }));

  const perJam = jam.map((j) => ({
    label: `${String(j.jam).padStart(2, '0')}:00`,
    value: Number(j.total) || 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Pangsa Pasar per Platform"
            subtitle="Proporsi penjualan berdasarkan platform"
          />
          {donut.length > 0 ? (
            <DonutChart data={donut} />
          ) : (
            <EmptyState title="Belum ada data penjualan pada periode ini" />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Penjualan per Jam"
            subtitle="Distribusi penjualan berdasarkan jam transaksi"
          />
          {perJam.length > 0 ? (
            <GroupedBarChart
              data={perJam}
              keys={['value']}
              names={['Penjualan']}
              xKey="label"
              height={280}
              tooltipFormatter={rupiah}
            />
          ) : (
            <EmptyState title="Belum ada data penjualan pada periode ini" />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Perbandingan Platform"
          subtitle="Porsi penjualan tiap platform dalam persen"
        />
        {perbandingan.length > 0 ? (
          <HorizontalBarChart
            data={perbandingan}
            dataKey="value"
            labelKey="label"
            height={260}
            showValue
            valueFormatter={(value) => `${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`}
            tickFormatter={(value) => `${value}%`}
          />
        ) : (
          <EmptyState title="Belum ada data penjualan pada periode ini" />
        )}
      </Card>

      <Card padding={false}>
        <CardHeader title="Detail per Platform" subtitle={`${platform.length} platform`} />
        {platform.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Platform</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Marketplace</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Live</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {platform.map((item) => (
                  <tr key={item.id_platform} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.nama_platform}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">{rupiah(item.marketplace)}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">{rupiah(item.live)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 text-right">{rupiah(item.total)}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {Number(item.persentase || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Belum ada data penjualan pada periode ini" />
        )}
      </Card>
    </div>
  );
}

export default PlatformTab;
