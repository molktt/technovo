import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Link2, TrendingUp } from 'lucide-react';

import api from '@/api/client';
import { Badge, Card, CardHeader, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { HorizontalBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah, tanggalIndonesia, labelFormatterKolom } from '@/lib/format';
import { persen, batasEfektif } from '../analisisUtils';

const msg = (e) => e?.message || 'Terjadi kesalahan';

// Lebar kolom label sumbu grafik Apriori, dipakai untuk memotong label
// yang terlalu panjang supaya tidak terpotong
const LEBAR_LABEL = 240;

/**
 * Label pertumbuhan pada tabel produk terlaris.
 * @param {number|null} nilai
 * @returns {JSX.Element}
 */
export function GrowthBadge({ nilai }) {
  if (nilai === null || nilai === undefined) {
    return <span className="text-xs text-gray-400">—</span>;
  }
  const positif = nilai >= 0;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        positif ? 'bg-green-light text-green' : 'bg-red-light text-red'
      }`}
    >
      {positif ? '+' : ''}
      {Number(nilai).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
    </span>
  );
}

/**
 * Tab Produk: produk terlaris, produk perputaran rendah, dan pola pembelian (Apriori).
 */
export function ProdukTab({ dari, sampai, idRun, hasil }) {
  const produkQuery = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'produk', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'produk', dari, sampai },
    })).data,
  });

  const lambatQuery = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'lambat', dari, sampai }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'lambat', dari, sampai },
    })).data.data,
  });

  const itemsetQuery = useQuery({
    queryKey: queryKeys.analisisItemset({ id_run: idRun, limit: 10 }),
    queryFn: async () => (await api.get('/analisis/itemset', {
      params: { id_run: idRun, limit: 10 },
    })).data,
    enabled: Boolean(idRun),
  });

  const aturanQuery = useQuery({
    queryKey: queryKeys.analisisAturan({ id_run: idRun, page: 1, limit: 10 }),
    queryFn: async () => (await api.get('/analisis/aturan', {
      params: { id_run: idRun, page: 1, limit: 10 },
    })).data,
    enabled: Boolean(idRun),
  });

  if (produkQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (produkQuery.isError) {
    return (
      <ErrorState
        message={produkQuery.error?.response?.data?.message || msg(produkQuery.error)}
        onRetry={() => produkQuery.refetch()}
      />
    );
  }

  const produk = produkQuery.data?.data || [];
  const rataPertumbuhan = produkQuery.data?.meta?.rata_pertumbuhan ?? 0;
  const lambat = lambatQuery.data || [];
  const itemsets = itemsetQuery.data?.data || [];
  // Jumlah seluruh frequent itemset pada run ini (bukan hanya yang ditampilkan)
  const jumlahItemset = Number(itemsetQuery.data?.meta?.total ?? 0);
  const aturan = aturanQuery.data?.data || [];

  // Ringkasan aturan: periode analisis dan jumlah transaksi yang dipakai
  const ringkasan = aturanQuery.data?.ringkasan || {};
  const periodeAnalisis = ringkasan.periode_mulai && ringkasan.periode_akhir
    ? `${tanggalIndonesia(ringkasan.periode_mulai)} – ${tanggalIndonesia(ringkasan.periode_akhir)}`
    : null;
  const totalTransaksi = Number(ringkasan.total_transaksi || 0);
  // Level analisis mengikuti run yang dipilih: per SKU produk atau per jenis produk
  const levelAnalisis = ringkasan.level === 'jenis' ? 'jenis' : 'produk';
  const labelLevel = levelAnalisis === 'jenis' ? 'per jenis produk' : 'per SKU produk';

  // Kedua grafik memakai satu sumber data dari run yang sama:
  // frekuensi = frequent itemset (himpunan produk yang sering muncul bersama,
  // minimal dua produk, tanpa filter confidence),
  // lift = kekuatan hubungan pada aturan asosiasi.
  const labelPenuh = (rule) =>
    `${(rule.antecedent_names || []).join(' + ')} → ${(rule.consequent_names || []).join(' + ')}`;

  // Label ringkas supaya tidak terpotong di sumbu grafik;
  // nama lengkapnya muncul di tooltip
  const labelRingkas = (rule) => {
    const potong = (names) => {
      const list = names || [];
      if (list.length <= 2) return list.join(' + ');
      return `${list.slice(0, 2).join(' + ')} +${list.length - 2}…`;
    };
    return `${potong(rule.antecedent_names)} → ${potong(rule.consequent_names)}`;
  };

  // Grafik frekuensi: frequent itemset, bukan aturan asosiasi
  const grafikFrekuensi = itemsets.map((item) => {
    const nama = (item.item_names || []).join(' + ');
    return {
      label: nama,
      labelLengkap: nama,
      value: Number(item.jumlah_transaksi) || 0,
    };
  });

  const grafikLift = aturan.map((rule) => ({
    label: labelRingkas(rule),
    labelLengkap: labelPenuh(rule),
    value: Number(rule.lift) || 0,
  }));

  const itemsetTeratas = itemsets[0];
  const aturanTeratas = aturan[0];

  // Parameter yang dipakai pada analisis berjalan.
  // Nilai diambil dari run analisis di backend, lalu memakai hasil run terakhir
  // sebagai cadangan saat ringkasan belum tersedia.
  const parameter = ringkasan.min_support !== undefined && ringkasan.min_support !== null
    ? {
      min_support: Number(ringkasan.min_support),
      min_confidence: Number(ringkasan.min_confidence ?? 0.5),
      min_count: Number(hasil?.parameter?.min_count ?? 2),
    }
    : hasil?.parameter
      ? {
        min_support: Number(hasil.parameter.min_support),
        min_confidence: Number(hasil.parameter.min_confidence),
        min_count: Number(hasil.parameter.min_count ?? 2),
      }
      : null;

  // Batas efektif: max(min_count, ceil(min_support x jumlah transaksi))
  const batas = parameter
    ? batasEfektif(parameter.min_support, parameter.min_count, totalTransaksi)
    : null;

  return (
    <div className="space-y-4">
      {/* Produk Terlaris */}
      <Card padding={false}>
        <CardHeader
          title="Produk Terlaris"
          subtitle="Top 10 produk dengan penjualan tertinggi"
          action={
            <Badge variant={rataPertumbuhan >= 0 ? 'success' : 'danger'}>
              Rata-rata Growth {rataPertumbuhan >= 0 ? '+' : ''}
              {Number(rataPertumbuhan).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
            </Badge>
          }
        />
        {produk.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-12">#</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Produk</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Kategori</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Terjual</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Pendapatan</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Growth</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Platform Utama</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {produk.map((item, index) => (
                  <tr key={item.id_produk || index} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-500">{index + 1}</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.nama_produk}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{item.nama_kategori}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {Number(item.total_terjual || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 text-right">
                      {rupiah(item.total_penjualan)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <GrowthBadge nilai={item.pertumbuhan} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{item.platform_utama || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Belum ada data penjualan pada periode ini" />
        )}
      </Card>

      {/* Produk Slow Moving */}
      <Card>
        <CardHeader
          title="Produk Slow Moving"
          subtitle="Produk dengan perputaran rendah, perlu perhatian"
        />
        {lambat.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {lambat.map((item) => (
              <div key={item.id_produk} className="rounded-lg border border-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-800">{item.nama_produk}</p>
                  <Badge variant={item.label === 'Kritis' ? 'danger' : 'warning'}>{item.label}</Badge>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {Number(item.qty_terjual || 0).toLocaleString('id-ID')} terjual ·{' '}
                  {Number(item.stok || 0).toLocaleString('id-ID')} stok ·{' '}
                  {item.hari === null ? 'belum pernah terjual' : `${item.hari} hari`}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Belum ada produk slow moving" description="Semua produk bergerak normal pada periode ini." />
        )}
      </Card>

      {/* Frekuensi Kombinasi Pembelian + Kekuatan Hubungan */}
      {(periodeAnalisis || totalTransaksi > 0) && (
        <p className="rounded-lg bg-gray-50 px-4 py-2 text-xs text-gray-600">
          Periode analisis: <b className="font-semibold text-gray-800">{periodeAnalisis || '—'}</b> ·{' '}
          <b className="font-semibold text-gray-800">{totalTransaksi.toLocaleString('id-ID')}</b> transaksi dipakai ·{' '}
          level analisis <b className="font-semibold text-gray-800">{labelLevel}</b> ·{' '}
          {ringkasan.total_rules ?? 0} aturan global · {jumlahItemset.toLocaleString('id-ID')} frequent itemset
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Frekuensi Kombinasi Pembelian"
            subtitle="Berapa kali himpunan produk ini (minimal dua produk) dibeli dalam satu transaksi yang sama"
          />
          {grafikFrekuensi.length > 0 ? (
            <HorizontalBarChart
              data={grafikFrekuensi}
              dataKey="value"
              labelKey="label"
              height={460}
              showValue
              labelWidth={LEBAR_LABEL}
              labelFormatter={labelFormatterKolom(LEBAR_LABEL)}
              barSize={32}
              tooltipFormatter={(value, row) => [
                `${Number(value).toLocaleString('id-ID')} kali`,
                row.labelLengkap || row.label,
              ]}
            />
          ) : (
            <EmptyState
              title="Belum ada kombinasi pembelian"
              description="Pola pembelian muncul setelah analisis dijalankan."
            />
          )}
        </Card>

        <Card>
          <CardHeader
            title="Kekuatan Hubungan Pembelian"
            subtitle="Angka di atas 1 berarti pasangan ini benar-benar sering muncul bersama, bukan kebetulan"
          />
          {grafikLift.length > 0 ? (
            <HorizontalBarChart
              data={grafikLift}
              dataKey="value"
              labelKey="label"
              height={460}
              showValue
              labelWidth={LEBAR_LABEL}
              labelFormatter={labelFormatterKolom(LEBAR_LABEL)}
              barSize={32}
              valueFormatter={(value) => `${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })}x`}
              tooltipFormatter={(value, row) => [
                `${Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })}x`,
                row.labelLengkap || row.label,
              ]}
            />
          ) : (
            <EmptyState
              title="Belum ada hubungan pembelian"
              description="Aturan asosiasi muncul setelah analisis dijalankan."
            />
          )}
        </Card>
      </div>

      {/* Tabel aturan asosiasi */}
      <Card padding={false}>
        <CardHeader
          title="Aturan Asosiasi"
          subtitle="10 aturan teratas dari periode analisis terpilih: pola antecedent → consequent beserta angka pendukungnya"
          action={
            parameter ? (
              <Badge
                variant="neutral"
                title={`Batas efektif = max(minimal ${parameter.min_count} transaksi, ceil(support ${parameter.min_support} × ${totalTransaksi.toLocaleString('id-ID')} transaksi))`}
              >
                level {labelLevel} · support {persen(parameter.min_support)} · confidence {persen(parameter.min_confidence)}{' '}
                · batas efektif {Number(batas || 0).toLocaleString('id-ID')} transaksi
              </Badge>
            ) : null
          }
        />
        {aturan.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Antecedent</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Consequent</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Jumlah Transaksi</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Support</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Confidence</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {aturan.map((rule, index) => (
                  <tr key={rule.id_aturan || index} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-800">
                      {(rule.antecedent_names || []).join(' + ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-800">
                      {(rule.consequent_names || []).join(' + ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {Number(rule.jumlah_transaksi || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {persen(Number(rule.support || 0))}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right">
                      {persen(Number(rule.confidence || 0))}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 text-right">
                      {Number(rule.lift || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Belum ada aturan asosiasi"
            description={
              parameter
                ? `Tidak ada pasangan produk yang memenuhi minimal support ${parameter.min_support} dan confidence ${parameter.min_confidence} pada periode ini.`
                : 'Aturan muncul setelah analisis dijalankan.'
            }
          />
        )}
      </Card>

      {/* Apa Artinya untuk Bisnis Anda */}
      {(itemsetTeratas || aturanTeratas) && (
        <div className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800">
              <Boxes size={16} className="text-primary" aria-hidden="true" />
              Apa Artinya untuk Bisnis Anda
            </h2>
            <p className="mt-1 text-sm text-gray-500">Ringkasan pola belanja bersama yang paling menguntungkan</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <TrendingUp size={15} className="text-primary" aria-hidden="true" />
                Paling sering dibeli bersama
              </div>
              <p className="mt-2 text-sm text-gray-700">
                {(itemsetTeratas?.item_names || []).join(' + ') || '—'}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {Number(itemsetTeratas?.jumlah_transaksi || 0).toLocaleString('id-ID')} kali terjadi dalam satu transaksi
              </p>
            </Card>

            <Card>
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <Link2 size={15} className="text-primary" aria-hidden="true" />
                Hubungan paling kuat
              </div>
              <p className="mt-2 text-sm text-gray-700">
                {(aturanTeratas?.antecedent_names || []).join(' + ')} → {(aturanTeratas?.consequent_names || []).join(' + ') || '—'}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {Number(aturanTeratas?.lift || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}x lebih sering, peluang ikut beli{' '}
                {Math.round(Number(aturanTeratas?.confidence || 0) * 100)}%
              </p>
            </Card>

            <Card>
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <AlertTriangle size={15} className="text-primary" aria-hidden="true" />
                Cara membaca
              </div>
              <p className="mt-2 text-sm text-gray-700">
                Jika pelanggan membeli produk pertama, lihat peluang ikut beli produk kedua sebagai satu paket.
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProdukTab;
