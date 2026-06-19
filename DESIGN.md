# LiveShop Leader Dashboard — Redesign Spec
**Date**: 2026-06-19 | **Scope**: Leader Role Dashboard Redesign + Full Stack

## 1. Overview
Redesign Leader role dashboard to match reference (white bg, purple #6D5BD0). Full stack: new API, bonus engine, report pages, master data. Role-enforced.

## 2. Design System
- **Primary**: #6C4CF1 (purple) | **Success**: #22C55E | **Background**: #F8F9FC
- Cards: 12px radius, soft shadow | Typography: Inter
- Responsive: Desktop multi-col / Tablet 2-col / Mobile stack

## 3. Dashboard Layout
**Header**: Logo + "Selamat datang, [Name]" + search + theme toggle + notification bell (badge) + avatar + role chip
**Sidebar**: Grouped menus (MENU UTAMA / MASTER DATA) with icons

**5 Stat Cards**: Total Penjualan Live | Total Transaksi | Total Produk Terjual | Estimasi Bonus Host | Total Marketplace
Each: icon in colored box + label + big value + % badge (green up/red down) + sparkline

**Charts Row (3 cols)**:
1. Grafik Penjualan (60%): AreaChart, Live vs Marketplace, period switcher (Harian/Mingguan/Bulanan)
2. Performa Live Terbaik (20%): ranked top-5 list
3. Kategori Produk Terlaris (20%): donut chart

**Bottom Row (3 cards)**:
1. Penjualan per Jam: bar chart
2. Penjualan per Marketplace: horizontal progress bars
3. Notifikasi Terbaru: scrollable feed

## 4. Report Pages (Read-Only)
- /leader/laporan-live — live session reports
- /leader/laporan-marketplace — marketplace orders
- /leader/laporan-retur — return reports
No edit/delete buttons, export CSV available

## 5. Bonus Engine
**Formula**: bonus = max(0, units_sold_completed - units_returned) × bonus_rate
- Rates from `bonus_rules` table (Leader CRUD)
- Rates: Laptop = Rp10.000, Chromebook = Rp3.000
- Breakdown table: Host | Product | Category | Sold | Returned | Net | Rate | Bonus

## 6. Stok Produk (View-Only)
Leader: no add/edit/delete. Backend rejects mutations.

## 7. Master Data
| Page | Permissions |
|------|-------------|
| Produk | Full CRUD |
| Kategori | Full CRUD |
| Kondisi | Full CRUD |
| Bonus Host | Full CRUD |
| Pelanggan | Read-only |
| Marketplace | Full CRUD |
| Users | Full CRUD |
| Activity Logs | Read-only |

## 8. API Endpoints
```
GET  /api/leader/dashboard
GET  /api/leader/reports/live | marketplace | returns
GET  /api/leader/bonus/calculation
CRUD /api/leader/bonus/rules
GET  /api/leader/stock (read-only)
CRUD /api/leader/master/produk | kategori | kondisi | marketplace
CRUD /api/leader/users
GET  /api/leader/activity-logs
```

## 9. DB Changes
```sql
CREATE TABLE bonus_rules (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category_name VARCHAR(100) UNIQUE,
  bonus_rate DECIMAL(12,2),
  description VARCHAR(255),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP, updated_at TIMESTAMP
);

CREATE TABLE notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT,
  type ENUM('return','low_stock','live_completed','new_order','bonus_paid'),
  title VARCHAR(255), message TEXT, is_read BOOLEAN DEFAULT FALSE, created_at TIMESTAMP
);
```

## 10. Role Enforcement
- Frontend: no mutation buttons on Report/Stok pages
- Backend: all mutation endpoints check role === 'LEADER'

## 11. Implementation Order
1. DB schema + seed bonus_rules
2. Shared components (StatCard, DonutChart, SparklineChart, etc.)
3. LeaderLayout (sidebar + header)
4. Leader Dashboard page
5. Leader API endpoints
6. Report pages
7. Bonus calculation engine + page
8. Bonus rules Master Data
9. Other Master Data pages
10. Stock view-only enforcement
11. Polish + responsive testing

## 12. Edge Cases
- Returns > sold → bonus = 0
- No rule for category → bonus = 0
- Empty data → empty state
- API error → error state + retry
- 0% change → gray badge, no arrow
