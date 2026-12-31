import React from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity, CircleDollarSign, ClipboardList,
  Eye, Heart, MessageCircle, Package, Radio, ShoppingBag, ShoppingCart,
  Lightbulb, Sparkles, ThumbsUp, Wallet,
} from 'lucide-react';
import {
  Badge, Card, CardHeader, DataTable, EmptyState, ErrorState, PageHeader, Skeleton, StatCard,
} from '@/components/ui';
import { AreaTrendChart, DonutChart, GroupedBarChart, HorizontalBarChart } from '@/components/charts';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/api/client';
import { queryKeys } from '@/lib/queryKeys';
import { getDashboardEndpoint, mapDashboardData } from '@/lib/dashboard';
import { jutaSimple, rupiah, tanggalIndonesia } from '@/lib/format';

const PERIODS = [
  { value: 7, label: '7 Hari Terakhir' },
  { value: 30, label: '30 Hari Terakhir' },
  { value: 90, label: '90 Hari Terakhir' },
  { value: 180, label: '180 Hari Terakhir' },
  { value: 365, label: '365 Hari Terakhir' },
];

const STATUS_LABELS = {
  menunggu: ['Menunggu', 'warning'],
  diproses: ['Diproses', 'primary'],
  dikirim: ['Dikirim', 'orange'],
  selesai: ['Selesai', 'success'],
  pending: ['Menunggu', 'warning'],
  baru: ['Baru', 'primary'],
  dibatalkan: ['Dibatalkan', 'danger'],
};

function DashboardLoading() {
  return (
    <div className="space-y-6" aria-label="Memuat dashboard">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 w-full" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64 w-full" />)}
      </div>
    </div>
  );
}

function ChartEmpty({ message = 'Belum ada data pada periode ini.' }) {
  return <EmptyState title="Belum ada data" description={message} />;
}

function TrendCard({ title, data, emptyMessage }) {
  return (
    <Card>
      <CardHeader title={title} subtitle="Nilai penjualan dalam juta rupiah" />
      {data?.length ? (
        <AreaTrendChart
          data={data}
          xKey="bulan"
          dataKey1="marketplace"
          dataKey2="live"
          name1="Marketplace"
          name2="Live"
          height={280}
        />
      ) : <ChartEmpty message={emptyMessage} />}
    </Card>
  );
}

function ProductCard({ data }) {
  return (
    <Card>
      <CardHeader title="Produk Terlaris" subtitle="5 produk teratas berdasarkan jumlah terjual" />
      {data?.length ? (
        <HorizontalBarChart
          data={data}
          labelKey="label"
          dataKey="value"
          height={Math.max(220, data.length * 44)}
          showValue
        />
      ) : <ChartEmpty message="Belum ada penjualan produk pada periode ini." />}
    </Card>
  );
}

function NotificationsCard({ data }) {
  return (
    <Card>
      <CardHeader
        title="Notifikasi"
        subtitle="Notifikasi terbaru"
        action={<Link className="text-sm font-medium text-primary hover:underline" to="/notifikasi">Lihat semua</Link>}
      />
      {data?.length ? (
        <ul className="divide-y divide-border">
          {data.slice(0, 5).map((item, index) => (
            <li key={item.id_notifikasi || index} className="py-3 first:pt-0 last:pb-0">
              <Link to="/notifikasi" className="block rounded-md hover:bg-gray-50">
                <p className="text-sm font-medium text-gray-800">{item.judul || 'Notifikasi'}</p>
                <p className="mt-1 line-clamp-2 text-xs text-gray-500">{item.pesan || item.isi || ''}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : <ChartEmpty message="Belum ada notifikasi baru." />}
    </Card>
  );
}

function MiniStat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">
      <span className="rounded-lg bg-primary-light p-2 text-primary"><Icon size={16} /></span>
      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-sm font-semibold text-gray-800">{Number(value || 0).toLocaleString('id-ID')}</p>
      </div>
    </div>
  );
}

function DashboardContent({ role, data }) {
  if (role === 'leader') return <LeaderDashboard data={data} />;
  if (role === 'admin_operasional') return <AdminDashboard data={data} />;
  if (role === 'host') return <HostDashboard data={data} />;
  return <Card><EmptyState title="Peran akun tidak dikenali" description="Hubungi administrator untuk memeriksa akses akun." /></Card>;
}

function LeaderDashboard({ data }) {
  const summary = data.summary;
  const sessionColumns = [
    { key: 'judul', header: 'Sesi / Waktu', className: 'text-left' },
    { key: 'host', header: 'Host', className: 'text-left' },
    { key: 'platform', header: 'Platform', className: 'text-left' },
    { key: 'penjualan', header: 'Penjualan', className: 'text-right', render: (row) => rupiah(row.penjualan) },
  ];
  const insights = data.insights || [];
  const recommendations = data.recommendations || [];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard title="Total Penjualan" value={rupiah(summary.totalSales)} subtitle="Marketplace + live" icon={CircleDollarSign} />
        <StatCard title="Penjualan Marketplace" value={rupiah(summary.marketplaceSales)} subtitle="Pada periode terpilih" icon={ShoppingBag} />
        <StatCard title="Penjualan Live" value={rupiah(summary.liveSales)} subtitle="Pada periode terpilih" icon={Radio} />
        <StatCard title="Total Transaksi" value={summary.transactions.toLocaleString('id-ID')} subtitle={`${summary.marketplaceTransactions} pesanan · ${summary.liveSessions} sesi live`} icon={ShoppingCart} />
        <StatCard title="Produk Terjual" value={summary.products.toLocaleString('id-ID')} subtitle="Unit pada periode terpilih" icon={Package} />
        <StatCard title="Estimasi Bonus Host" value={rupiah(summary.bonus)} subtitle="Pada periode terpilih" icon={Wallet} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Penjualan Bulanan" subtitle="Performa marketplace dan live" />
          {data.trend?.length ? <AreaTrendChart data={data.trend} xKey="bulan" dataKey1="marketplace" dataKey2="live" height={280} /> : <ChartEmpty message="Grafik penjualan bulanan belum tersedia." />}
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Penjualan per Platform" subtitle="Kontribusi setiap platform" />
          {data.platforms?.length ? <DonutChart data={data.platforms} height={280} innerRadius={58} outerRadius={94} /> : <ChartEmpty message="Rincian penjualan per platform belum tersedia." />}
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="Produk Terlaris" subtitle="5 produk teratas berdasarkan jumlah terjual" />
          {data.productsTop?.length ? <div className="space-y-3">{data.productsTop.map((product, index) => <div key={`${product.label}-${index}`} className="flex items-center justify-between gap-3 border-b border-border pb-2 last:border-0"><div className="min-w-0"><p className="truncate text-sm font-medium text-gray-800">{index + 1}. {product.label}</p><p className="text-xs text-gray-500">{product.value.toLocaleString('id-ID')} terjual</p></div><span className="shrink-0 text-xs font-semibold text-gray-700">{rupiah(product.omzet)}</span></div>)}</div> : <ChartEmpty message="Belum ada penjualan produk pada periode ini." />}
        </Card>
        <Card>
          <CardHeader title="Penjualan per Jam" subtitle="Jam dengan penjualan tertinggi" />
          {data.salesByHour?.length ? <GroupedBarChart data={data.salesByHour} keys={['value']} names={['Penjualan']} xKey="label" height={235} tooltipFormatter={rupiah} /> : <ChartEmpty message="Rincian penjualan per jam belum tersedia." />}
        </Card>
        <Card>
          <CardHeader title="Pertumbuhan Pelanggan" subtitle="Jumlah pelanggan per bulan" />
          {data.customerGrowth?.length ? <GroupedBarChart data={data.customerGrowth} keys={['value']} names={['Pelanggan']} xKey="label" height={235} /> : <ChartEmpty message="Data pertumbuhan pelanggan belum tersedia." />}
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="Kategori Teratas" subtitle="Produk terjual per kategori" />
          {data.categories?.length ? <HorizontalBarChart data={data.categories} labelKey="label" dataKey="value" height={250} showValue /> : <ChartEmpty message="Data kategori belum tersedia." />}
        </Card>
        <Card>
          <CardHeader title="AI Business Insight" subtitle="Temuan dari performa bisnis" />
          {insights.length ? <ul className="space-y-3">{insights.slice(0, 4).map((item, index) => <li key={item.id || index} className="flex gap-3 rounded-lg bg-primary-light/50 p-3"><Sparkles size={16} className="mt-0.5 shrink-0 text-primary" /><div><p className="text-sm font-semibold text-gray-800">{item.judul || item.title || 'Insight'}</p><p className="mt-1 text-xs leading-relaxed text-gray-600">{item.deskripsi || item.pesan || item.description || ''}</p></div></li>)}</ul> : <ChartEmpty message="Insight bisnis belum tersedia." />}
        </Card>
        <Card>
          <CardHeader title="Rekomendasi" subtitle="Langkah yang dapat ditindaklanjuti" />
          {recommendations.length ? <ul className="space-y-3">{recommendations.slice(0, 4).map((item, index) => <li key={item.id || index} className="flex gap-3 rounded-lg bg-orange-light/60 p-3"><Lightbulb size={16} className="mt-0.5 shrink-0 text-orange" /><div><p className="text-sm font-semibold text-gray-800">{item.judul || item.title || 'Rekomendasi'}</p><p className="mt-1 text-xs leading-relaxed text-gray-600">{item.deskripsi || item.pesan || item.description || ''}</p></div></li>)}</ul> : <ChartEmpty message="Rekomendasi belum tersedia." />}
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Performa Live" subtitle="Interaksi dan sesi dengan performa tertinggi" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStat icon={Eye} label="Views" value={data.performance.views} />
            <MiniStat icon={Heart} label="Likes" value={data.performance.likes} />
            <MiniStat icon={MessageCircle} label="Comments" value={data.performance.comments} />
            <MiniStat icon={Activity} label="Shares" value={data.performance.shares} />
          </div>
          <h4 className="mb-2 mt-5 text-sm font-semibold text-gray-800">Sesi Terbaik</h4>
          {data.performance.sessions.length
            ? <DataTable columns={sessionColumns} data={data.performance.sessions} emptyText="Belum ada sesi terbaik." />
            : <ChartEmpty message="Belum ada sesi live dengan performa terbaik." />}
        </Card>
      </div>
      <NotificationsCard data={data.notifications} />
    </div>
  );
}

function AdminDashboard({ data }) {
  const statusEntries = Object.entries({ baru: 0, diproses: 0, dikirim: 0, selesai: 0, ...data.statuses });
  const chartRows = data.trend;
  const products = data.productsTop;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard title="Penjualan Marketplace" value={jutaSimple(data.summary.sales)} subtitle="Juta rupiah pada periode terpilih" icon={ShoppingBag} />
        <StatCard title="Jumlah Pesanan" value={data.summary.orders.toLocaleString('id-ID')} subtitle="Pesanan pada periode terpilih" icon={ClipboardList} />
        <StatCard title="Produk Aktif" value={data.stock.total.toLocaleString('id-ID')} subtitle="Produk di katalog" icon={Package} />
        <StatCard title="Stok Perlu Diperiksa" value={(data.stock.empty + data.stock.low).toLocaleString('id-ID')} subtitle={`${data.stock.empty.toLocaleString('id-ID')} habis · ${data.stock.low.toLocaleString('id-ID')} menipis`} icon={Activity} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Pesanan per Status" subtitle="Jumlah pesanan di setiap status" />
          {statusEntries.length ? (
            <div className="flex flex-wrap gap-2">
              {statusEntries.map(([status, count]) => {
                const [label, variant] = STATUS_LABELS[status] || [status, 'neutral'];
                return <Badge key={status} variant={variant}>{label}: {Number(count || 0).toLocaleString('id-ID')}</Badge>;
              })}
            </div>
          ) : <ChartEmpty message="Belum ada pesanan." />}
        </Card>
      </div>
      <TrendCard title="Penjualan Marketplace per Minggu" data={chartRows} emptyMessage="Belum ada data penjualan marketplace pada periode ini." />
      <ProductCard data={products} />
      <NotificationsCard data={data.notifications} />
    </div>
  );
}

function HostDashboard({ data }) {
  const summary = data.summary;
  const hasUnreported = data.unreported > 0;
  const upcomingColumns = [
    { key: 'judul', header: 'Judul', className: 'text-left' },
    { key: 'tanggal', header: 'Tanggal', className: 'text-left', render: (row) => tanggalIndonesia(row.tanggal) },
    { key: 'nama_platform', header: 'Platform', className: 'text-left' },
    { key: 'jam_mulai', header: 'Mulai', className: 'text-left' },
  ];
  return (
    <div className="space-y-6">
      {hasUnreported && (
        <div className="flex flex-col gap-3 rounded-xl border border-yellow-300 bg-yellow-light/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-gray-800">Ada {data.unreported} sesi yang belum dilaporkan</p>
            <p className="mt-1 text-sm text-gray-600">Lengkapi laporan live agar penjualan dan bonus tercatat.</p>
          </div>
          <Link to="/laporan-live" className="inline-flex items-center justify-center rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover">Isi Laporan</Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Penjualan Live" value={jutaSimple(summary.sales)} subtitle="Juta rupiah pada periode terpilih" icon={CircleDollarSign} />
        <StatCard title="Produk Terjual" value={summary.products.toLocaleString('id-ID')} subtitle="Unit pada periode terpilih" icon={Package} />
        <StatCard title="Jumlah Sesi" value={summary.sessions.toLocaleString('id-ID')} subtitle="Sesi pada periode terpilih" icon={Radio} />
        <StatCard title="Bonus" value={summary.bonusPeriod == null ? '—' : rupiah(summary.bonusPeriod)} subtitle={summary.bonusPeriod == null ? 'Periode terpilih belum tersedia API · Bulan ini: ' + rupiah(summary.bonusMonth) : 'Bulan ini: ' + rupiah(summary.bonusMonth)} icon={Wallet} />
      </div>
      <Card>
        <CardHeader title="Statistik Live" subtitle="Interaksi pada periode terpilih" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat icon={Eye} label="Views" value={data.performance.views} />
          <MiniStat icon={Heart} label="Likes" value={data.performance.likes} />
          <MiniStat icon={MessageCircle} label="Comments" value={data.performance.comments} />
          <MiniStat icon={ThumbsUp} label="Shares" value={data.performance.shares} />
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Jadwal Berikutnya" subtitle="Maksimal 3 jadwal mendatang" />
          {data.upcoming.length
            ? <DataTable columns={upcomingColumns} data={data.upcoming} emptyText="Belum ada jadwal mendatang." />
            : <ChartEmpty message="Belum ada jadwal live mendatang." />}
        </Card>
        <TrendCard title="Penjualan Live per Minggu" data={data.trend} emptyMessage="Belum ada data penjualan live pada periode ini." />
      </div>
      <NotificationsCard data={data.notifications} />
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role;
  const [hari, setHari] = useState(30);
  const endpoint = getDashboardEndpoint(role);
  const query = useQuery({
    queryKey: queryKeys.dashboard({ role, hari }),
    queryFn: async () => {
      const response = await api.get(endpoint, { params: { hari } });
      return response.data.data;
    },
    enabled: Boolean(endpoint),
    staleTime: 60000,
  });
  const normalized = mapDashboardData(role, query.data);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Ringkasan performa bisnis Anda"
        actions={
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="sr-only">Periode dashboard</span>
            <select
              aria-label="Periode dashboard"
              className="h-10 rounded-md border border-border bg-white px-3 text-sm text-gray-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              value={hari}
              onChange={(event) => setHari(Number(event.target.value))}
            >
              {PERIODS.map((period) => <option key={period.value} value={period.value}>{period.label}</option>)}
            </select>
          </label>
        }
      />

      {query.isLoading ? <DashboardLoading />
        : query.error ? <Card><ErrorState message={query.error.response?.data?.message || query.error.message || 'Gagal memuat dashboard.'} onRetry={query.refetch} /></Card>
          : <DashboardContent role={role} data={normalized || {}} />}
    </div>
  );
}

export default DashboardPage;


