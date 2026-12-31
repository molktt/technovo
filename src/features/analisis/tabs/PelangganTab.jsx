import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Heart, Lightbulb, Users } from 'lucide-react';

import api from '@/api/client';
import { Badge, Card, CardHeader, EmptyState, ErrorState, Skeleton, StatCard } from '@/components/ui';
import { DonutChart, HorizontalBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { rupiah, tanggalIndonesia } from '@/lib/format';
import { TAKSIAN_SEGMEN, cariSegmen } from '../analisisUtils';
const msg = (e) => e?.message || 'Terjadi kesalahan';

// Segmen yang membentuk tiap ringkasan pada kartu utama
const SEGMENT_SETIA = ['Champions', 'Loyal Customers'];
const SEGMENT_PERHATIAN = ['Need Attention', 'At Risk'];
const SEGMENT_LAMA = ['Lost Customers'];

// Karakteristik yang ditampilkan sebagai grafik batang: judul, arti skor, dan kunci data
const KARAKTERISTIK = [
  {
    key: 'skor_kebaruan',
    title: 'Kebaruan',
    arti: 'Seberapa baru pelanggan terakhir belanja. Skor 5 = baru saja belanja.',
  },
  {
    key: 'skor_frekuensi',
    title: 'Frekuensi',
    arti: 'Seberapa sering pelanggan belanja. Skor 5 = paling sering belanja.',
  },
  {
    key: 'skor_nilai',
    title: 'Nilai Belanja',
    arti: 'Rata-rata nilai belanja pelanggan. Skor 5 = paling besar belanjaannya.',
  },
];

/**
 * Format skor 1-5 dengan satu angka desimal
 * @param {number} nilai - nilai skor
 * @returns {string}
 */
export function formatSkor(nilai) {
  return Number(nilai || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

/**
 * Jumlah pelanggan dari beberapa segmen sekaligus
 * @param {Array} segmen - Data segmen
 * @param {string[]} daftar - Nama segmen yang dijumlahkan
 * @returns {number}
 */
export function totalSegmen(segmen, daftar) {
  return segmen
    .filter((s) => daftar.includes(s.segmen))
    .reduce((sum, s) => sum + (Number(s.jumlah_pelanggan) || 0), 0);
}

/**
 * Tab Pelanggan: segmentasi RFM, karakteristik tiap segmen, dan langkah yang bisa dilakukan.
 */
export function PelangganTab({ idRun, running, galat }) {
  const query = useQuery({
    queryKey: queryKeys.analisisPenjualan({ dimensi: 'pelanggan', id_run: idRun }),
    queryFn: async () => (await api.get('/analisis/penjualan', {
      params: { dimensi: 'pelanggan', id_run: idRun },
    })).data.data,
    enabled: Boolean(idRun),
  });

  if (galat) {
    return <ErrorState message={galat} />;
  }

  if (!idRun || running || query.isLoading) {
    return <Skeleton className="h-72 w-full" />;
  }

  if (query.isError) {
    return (
      <ErrorState
        message={query.error?.response?.data?.message || msg(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }

  const segmen = query.data?.segmen || [];
  const ringkasan = query.data?.ringkasan || {};
  // Periode analisis dan jumlah transaksi yang dipakai, sama dengan yang
  // dipakai untuk menghitung aturan asosiasi di tab Produk
  const periode = query.data?.periode || null;
  const periodeAnalisis = periode?.periode_mulai && periode?.periode_akhir
    ? `${tanggalIndonesia(periode.periode_mulai)} – ${tanggalIndonesia(periode.periode_akhir)}`
    : null;
  const totalTransaksi = Number(periode?.total_transaksi || 0);

  if (!segmen.length) {
    return (
      <EmptyState
        title="Belum ada data pelanggan"
        description="Segmentasi pelanggan muncul setelah analisis RFM selesai dijalankan."
      />
    );
  }

  // Donut distribusi dan daftar detail segmen
  const terisi = segmen.filter((s) => (s.jumlah_pelanggan || 0) > 0);
  const donut = terisi.map((s) => ({
    name: cariSegmen(s.segmen)?.label || s.segmen,
    value: s.jumlah_pelanggan,
  }));
  const warna = terisi.map((s) => cariSegmen(s.segmen)?.color || '#6D45C9');
  const legenda = terisi.map((s, index) => ({
    name: cariSegmen(s.segmen)?.label || s.segmen,
    value: `${Number(s.jumlah_pelanggan || 0).toLocaleString('id-ID')} · ${Number(s.persentase || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`,
    color: warna[index],
  }));

  // Grafik batang per karakteristik: tiap segmen sebagai satu batang, diurutkan dari skor tertinggi
  const karakteristik = KARAKTERISTIK.map((k) => {
    const baris = terisi
      .map((seg) => {
        const meta = cariSegmen(seg.segmen);
        return {
          label: meta?.label || seg.segmen,
          warna: meta?.color || '#6D45C9',
          nilai: Number(seg[k.key]) || 0,
          jumlah: Number(seg.jumlah_pelanggan || 0),
          rata_belanja:
            seg.jumlah_pelanggan > 0 ? Number(seg.total_monetary || 0) / seg.jumlah_pelanggan : 0,
        };
      })
      .sort((a, b) => b.nilai - a.nilai);
    return {
      ...k,
      data: baris,
      colors: baris.map((b) => b.warna),
      // Tinggi per batang longgar agar grafik terbaca, bukan sekadar garis tipis
      height: Math.max(420, baris.length * 88 + 96),
    };
  });

  // Gambaran umum
  const champion = segmen.find((s) => s.segmen === 'Champions');

  const baris = segmen.map((s) => ({
    id: s.segmen,
    segmen: s.segmen,
    label: cariSegmen(s.segmen)?.label || s.segmen,
    color: cariSegmen(s.segmen)?.color || '#6D45C9',
    jumlah_pelanggan: s.jumlah_pelanggan,
    persentase: s.persentase,
    total_monetary: s.total_monetary,
    kontribusi_persen: s.kontribusi_persen,
    nilai_per_order: s.nilai_per_order,
    platform_favorit: s.platform_favorit,
    kota_terbanyak: s.kota_terbanyak,
    rata_frequency: s.rata_frequency,
  }));

  return (
    <div className="space-y-4">
      {/* Kartu ringkasan utama */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Pelanggan"
          value={Number(ringkasan.total_pelanggan || 0).toLocaleString('id-ID')}
          subtitle="orang dianalisis"
          icon={Users}
        />
        <StatCard
          title="Pelanggan Setia"
          value={totalSegmen(segmen, SEGMENT_SETIA).toLocaleString('id-ID')}
          subtitle="Champion + Loyal"
          icon={Award}
        />
        <StatCard
          title="Perlu Perhatian"
          value={totalSegmen(segmen, SEGMENT_PERHATIAN).toLocaleString('id-ID')}
          subtitle="jarang belanja lagi"
          icon={Lightbulb}
        />
        <StatCard
          title="Sudah Lama Tidak Belanja"
          value={totalSegmen(segmen, SEGMENT_LAMA).toLocaleString('id-ID')}
          subtitle="perlu penawaran khusus"
          icon={Heart}
        />
      </div>

      {/* Distribusi segmen */}
      <Card>
        <CardHeader
          title="Distribusi Segmen Pelanggan"
          subtitle="Jumlah dan persentase pelanggan pada setiap kelompok"
        />
        <div className="grid gap-6 lg:grid-cols-2">
          <DonutChart data={donut} colors={warna} legendItems={legenda} />
          <div className="space-y-3">
            {terisi.map((s) => {
              const meta = cariSegmen(s.segmen);
              const rata = s.jumlah_pelanggan > 0 ? s.total_monetary / s.jumlah_pelanggan : 0;
              return (
                <div key={s.segmen} className="rounded-lg border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: meta?.color || '#6D45C9' }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-gray-800">
                        {meta?.label || s.segmen}
                      </span>
                    </div>
                    <span className="text-sm text-gray-600">
                      {Number(s.jumlah_pelanggan || 0).toLocaleString('id-ID')} orang ·{' '}
                      {Number(s.persentase || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{meta?.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="text-sm font-semibold text-primary">{rupiah(s.total_monetary)}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Number(s.persentase || 0))}%`,
                          backgroundColor: meta?.color || '#6D45C9',
                        }}
                      />
                    </span>
                    <span className="text-xs text-gray-500">rata-rata belanja {rupiah(rata)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Karakteristik per segmen */}
      {(periodeAnalisis || totalTransaksi > 0) && (
        <p className="rounded-lg bg-gray-50 px-4 py-2 text-xs text-gray-600">
          Periode analisis: <b className="font-semibold text-gray-800">{periodeAnalisis || '—'}</b> ·{' '}
          <b className="font-semibold text-gray-800">{totalTransaksi.toLocaleString('id-ID')}</b> transaksi dipakai
        </p>
      )}
      <Card>
        <CardHeader
          title="Karakteristik Pelanggan per Segmen"
          subtitle="Rata-rata skor 1-5 tiap kelompok. Semakin panjang batang, semakin tinggi karakternya."
        />
        <div className="space-y-5">
          {karakteristik.map((k) => (
            <div key={k.key}>
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className="text-sm font-semibold text-gray-800">{k.title}</h3>
                <p className="text-xs text-gray-500">{k.arti}</p>
              </div>
              <HorizontalBarChart
                data={k.data}
                dataKey="nilai"
                colors={k.colors}
                height={k.height}
                domain={[0, 5]}
                ticks={[0, 1, 2, 3, 4, 5]}
                labelWidth={200}
                barSize={44}
                tickFontSize={13}
                labelFontSize={14}
                showValue
                valueFormatter={formatSkor}
                tickFormatter={(v) => String(v)}
                tooltipFormatter={(value, row) => [
                  formatSkor(value),
                  `${row.label} · ${Number(row.jumlah || 0).toLocaleString('id-ID')} pelanggan · rata-rata ${rupiah(row.rata_belanja)}`,
                ]}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Gambaran umum */}
      <Card>
        <CardHeader title="Gambaran Umum" subtitle="Ringkasan belanja pelanggan pada periode ini" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-gray-50 p-4">
            <p className="text-xs text-gray-500">Rata-rata belanja per pelanggan</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {rupiah(ringkasan.rata_belanja || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              dari total {rupiah(ringkasan.total_monetary || 0)}
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-4">
            <p className="text-xs text-gray-500">Rata-rata jumlah transaksi</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {Number(ringkasan.rata_transaksi || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })} kali
            </p>
            <p className="mt-1 text-xs text-gray-500">per pelanggan sepanjang periode</p>
          </div>
          <div className="rounded-lg border border-border p-4">
            <p className="text-xs text-gray-500">Kontribusi Champion</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {rupiah(champion?.total_monetary || 0)}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {Number(champion?.kontribusi_persen || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari total pendapatan pelanggan
            </p>
          </div>
        </div>
      </Card>

      {/* Detail karakteristik tiap segmen */}
      <Card padding={false}>
        <CardHeader
          title="Detail Karakteristik Tiap Segmen"
          subtitle="Cara belanja khas pelanggan di setiap kelompok"
        />
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Segmen</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Pelanggan</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Belanja</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Kontribusi</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Nilai per Order</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Platform Favorit</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Kota Terbanyak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {baris.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm">
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
                      style={{ backgroundColor: `${item.color}20`, color: item.color }}
                    >
                      {item.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 text-right">
                    {Number(item.jumlah_pelanggan || 0).toLocaleString('id-ID')} ·{' '}
                    {Number(item.persentase || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-800 text-right">
                    {rupiah(item.total_monetary)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 text-right">
                    {Number(item.kontribusi_persen || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 text-right">
                    {rupiah(item.nilai_per_order)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">{item.platform_favorit || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-500">{item.kota_terbanyak || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Langkah sederhana */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-gray-800">Langkah Sederhana yang Bisa Dilakukan</h2>
          <p className="mt-1 text-sm text-gray-500">Tanpa istilah teknis — cukup ikuti kelompoknya</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {TAKSIAN_SEGMEN.map((item) => (
            <Card key={item.key}>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-primary-light p-1.5">
                  <item.icon size={15} className="text-primary" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold text-gray-800">{item.judul}</h3>
              </div>
              <p className="mt-2 text-sm text-gray-600">{item.deskripsi}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.segmen.map((nama) => {
                  const meta = cariSegmen(nama);
                  const jumlah = segmen.find((s) => s.segmen === nama)?.jumlah_pelanggan || 0;
                  return (
                    <Badge key={nama} variant="neutral">
                      {meta?.label || nama} {jumlah}
                    </Badge>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PelangganTab;
