# Rencana Implementasi Stage F2: Analisis Penjualan

## 1. Komponen UI Baru

### SegmentedTabs (components/ui/SegmentedTabs.jsx)
- Container: bg-gray-100, padding 4px, rounded-lg
- Tab: padding 8px 16px, rounded-md
- Active: bg-white, shadow-sm, text-primary
- Inactive: text-gray-500
- Ikon kecil di tiap tab

### DonutChart (components/charts/index.jsx)
- PieChart dengan innerRadius/outerRadius
- Tooltip kustom
- Legenda di bawah
- Center label untuk total

### HorizontalBarChart (components/charts/index.jsx)
- BarChart dengan layout="vertical"
- Label di sumbu Y
- Warna berdasarkan data

## 2. Download Helper

### lib/download.js
- Fungsi downloadBlob(url, filename)
- Pakai axios responseType blob
- Ekstrak filename dari Content-Disposition
- Include Authorization header

## 3. Analisis Penjualan Page (features/analisis/AnalisisPenjualanPage.jsx)

### Struktur:
- Title + subtitle
- Period dropdown + Export button
- SegmentedTabs (Ringkasan, Produk, Platform, Kategori)
- Tab state di query string

### Tab Ringkasan:
- AreaTrendChart (tren_bulanan)
- GrowthBarChart (pertumbuhan_mom)
- GroupedBarChart (perbandingan_mingguan)
- Dropdown disabled dengan tooltip

### Tab Produk:
- HorizontalBarChart (top 10)
- DataTable (produk, SKU, qty, omzet)

### Tab Platform:
- GroupedBarChart (per platform)
- DataTable (platform, marketplace, live, total)

### Tab Kategori:
- DonutChart (share omzet)
- DataTable (kategori, qty, omzet, persen)

## 4. Route & Role Protection
- Route /analisis/penjualan
- RoleRoute dengan allowedRoles=['leader']

## 5. API
- GET /analisis/penjualan?dimensi=<>&hari=<>
- GET /export/marketplace
- GET /export/live

## 6. Tests
- Tests untuk format helpers
- Tests untuk data mapping functions

## File yang perlu dibuat/diubah:
- src/components/ui/SegmentedTabs.jsx (baru)
- src/components/charts/index.jsx (tambah DonutChart, HorizontalBarChart)
- src/lib/download.js (baru)
- src/features/analisis/AnalisisPenjualanPage.jsx (baru)
- src/App.jsx (tambah route)
- src/tests/lib/format.test.js (baru)
- src/tests/features/analisis/analisisPenjualan.test.jsx (baru)
