import { useState } from 'react';
import { Card, CardHeader, Badge, Button, StatCard } from '@/components/ui';
import { AreaTrendChart, GrowthBarChart } from '@/components/charts';
import { ShoppingCart, Users, Radio, DollarSign } from 'lucide-react';

const SAMPLE_TREND_DATA = [
  { bulan: 'Jul', marketplace: 45000000, live: 32000000 },
  { bulan: 'Agt', marketplace: 52000000, live: 38000000 },
  { bulan: 'Sep', marketplace: 48000000, live: 35000000 },
  { bulan: 'Okt', marketplace: 61000000, live: 42000000 },
  { bulan: 'Nov', marketplace: 72000000, live: 55000000 },
  { bulan: 'Des', marketplace: 85000000, live: 68000000 },
];

const SAMPLE_GROWTH_DATA = [
  { minggu: 'Minggu 1', pertumbuhan: 12.5 },
  { minggu: 'Minggu 2', pertumbuhan: 8.3 },
  { minggu: 'Minggu 3', pertumbuhan: -3.2 },
  { minggu: 'Minggu 4', pertumbuhan: 15.7 },
];

export function DevGallery() {
  const [selectedTab, setSelectedTab] = useState('ringkasan');

  const tabs = [
    { key: 'ringkasan', label: 'Ringkasan' },
    { key: 'produk', label: 'Produk' },
    { key: 'platform', label: 'Platform' },
    { key: 'kategori', label: 'Kategori' },
  ];

  return (
    <div className="p-8 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Komponen UI</h1>
        <p className="text-sm text-gray-500">Galeri pengembangan - semua komponen UI Technovo</p>
      </div>

      {/* Buttons */}
      <Card className="mb-6">
        <CardHeader title="Button" subtitle="Varian tombol" />
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="success">Success</Button>
          <Button loading>Loading</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </Card>

      {/* Badges */}
      <Card className="mb-6">
        <CardHeader title="Badge" subtitle="Status dan label" />
        <div className="flex flex-wrap gap-3">
          <Badge variant="neutral">Neutral</Badge>
          <Badge variant="primary">Primary</Badge>
          <Badge variant="success">Success</Badge>
          <Badge variant="warning">Warning</Badge>
          <Badge variant="danger">Danger</Badge>
          <Badge variant="orange">Orange</Badge>
        </div>
      </Card>

      {/* Stat Cards */}
      <Card className="mb-6">
        <CardHeader title="StatCard" subtitle="Kartu statistik ringkasan" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard
            title="Total Penjualan"
            value="Rp 142.5Jt"
            subtitle="Marketplace + Live"
            icon={DollarSign}
            trend={12.5}
          />
          <StatCard
            title="Transaksi"
            value="1,234"
            subtitle="Pesanan marketplace"
            icon={ShoppingCart}
            trend={-3.2}
          />
          <StatCard
            title="Pelanggan"
            value="856"
            subtitle="Pelanggan aktif"
            icon={Users}
            trend={8.1}
          />
          <StatCard
            title="Sesi Live"
            value="45"
            subtitle="Bulan ini"
            icon={Radio}
            trend={22.3}
          />
        </div>
      </Card>

      {/* Tabs */}
      <Card className="mb-6">
        <CardHeader title="Segmented Tabs" subtitle="Tab segmen analisis" />
        <div className="flex gap-1 p-1 bg-gray-100 rounded-lg w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedTab(tab.key)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                selectedTab === tab.key
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-500 mt-2">Tab aktif: {selectedTab}</p>
      </Card>

      {/* Area Trend Chart */}
      <Card className="mb-6">
        <CardHeader title="Area Trend Chart" subtitle="Tren Marketplace vs Live" />
        <AreaTrendChart data={SAMPLE_TREND_DATA} />
      </Card>

      {/* Growth Bar Chart */}
      <Card className="mb-6">
        <CardHeader title="Growth Bar Chart" subtitle="Pertumbuhan Mingguan" />
        <GrowthBarChart data={SAMPLE_GROWTH_DATA} />
      </Card>

      {/* Color Palette */}
      <Card>
        <CardHeader title="Color Palette" subtitle="Warna utama Technovo" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="h-12 bg-primary rounded-lg mb-2" />
            <p className="text-sm font-medium">Primary</p>
            <p className="text-xs text-gray-500">#6D45C9</p>
          </div>
          <div>
            <div className="h-12 bg-orange rounded-lg mb-2" />
            <p className="text-sm font-medium">Orange</p>
            <p className="text-xs text-gray-500">#F97316</p>
          </div>
          <div>
            <div className="h-12 bg-red rounded-lg mb-2" />
            <p className="text-sm font-medium">Red</p>
            <p className="text-xs text-gray-500">#EF4444</p>
          </div>
          <div>
            <div className="h-12 bg-green rounded-lg mb-2" />
            <p className="text-sm font-medium">Green</p>
            <p className="text-xs text-gray-500">#10B981</p>
          </div>
        </div>
      </Card>

      <p className="text-center text-xs text-gray-400 mt-8">
        Halaman ini akan dihapus setelah pengembangan selesai
      </p>
    </div>
  );
}
