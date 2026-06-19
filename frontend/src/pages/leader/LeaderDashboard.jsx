import { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, Grid, Skeleton, Stack, Typography,
} from '@mui/material';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import ReceiptIcon from '@mui/icons-material/Receipt';
import InventoryIcon from '@mui/icons-material/Inventory';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import StorefrontIcon from '@mui/icons-material/Storefront';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import StatCard from '../../components/common/StatCard';
import { DonutChart, ProgressBarList, PeriodSwitcher } from '../../components/common/Charts';
import TopPerformersList from '../../components/common/TopPerformersList';
import NotificationFeed from '../../components/common/NotificationFeed';
import { dashboardAPI } from '../../services';

const fmtRp = (v) => `Rp ${(v || 0).toLocaleString('id-ID')}`;

/* ─── Fallback mock data (used when API returns empty) ──────────────────────── */

const FALLBACK_STATS = {
  totalLiveSales: 125750000, totalLiveSalesChange: 12.5,
  totalTransactions: 847, totalTransactionsChange: 8.3,
  totalProductsSold: 3420, totalProductsSoldChange: 15.7,
  estimatedBonusHost: 8750000, estimatedBonusHostChange: 10.2,
  totalMarketplaceSales: 89400000, totalMarketplaceSalesChange: -3.4,
};

const FALLBACK_SPARKLINES = {
  liveSales: [8, 12, 9, 14, 16, 13, 18, 22],
  transactions: [40, 55, 48, 62, 70, 65, 80, 84],
  productsSold: [200, 280, 320, 410, 480, 520, 600, 680],
  bonusHost: [600, 700, 750, 820, 900, 950, 1000, 1100],
  marketplace: [15, 18, 14, 20, 22, 19, 24, 26],
};

const FALLBACK_SALES_CHART = {
  daily: [
    { date: '00', live: 0, marketplace: 0 }, { date: '03', live: 500000, marketplace: 200000 },
    { date: '06', live: 2000000, marketplace: 1500000 }, { date: '09', live: 8500000, marketplace: 6200000 },
    { date: '12', live: 12000000, marketplace: 9800000 }, { date: '15', live: 9500000, marketplace: 7200000 },
    { date: '18', live: 15000000, marketplace: 11000000 }, { date: '21', live: 8000000, marketplace: 6000000 },
    { date: '24', live: 2000000, marketplace: 1500000 },
  ],
  weekly: [
    { date: 'Sen', live: 25000000, marketplace: 18000000 }, { date: 'Sel', live: 28000000, marketplace: 20000000 },
    { date: 'Rab', live: 22000000, marketplace: 16000000 }, { date: 'Kam', live: 35000000, marketplace: 25000000 },
    { date: 'Jum', live: 42000000, marketplace: 32000000 }, { date: 'Sab', live: 55000000, marketplace: 40000000 },
    { date: 'Min', live: 30000000, marketplace: 22000000 },
  ],
  monthly: [
    { date: 'Jan', live: 80000000, marketplace: 60000000 }, { date: 'Feb', live: 95000000, marketplace: 72000000 },
    { date: 'Mar', live: 110000000, marketplace: 85000000 }, { date: 'Apr', live: 98000000, marketplace: 75000000 },
    { date: 'Mei', live: 125000000, marketplace: 94000000 }, { date: 'Jun', live: 135000000, marketplace: 102000000 },
  ],
};

const FALLBACK_TOP = [
  { rank: 1, title: 'Flash Sale Lenovo Gaming', subtitle: 'Host: Budi Santoso', value: 'Rp 25.000.000' },
  { rank: 2, title: 'Weekend Deal HP Pavilion', subtitle: 'Host: Siti Rahmaniah', value: 'Rp 18.500.000' },
  { rank: 3, title: 'Promo Spesial Chromebook', subtitle: 'Host: Ahmad Wijaya', value: 'Rp 12.300.000' },
  { rank: 4, title: 'Live Shopping Acer Aspire', subtitle: 'Host: Dewi Lestari', value: 'Rp 9.800.000' },
  { rank: 5, title: 'Midnight Sale ASUS ROG', subtitle: 'Host: Rizky Pratama', value: 'Rp 7.200.000' },
];

const FALLBACK_CATS = [
  { name: 'Laptop', value: 45, color: '#6C4CF1' }, { name: 'Chromebook', value: 30, color: '#8A6CFF' },
  { name: 'Aksesoris', value: 15, color: '#22C55E' }, { name: 'Lainnya', value: 10, color: '#F59E0B' },
];

const FALLBACK_HOURLY = [
  { hour: '00-06', sales: 5000000 }, { hour: '06-12', sales: 25000000 },
  { hour: '12-18', sales: 51000000 }, { hour: '18-24', sales: 79000000 },
];

const FALLBACK_MP = [
  { label: 'Shopee', value: 35000000, total: 89400000, color: '#EE4D2D' },
  { label: 'Tokopedia', value: 28000000, total: 89400000, color: '#03AC0E' },
  { label: 'Lazada', value: 15000000, total: 89400000, color: '#0F147A' },
  { label: 'TikTok Shop', value: 11000000, total: 89400000, color: '#000000' },
  { label: 'Blibli', value: 400000, total: 89400000, color: '#6C4CF1' },
];

const FALLBACK_NOTIFS = [
  { id: 1, type: 'return', title: 'Retur Baru', message: 'Order #LS-20240601 diajukan retur — Lenovo IdeaPad Gaming', created_at: '2026-06-19T10:30:00Z' },
  { id: 2, type: 'low_stock', title: 'Stok Rendah', message: 'HP Pavilion只剩 3 unit', created_at: '2026-06-19T09:15:00Z' },
  { id: 3, type: 'live_completed', title: 'Live Selesai', message: 'Flash Sale Lenovo Gaming telah selesai — revenue Rp 25.000.000', created_at: '2026-06-19T08:00:00Z' },
  { id: 4, type: 'new_order', title: 'Order Baru', message: 'Shopee — Order #SP-9876543 sejumlah 2 unit', created_at: '2026-06-19T07:45:00Z' },
  { id: 5, type: 'bonus_paid', title: 'Bonus Dibayar', message: 'Bonus host Budi Santoso periode Mei telah dibayar — Rp 2.400.000', created_at: '2026-06-19T06:00:00Z' },
  { id: 6, type: 'return', title: 'Retur Disetujui', message: 'Retur Order #MP-456789 untuk Chromebook disetujui', created_at: '2026-06-18T22:30:00Z' },
  { id: 7, type: 'low_stock', title: 'Stok Rendah', message: 'ASUS ROG Zephyrus只剩 5 unit', created_at: '2026-06-18T21:00:00Z' },
  { id: 8, type: 'live_completed', title: 'Live Selesai', message: 'Weekend Deal HP Pavilion telah selesai — revenue Rp 18.500.000', created_at: '2026-06-18T20:00:00Z' },
];

/* ─── Tooltip helpers ──────────────────────────────────────────────────────── */

const tooltipFormatter = (value) => [fmtRp(value), ''];
const tooltipStyle = { contentStyle: { borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }, itemStyle: { fontSize: 12 } };

/* ─── Dashboard Page ───────────────────────────────────────────────────────── */

const LeaderDashboard = () => {
  const [period, setPeriod] = useState('monthly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (p) => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardAPI.leader({ period: p || period });
      setData(res.data.data);
    } catch (err) {
      console.error('Dashboard load error:', err);
      setError(err.response?.data?.message || err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(period); }, [period]);

  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={240} height={40} sx={{ mb: 3 }} />
        <Grid container spacing={2} mb={3}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Grid item xs={12} sm={6} lg={2.4} key={i}>
              <Card sx={{ height: 160 }}>
                <CardContent>
                  <Skeleton variant="text" />
                  <Skeleton variant="text" width="60%" height={36} />
                  <Skeleton variant="rectangular" height={40} sx={{ mt: 2 }} />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <Typography variant="h5" fontWeight={700} mb={3}>Dashboard</Typography>
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={() => load(period)}>Retry</Button>}
        >
          {error}
        </Alert>
      </Box>
    );
  }

  // Use real data or fallback to mock data
  const stats = data?.stats || FALLBACK_STATS;
  const salesChart = (data?.salesChart?.length ? data.salesChart : FALLBACK_SALES_CHART[period] || FALLBACK_SALES_CHART.monthly);
  const topPerformers = data?.topPerformers?.length ? data.topPerformers : FALLBACK_TOP;
  const categories = data?.categoryBreakdown?.length ? data.categoryBreakdown : FALLBACK_CATS;
  const hourlySales = data?.hourlySales?.length ? data.hourlySales : FALLBACK_HOURLY;
  const marketplaceSales = data?.marketplaceSales?.length ? data.marketplaceSales : FALLBACK_MP;
  const notifications = data?.notifications?.length ? data.notifications : FALLBACK_NOTIFS;

  return (
    <Box>
      {/* Page title */}
      <Typography variant="h5" fontWeight={700} mb={3}>
        Dashboard
      </Typography>

      {/* ── Stat Cards ─────────────────────────────────────────────────────── */}
      <Grid container spacing={2} mb={3}>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            title="Total Penjualan Live"
            value={fmtRp(stats.totalLiveSales)}
            icon={<ShoppingCartIcon />}
            color="#6C4CF1"
            change={stats.totalLiveSalesChange}
            sparklineData={FALLBACK_SPARKLINES.liveSales}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            title="Total Transaksi"
            value={stats.totalTransactions}
            icon={<ReceiptIcon />}
            color="#3B82F6"
            change={stats.totalTransactionsChange}
            sparklineData={FALLBACK_SPARKLINES.transactions}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            title="Total Produk Terjual"
            value={stats.totalProductsSold.toLocaleString('id-ID')}
            icon={<InventoryIcon />}
            color="#F59E0B"
            change={stats.totalProductsSoldChange}
            sparklineData={FALLBACK_SPARKLINES.productsSold}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            title="Estimasi Bonus Host"
            value={fmtRp(stats.estimatedBonusHost)}
            icon={<EmojiEventsIcon />}
            color="#10B981"
            change={stats.estimatedBonusHostChange}
            sparklineData={FALLBACK_SPARKLINES.bonusHost}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <StatCard
            title="Total Marketplace"
            value={fmtRp(stats.totalMarketplaceSales)}
            icon={<StorefrontIcon />}
            color="#8A6CFF"
            change={stats.totalMarketplaceSalesChange}
            sparklineData={FALLBACK_SPARKLINES.marketplace}
          />
        </Grid>
      </Grid>

      {/* ── Charts Row ─────────────────────────────────────────────────────── */}
      <Grid container spacing={2} mb={3}>
        {/* Sales Chart (wider) */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="h6" fontWeight={700}>
                  Grafik Penjualan
                </Typography>
                <PeriodSwitcher value={period} onChange={setPeriod} />
              </Stack>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={salesChart} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="liveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6C4CF1" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#6C4CF1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="marketGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8A6CFF" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#8A6CFF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
                  <Tooltip formatter={tooltipFormatter} contentStyle={tooltipStyle.contentStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="live" stroke="#6C4CF1" strokeWidth={2} fill="url(#liveGrad)" name="Live Sales" dot={false} />
                  <Area type="monotone" dataKey="marketplace" stroke="#8A6CFF" strokeWidth={2} fill="url(#marketGrad)" name="Marketplace" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Right column: top performers + donut */}
        <Grid item xs={12} lg={4}>
          <Stack spacing={2}>
            <TopPerformersList items={topPerformers} />
            <DonutChart data={categories} title="Kategori Produk Terlaris" />
          </Stack>
        </Grid>
      </Grid>

      {/* ── Bottom Row ─────────────────────────────────────────────────────── */}
      <Grid container spacing={2}>
        {/* Hourly sales */}
        <Grid item xs={12} md={4}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} mb={2}>
                Penjualan per Jam
              </Typography>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={hourlySales} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000000).toFixed(0)}jt`} />
                  <Tooltip formatter={tooltipFormatter} contentStyle={tooltipStyle.contentStyle} />
                  <Bar dataKey="sales" fill="#6C4CF1" radius={[4, 4, 0, 0]} name="Sales" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Marketplace breakdown */}
        <Grid item xs={12} md={4}>
          <ProgressBarList
            items={marketplaceSales}
            title="Penjualan Marketplace"
          />
        </Grid>

        {/* Notifications */}
        <Grid item xs={12} md={4}>
          <NotificationFeed items={notifications} />
        </Grid>
      </Grid>
    </Box>
  );
};

export default LeaderDashboard;
