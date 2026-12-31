import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Clock,
  Eye,
  Lightbulb,
  Package,
  Radio,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import api from '@/api/client';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  StatCard,
} from '@/components/ui';
import { GroupedBarChart } from '@/components/charts';
import { queryKeys } from '@/lib/queryKeys';
import { angka, rupiah } from '@/lib/format';

import { PeriodeRange } from './PeriodeRange';
import {
  formatPersen,
  labelHari,
  labelJam,
  susunInsightLive,
  susunRekomendasiLive,
} from './liveInsight';

const pesanGalat = (e) => e?.response?.data?.message || e?.message || 'Gagal memuat data';

// Jumlah baris platform yang ditampilkan pada grafik penjualan per hari
const JUMLAH_PLATFORM_GRAFIK = 4;

/**
 * Nilai rupiah dalam juta, dipakai pada kartu ringkas dan sumbu grafik.
 * @param {number} nilai - Nilai rupiah penuh
 * @returns {string}
 */
function jutaLabel(nilai) {
  return `Rp ${Math.round((Number(nilai) || 0) / 1000000).toLocaleString('id-ID')}`;
}

/**
 * Rentang periode beberapa hari terakhir, dipakai saat periode kosong.
 * @param {number} jumlahHari - Jumlah hari ke belakang
 * @returns {{dari: string, sampai: string}}
 */
function periodeTerakhir(jumlahHari) {
  const akhir = new Date();
  const mulai = new Date();
  mulai.setDate(mulai.getDate() - jumlahHari);
  return {
    dari: mulai.toISOString().slice(0, 10),
    sampai: akhir.toISOString().slice(0, 10),
  };
}

/**
 * Halaman Analisis Live Streaming.
 *
 * Menampilkan ringkasan performa live: jumlah sesi, tayangan, engagement,
 * dan penjualan, lalu dirinci per platform, per hari, per jam, slot live
 * terlaris, dan produk terlaris selama live.
 */
export function AnalisisLivePage() {
  const [periode, setPeriode] = useState(() => periodeTerakhir(180));
  const [idPlatform, setIdPlatform] = useState('');

  const { dari, sampai } = periode;

  const queryPlatform = useQuery({
    queryKey: queryKeys.platform({ page: 1, limit: 100 }),
    queryFn: async () =>
      (await api.get('/platform', { params: { page: 1, limit: 100 } })).data.data || [],
  });

  // Hanya platform yang bisa dipakai untuk live streaming
  const platformLive = useMemo(
    () =>
      (queryPlatform.data || []).filter(
        (p) => p.jenis === 'live' || p.jenis === 'keduanya',
      ),
    [queryPlatform.data],
  );

  const params = useMemo(
    () => ({ dari, sampai, ...(idPlatform ? { id_platform: idPlatform } : {}) }),
    [dari, sampai, idPlatform],
  );

  const query = useQuery({
    queryKey: queryKeys.analisisPerformaLive(params),
    queryFn: async () =>
      (await api.get('/analisis/performa-live', { params })).data.data,
  });

  const data = query.data || {};
  const ringkasan = data.ringkasan || {};
  const perPlatform = data.per_platform || [];
  const perHari = data.per_hari || [];
  const perJam = data.per_jam || [];
  const slot = data.slot_terbaik || [];
  const produk = data.produk_terlaris || [];

  // Grafik penjualan per hari: platform dengan penjualan terbesar sebagai seri
  const grafikHarian = useMemo(() => {
    const platformTeratas = perPlatform
      .slice(0, JUMLAH_PLATFORM_GRAFIK)
      .map((p) => ({ nama: p.nama_platform, kunci: `platform${p.id_platform ?? perPlatform.indexOf(p)}` }));

    const baris = perHari.map((h) => {
      const hasil = { hari: labelHari(h.hari) };
      for (const p of platformTeratas) hasil[p.kunci] = 0;
      return hasil;
    });

    const petaIndex = new Map(baris.map((b, i) => [b.hari, i]));
    for (const barisPlatform of data.per_hari_platform || []) {
      const index = petaIndex.get(labelHari(barisPlatform.hari));
      if (index === undefined) continue;
      const kunci = platformTeratas.find((p) => p.nama === barisPlatform.nama_platform)?.kunci;
      if (!kunci) continue;
      baris[index][kunci] = Number(barisPlatform.total_penjualan) || 0;
    }

    return {
      data: baris,
      kunciPlatform: platformTeratas.map((p) => p.kunci),
      namaPlatform: platformTeratas.map((p) => p.nama),
    };
  }, [perHari, perPlatform, data.per_hari_platform]);

  const insight = useMemo(() => susunInsightLive(data), [data]);
  const rekomendasi = useMemo(() => susunRekomendasiLive(data), [data]);

  const kolomPlatform = [
    { key: 'nama_platform', header: 'Platform' },
    { key: 'jumlah_sesi', header: 'Sesi', render: (r) => angka(r.jumlah_sesi) },
    { key: 'total_views', header: 'Tayangan', render: (r) => angka(r.total_views) },
    {
      key: 'rata_views',
      header: 'Rata-rata Tayangan',
      render: (r) => angka(Math.round(Number(r.total_views || 0) / Math.max(Number(r.jumlah_sesi || 0), 1))),
    },
    {
      key: 'engagement_rate',
      header: 'Engagement',
      render: (r) => (
        <Badge variant={(Number(r.engagement_rate) || 0) >= 5 ? 'success' : 'neutral'}>
          {formatPersen(Number(r.engagement_rate) || 0)}
        </Badge>
      ),
    },
    { key: 'total_orders', header: 'Pesanan', render: (r) => angka(r.total_orders) },
    { key: 'total_penjualan', header: 'Total Penjualan', render: (r) => rupiah(r.total_penjualan) },
    {
      key: 'persentase',
      header: 'Porsi',
      render: (r) => formatPersen(Number(r.persentase) || 0),
    },
  ];

  const kolomSlot = [
    { key: 'hari', header: 'Hari', render: (r) => labelHari(r.hari) },
    { key: 'jam_mulai', header: 'Jam Mulai', render: (r) => labelJam(r.jam_mulai) },
    { key: 'nama_platform', header: 'Platform' },
    { key: 'jumlah_sesi', header: 'Sesi', render: (r) => angka(r.jumlah_sesi) },
    { key: 'total_views', header: 'Tayangan', render: (r) => angka(r.total_views) },
    {
      key: 'engagement_rate',
      header: 'Engagement',
      render: (r) => formatPersen(Number(r.engagement_rate) || 0),
    },
    { key: 'total_penjualan', header: 'Total Penjualan', render: (r) => rupiah(r.total_penjualan) },
  ];

  const kolomProduk = [
    { key: 'nama_produk', header: 'Produk' },
    { key: 'kode_sku', header: 'SKU' },
    { key: 'total_terjual', header: 'Terjual', render: (r) => `${angka(r.total_terjual)} unit` },
    { key: 'jumlah_sesi', header: 'Sesi', render: (r) => angka(r.jumlah_sesi) },
    { key: 'total_penjualan', header: 'Total Penjualan', render: (r) => rupiah(r.total_penjualan) },
  ];

  const adaData = Number(ringkasan.jumlah_sesi) > 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900">Analisis Live Streaming</h1>
          <p className="mt-1 text-sm text-gray-500">
            Performa live streaming: platform, jam terbaik, slot terlaris, dan produk yang paling laku
            saat live.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <PeriodeRange dari={dari} sampai={sampai} onChange={setPeriode} />
          <Select
            aria-label="Filter platform"
            label="Platform"
            placeholder="Semua platform"
            options={platformLive.map((p) => ({
              value: String(p.id_platform),
              label: p.nama_platform,
            }))}
            value={idPlatform}
            onChange={(e) => setIdPlatform(e.target.value)}
            className="w-full sm:w-52"
          />
        </div>
      </header>

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : query.isError ? (
        <ErrorState message={pesanGalat(query.error)} onRetry={() => query.refetch()} />
      ) : (
        <>
          {/* Ringkasan */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Sesi Live"
              value={angka(ringkasan.jumlah_sesi)}
              subtitle={`${angka(ringkasan.jumlah_platform)} platform`}
              icon={Radio}
            />
            <StatCard
              title="Total Tayangan"
              value={angka(ringkasan.total_views)}
              subtitle={`${angka(ringkasan.rata_views)} rata-rata per sesi`}
              icon={Eye}
            />
            <StatCard
              title="Engagement"
              value={formatPersen(Number(ringkasan.engagement_rate) || 0)}
              subtitle="Like, komentar, dan share dibanding tayangan"
              icon={TrendingUp}
            />
            <StatCard
              title="Total Penjualan"
              value={jutaLabel(ringkasan.total_penjualan)}
              subtitle={`Juta rupiah · ${angka(ringkasan.total_orders)} pesanan · ${angka(ringkasan.total_produk_terjual)} unit`}
              icon={Wallet}
            />
          </div>

          {!adaData ? (
            <Card>
              <EmptyState
                title="Belum ada laporan live pada periode ini"
                description="Ubah rentang periode atau tunggu laporan live masuk."
                action={
                  <Button variant="outline" onClick={() => setPeriode(periodeTerakhir(30))}>
                    Tampilkan 30 hari terakhir
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              {/* Performa per platform */}
              <Card>
                <CardHeader
                  title="Performa Platform Live"
                  subtitle="Sesi, tayangan, engagement, dan penjualan tiap platform live."
                />
                <DataTable
                  columns={kolomPlatform}
                  data={perPlatform.map((p, i) => ({ ...p, id: p.id_platform || i }))}
                  emptyText="Belum ada laporan live pada periode ini"
                />
              </Card>

              {/* Penjualan per hari */}
              <Card>
                <CardHeader
                  title="Penjualan Live per Hari"
                  subtitle={`Total penjualan tiap hari live, dipisahkan per platform (juta rupiah, ${grafikHarian.namaPlatform.length} platform teratas).`}
                />
                {grafikHarian.namaPlatform.length > 0 ? (
                  <GroupedBarChart
                    data={grafikHarian.data}
                    keys={grafikHarian.kunciPlatform}
                    names={grafikHarian.namaPlatform}
                    xKey="hari"
                    height={300}
                    tooltipFormatter={rupiah}
                  />
                ) : (
                  <EmptyState
                    title="Belum ada penjualan live"
                    description="Grafik muncul setelah ada laporan live pada periode ini."
                  />
                )}
              </Card>

              {/* Slot live terlaris */}
              <Card>
                <CardHeader
                  title="Slot Live Terlaris"
                  subtitle="Kombinasi hari, jam, dan platform dengan rata-rata penjualan tertinggi."
                />
                <DataTable
                  columns={kolomSlot}
                  data={slot.map((s, i) => ({ ...s, id: `${s.hari}-${s.jam_mulai}-${s.nama_platform}-${i}` }))}
                  emptyText="Belum ada slot live yang bisa dinilai"
                />
              </Card>

              {/* Rata-rata per hari dan per jam */}
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="Rata-rata Penjualan per Hari"
                    subtitle="Rata-rata penjualan satu sesi live pada hari tersebut (juta rupiah)."
                  />
                  {perHari.length > 0 ? (
                    <GroupedBarChart
                      data={perHari.map((h) => ({ ...h, hari: labelHari(h.hari) }))}
                      keys={['rata_penjualan']}
                      names={['Rata-rata penjualan']}
                      xKey="hari"
                      tooltipFormatter={rupiah}
                    />
                  ) : (
                    <EmptyState title="Belum ada data harian" description="Data muncul setelah ada laporan live." />
                  )}
                </Card>

                <Card>
                  <CardHeader
                    title="Rata-rata Penjualan per Jam Mulai"
                    subtitle="Rata-rata penjualan satu sesi live untuk setiap jam mulai (juta rupiah)."
                  />
                  {perJam.length > 0 ? (
                    <GroupedBarChart
                      data={perJam.map((j) => ({ ...j, jam: labelJam(j.jam_mulai) }))}
                      keys={['rata_penjualan']}
                      names={['Rata-rata penjualan']}
                      xKey="jam"
                      tooltipFormatter={rupiah}
                    />
                  ) : (
                    <EmptyState title="Belum ada data per jam" description="Data muncul setelah ada laporan live." />
                  )}
                </Card>
              </div>

              {/* Produk terlaris selama live */}
              <Card>
                <CardHeader
                  title="Produk Terlaris di Live Streaming"
                  subtitle="Produk yang paling banyak terjual selama sesi live pada periode ini."
                />
                <DataTable
                  columns={kolomProduk}
                  data={produk.map((p, i) => ({ ...p, id: p.id_produk || i }))}
                  emptyText="Belum ada produk terjual saat live"
                />
              </Card>

              {/* Insight */}
              {insight.length > 0 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800">
                      <Lightbulb size={16} className="text-primary" aria-hidden="true" />
                      Insight Live
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Ringkasan otomatis dari data performa live pada periode ini.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {insight.map((item) => (
                      <Card key={item.key}>
                        <div className="flex items-start gap-3">
                          <span className="rounded-lg bg-primary-light p-2">
                            {item.key === 'jam' || item.key === 'slot' ? (
                              <Clock size={16} className="text-primary" aria-hidden="true" />
                            ) : item.key === 'produk' ? (
                              <Package size={16} className="text-primary" aria-hidden="true" />
                            ) : item.key === 'engagement' ? (
                              <Target size={16} className="text-primary" aria-hidden="true" />
                            ) : item.key === 'platform' ? (
                              <Radio size={16} className="text-primary" aria-hidden="true" />
                            ) : (
                              <BarChart3 size={16} className="text-primary" aria-hidden="true" />
                            )}
                          </span>
                          <div>
                            <h3 className="text-sm font-semibold text-gray-800">{item.judul}</h3>
                            <p className="mt-1 text-sm text-gray-600">{item.deskripsi}</p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Rekomendasi */}
              {rekomendasi.length > 0 && (
                <Card>
                  <CardHeader
                    title="Rekomendasi Tindakan"
                    subtitle="Langkah yang dapat dijalankan berdasarkan performa live pada periode ini."
                  />
                  <ol className="space-y-3">
                    {rekomendasi.map((item, i) => (
                      <li key={item.judul} className="flex gap-3">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary">
                          {i + 1}
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-gray-800">{item.judul}</h3>
                          <p className="mt-1 text-sm text-gray-600">{item.deskripsi}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default AnalisisLivePage;
