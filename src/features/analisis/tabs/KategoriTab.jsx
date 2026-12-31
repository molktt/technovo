import React from 'react';
import { useQuery } from '@tanstack/react-query';

import api from '@/api/client';
import { Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { DonutChart, HorizontalBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah } from '@/lib/format';

// Palet warna untuk grafik kategori
const PALET = ['#6D45C9', '#F97316', '#10B981', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#F59E0B'];

const msg = (e) => e?.message || 'Terjadi kesalahan';

/**
 * Tab Kategori: volume dan pendapatan per kategori.
 */
export function KategoriTab({ dari, sampai }) {
  const query = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'kategori', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'kategori', dari, sampai },
    })).data.data,
  });

  if (query.isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message={query.error?.response?.data?.message || msg(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }

  const kategori = query.data || [];

  const donut = kategori.map((k) => ({ name: k.nama_kategori, value: k.total_penjualan }));
  const warna = kategori.map((_, index) => PALET[index % PALET.length]);
  const legenda = kategori.map((k, index) => ({
    name: k.nama_kategori,
    value: `${Number(k.jumlah_produk || 0).toLocaleString('id-ID')} produk`,
    color: warna[index],
  }));

  const pendapatan = kategori.map((k) => ({
    label: k.nama_kategori,
    value: Number(k.total_penjualan) || 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Penjualan per Kategori"
            subtitle="Volume penjualan berdasarkan kategori produk"
          />
          {donut.length > 0 ? (
            <DonutChart data={donut} colors={warna} legendItems={legenda} />
          ) : (
            <EmptyState title="Belum ada data penjualan pada periode ini" />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Pendapatan per Kategori"
            subtitle="Total pendapatan berdasarkan kategori"
          />
          {pendapatan.length > 0 ? (
            <HorizontalBarChart
              data={pendapatan}
              dataKey="value"
              labelKey="label"
              height={300}
              showValue
              valueFormatter={rupiah}
            />
          ) : (
            <EmptyState title="Belum ada data penjualan pada periode ini" />
          )}
        </Card>
      </div>

      <Card padding={false}>
        <CardHeader title="Detail per Kategori" subtitle={`${kategori.length} kategori`} />
        {kategori.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Kategori</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Jumlah Produk</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Qty Terjual</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Omzet</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {kategori.map((item) => (
                  <tr key={item.id_kategori} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.nama_kategori}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {Number(item.jumlah_produk || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {Number(item.total_terjual || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 text-right">
                      {rupiah(item.total_penjualan)}
                    </td>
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

export default KategoriTab;
