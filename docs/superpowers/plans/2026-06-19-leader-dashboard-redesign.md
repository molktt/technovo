# LiveShop Leader Dashboard — Implementation Plan

**Goal:** Redesign Leader role dashboard to match reference UI (white bg, purple accent, stat cards with sparklines, grouped sidebar), build bonus calculation engine, report pages, master data pages — all with proper role enforcement.

**Tech Stack:** React 19 + Vite + MUI v6 + Recharts (frontend); Node.js + Express + MySQL + JWT (backend)

## Global Constraints
- Theme primary color: #6C4CF1
- Background: #F8F9FC, Card: #FFFFFF
- Card border-radius: 16px
- Bonus formula: max(0, units_sold_completed - units_returned) x bonus_rate
- Only COMPLETED orders count; returns excluded
- Bonus rates in bonus_rules table, configurable by Leader
- Role enforcement: frontend hides buttons, backend rejects mutations

---

## PHASE 1: Database Schema (Task 1)

### Task 1: Update DB Schema + Notifications Table

**Files:**
- Modify: backend/src/sql/technovo_db.sql

**Steps:**
- [ ] 1. Read backend/src/sql/technovo_db.sql — find bonus_rules CREATE TABLE around line 50
- [ ] 2. Edit bonus_rules CREATE TABLE: add is_active TINYINT(1) DEFAULT 1, description VARCHAR(255), updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- [ ] 3. Add DROP TABLE IF EXISTS notifications; after other DROP TABLE statements (around line 20)
- [ ] 4. Add notifications CREATE TABLE after bonus_rules table definition:
```sql
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  type ENUM('return','low_stock','live_completed','new_order','bonus_paid') NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_notifications_user (user_id),
  INDEX idx_notifications_created (created_at)
) ENGINE=InnoDB;
```
- [ ] 5. Update bonus_rules seed INSERT to include new columns: INSERT INTO bonus_rules (category_id, bonus_amount, description, is_active) VALUES (1, 10000, 'Bonus per unit Laptop', 1), (2, 3000, 'Bonus per unit Chromebook', 1)
- [ ] 6. Commit with: git add backend/src/sql/technovo_db.sql && git commit -m "db: add notifications table and update bonus_rules schema

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 2: Shared Components

### Task 2: Upgrade StatCard + Build Chart Components

**Files:**
- Modify: frontend/src/components/common/StatCard.jsx
- Create: frontend/src/components/common/Charts.jsx

**StatCard Upgrade — Add sparkline + percent badge:**
The existing StatCard (read it first) needs these new props:
- change: number (e.g. 12.5) — percent change vs previous period
- sparklineData: array of numbers (e.g. [10, 15, 12, 18, 20]) — mini chart data
- sparklineColor: string (default primary color)

The card layout should be:
- Top row: icon in colored rounded box (left) + % change badge (right, green/red/gray chip with arrow icon)
- Middle: label (small gray text) + value (large bold number)
- Bottom: tiny SparklineChart (no axes, no tooltip, just the line)

Use recharts LineChart with ResponsiveContainer. The badge shows: 
- Green (#22C55E) + TrendingUp icon if change > 0
- Red (#EF4444) + TrendingDown icon if change < 0
- Gray (#6B7280) + Minus icon if change === 0

**Charts.jsx — Export these reusable components:**

SparklineChart: Accepts data (array), color (string). Renders a tiny recharts LineChart, no XAxis, no YAxis, no Tooltip, no Legend. Just the line and a filled area underneath.

DonutChart: Accepts data (array of {name, value, color}), title (string). Renders PieChart with innerRadius/outerRadius creating donut hole, custom legend below with colored dots.

ProgressBarList: Accepts items (array of {label, value, total, color}). Renders a list of rows, each with: label text, value text (right), LinearProgress bar colored.

PeriodSwitcher: Accepts value, onChange. Renders MuiTabs with three tabs: Harian | Mingguan | Bulanan.

**Steps:**
- [ ] 1. Read frontend/src/components/common/StatCard.jsx
- [ ] 2. Edit StatCard: add imports for TrendingUp, TrendingDown, Minus, Chip from MUI icons-material, and LineChart/Line/ResponsiveContainer from recharts
- [ ] 3. Edit StatCard props: add change?, sparklineData?, sparklineColor?
- [ ] 4. Restructure card content to include % badge (top right of icon area) and sparkline at bottom
- [ ] 5. Create Charts.jsx with SparklineChart, DonutChart, ProgressBarList, PeriodSwitcher
- [ ] 6. Export all four components from Charts.jsx
- [ ] 7. Commit: git add frontend/src/components/common/StatCard.jsx frontend/src/components/common/Charts.jsx && git commit -m "feat(ui): upgrade StatCard with sparkline and percent badge, add chart components

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

### Task 3: Build TopPerformersList + NotificationFeed

**Files:**
- Create: frontend/src/components/common/TopPerformersList.jsx
- Create: frontend/src/components/common/NotificationFeed.jsx

**TopPerformersList.jsx:**
A card component showing a ranked list of top performers. Props:
- title: string (e.g. "Performa Live Terbaik")
- items: array of {rank (1-5), title, subtitle?, value}

Layout:
- Card with title header
- Numbered list: each row has a colored rank circle (1=gold, 2= silver, 3=bronze, others=gray) + title (truncated) + value right-aligned and bold
- Show up to 5 items

**NotificationFeed.jsx:**
A scrollable notification list. Props:
- items: array of {id, type ('return'|'low_stock'|'live_completed'|'new_order'), title, message, created_at}
- onViewAll?: function (optional link at bottom)

Layout:
- Card with "Notifikasi Terbaru" title and notification bell icon
- Scrollable list (max-height 300px, overflow-y auto)
- Each item: small colored circle icon (matches type) + title + message (truncated) + time ago (small gray text, right)
- "Lihat Semua" link at bottom if onViewAll provided
- Type colors: return=#EF4444, low_stock=#F59E0B, live_completed=#22C55E, new_order=#6C4CF1

**Steps:**
- [ ] 1. Create TopPerformersList.jsx with the structure above using Box, Card, CardContent, Typography, Avatar
- [ ] 2. Create NotificationFeed.jsx with the structure above
- [ ] 3. Import NotificationFeed into Charts.jsx and re-export (or export from both files)
- [ ] 4. Commit: git add frontend/src/components/common/TopPerformersList.jsx frontend/src/components/common/NotificationFeed.jsx && git commit -m "feat(ui): add TopPerformersList and NotificationFeed components

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 3: LeaderLayout

### Task 4: Build LeaderLayout with Grouped Sidebar

**Files:**
- Create: frontend/src/components/layout/LeaderLayout.jsx
- Modify: frontend/src/routes/AppRoutes.jsx

**LeaderLayout.jsx — Structure:**

Outer container: Box with display:flex, minHeight:100vh, bgcolor:background.default

Top Header (AppBar-like, full width):
- Left section: Avatar with "TN" logo + "LiveShop" text + Typography "Dashboard" + greeting "Selamat datang, [user.name]"
- Right section: Search (TextField with SearchIcon), Theme toggle (IconButton with LightMode/DarkMode), Notification bell (Badge wrapped IconButton), User avatar + name + "Leader" chip

Left Sidebar (Drawer, 260px width):
- TECHNOVO logo header
- "MENU UTAMA" section header (Typography, uppercase, small, gray)
- Menu items: Dashboard (/leader/dashboard), Laporan Live (/leader/laporan-live), Laporan Marketplace (/leader/laporan-marketplace), Laporan Retur (/leader/laporan-retur), Perhitungan Bonus (/leader/perhitungan-bonus)
- Divider
- "MASTER DATA" section header
- Menu items: Produk (/leader/master-data/produk), Kategori (/leader/master-data/kategori), Kondisi (/leader/master-data/kondisi), Bonus Host (/leader/master-data/bonus-host), Pelanggan (/leader/master-data/pelanggan), Marketplace (/leader/master-data/marketplace), Stok (/leader/stok), Users (/leader/users), Log Aktivitas (/leader/activity-logs)
- Bottom: User info + Logout button

Use existing MUI patterns from MainLayout.jsx. Make it responsive: collapse to hamburger menu on mobile.

Main content: Box with Outlet from react-router

**Steps:**
- [ ] 1. Read frontend/src/layouts/MainLayout.jsx carefully for patterns
- [ ] 2. Create LeaderLayout.jsx with the full structure above
- [ ] 3. Import useAuth from context/AuthContext for user info
- [ ] 4. Use MuiDrawer, MuiAppBar/Box for header, NavLink for active menu highlighting
- [ ] 5. Test: npm run dev and navigate to /leader/dashboard — should see new layout
- [ ] 6. Commit: git add frontend/src/components/layout/LeaderLayout.jsx && git commit -m "feat(layout): add LeaderLayout with grouped sidebar navigation

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 4: Leader Dashboard Page

### Task 5: Build Complete Leader Dashboard Page

**Files:**
- Modify: frontend/src/pages/leader/LeaderDashboard.jsx
- Modify: frontend/src/routes/AppRoutes.jsx (update to use LeaderLayout)

**LeaderDashboard.jsx — Full Layout:**

```jsx
import { useState } from 'react';
import { Box, Grid, Typography, Card, CardContent } from '@mui/material';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import LeaderLayout from '../../components/layout/LeaderLayout';
import StatCard from '../../components/common/StatCard';
import { DonutChart, SparklineChart, ProgressBarList, PeriodSwitcher } from '../../components/common/Charts';
import TopPerformersList from '../../components/common/TopPerformersList';
import NotificationFeed from '../../components/common/NotificationFeed';
```

**5 Stat Cards (Grid item xs=12 sm=6 lg=2.4):**
1. Total Penjualan Live: ShoppingCart icon, purple, Rp formatted
2. Total Transaksi: Receipt icon, blue
3. Total Produk Terjual: Inventory icon, orange
4. Estimasi Bonus Host: EmojiEvents icon, yellow/gold
5. Total Marketplace: Storefront icon, green

Each StatCard: show change badge (+12.5% green, -5.2% red, 0% gray) and sparkline.

**Charts Row (Grid container spacing=2):**
- lg=8: Grafik Penjualan card with PeriodSwitcher (Harian/Mingguan/Bulanan) + AreaChart with Live and Marketplace series. Use recharts AreaChart.
- lg=4: Stack two cards vertically: Performa Live Terbaik (TopPerformersList) + Kategori Produk Terlaris (DonutChart)

**Bottom Row (Grid container spacing=2):**
- lg=4: Penjualan per Jam — BarChart showing sales by hour
- lg=4: Marketplace Breakdown — ProgressBarList with Shopee, Tokopedia, Lazada, TikTok Shop, etc.
- lg=4: Notifikasi Terbaru — NotificationFeed with recent activities

**Steps:**
- [ ] 1. Read existing LeaderDashboard.jsx and DashboardView.jsx
- [ ] 2. Replace LeaderDashboard.jsx content with new design above
- [ ] 3. Use mock data (clearly comment // MOCK DATA) for all chart data initially
- [ ] 4. Add useState for period switcher
- [ ] 5. Wrap entire page in LeaderLayout
- [ ] 6. Test at http://localhost:5173/leader/dashboard — verify no console errors
- [ ] 7. Commit: git add frontend/src/pages/leader/LeaderDashboard.jsx && git commit -m "feat(leader): complete dashboard redesign with stat cards, charts, and grouped layout

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 5: Backend API

### Task 6: Build Leader Dashboard API Endpoint

**Files:**
- Create: backend/src/controllers/leaderDashboardController.js
- Create: backend/src/routes/leaderDashboardRoutes.js
- Modify: backend/src/server.js (add route registration)
- Modify: frontend/src/services/index.js (add API client)

**GET /api/leader/dashboard?period=daily|weekly|monthly**

Response shape:
```json
{
  "stats": {
    "totalLiveSales": 125000000,
    "totalLiveSalesChange": 12.5,
    "totalTransactions": 450,
    "totalTransactionsChange": 8.3,
    "totalProductsSold": 1200,
    "totalProductsSoldChange": 15.0,
    "estimatedBonusHost": 3500000,
    "estimatedBonusHostChange": 10.0,
    "totalMarketplaceSales": 89000000,
    "totalMarketplaceSalesChange": -3.2
  },
  "salesChart": [
    {"date": "00:00", "live": 0, "marketplace": 0},
    {"date": "01:00", "live": 500000, "marketplace": 200000}
    // ... for each period
  ],
  "topPerformers": [
    {"rank": 1, "title": "Flash Sale Lenovo Gaming", "subtitle": "Host: Budi Santoso", "value": "Rp 25.000.000"},
    {"rank": 2, "title": "Weekend Deal HP Laptop", "subtitle": "Host: Siti Rahmaniah", "value": "Rp 18.500.000"}
    // ... top 5
  ],
  "categoryBreakdown": [
    {"name": "Laptop", "value": 45, "color": "#6C4CF1"},
    {"name": "Chromebook", "value": 30, "color": "#8A6CFF"},
    {"name": "Aksesoris", "value": 15, "color": "#22C55E"},
    {"name": "Lainnya", "value": 10, "color": "#F59E0B"}
  ],
  "hourlySales": [
    {"hour": "00-06", "sales": 500000},
    {"hour": "06-12", "sales": 2500000},
    {"hour": "12-18", "sales": 5000000},
    {"hour": "18-24", "sales": 8000000}
  ],
  "marketplaceSales": [
    {"platform": "Shopee", "sales": 35000000, "percentage": 39, "color": "#EE4D2D"},
    {"platform": "Tokopedia", "sales": 28000000, "percentage": 31, "color": "#03AC0E"},
    {"platform": "Lazada", "sales": 15000000, "percentage": 17, "color": "#0F147A"},
    {"platform": "TikTok Shop", "sales": 11000000, "percentage": 13, "color": "#000000"}
  ],
  "notifications": [
    {"id": 1, "type": "return", "title": "Retur Baru", "message": "Order #12345 diajukan retur - Laptop Lenovo", "created_at": "2026-06-19T10:30:00Z"},
    {"id": 2, "type": "low_stock", "title": "Stok Rendah", "message": "HP Pavilion只剩 3 unit", "created_at": "2026-06-19T09:15:00Z"}
    // ... up to 10
  ]
}
```

**SQL Queries:**
- Stats: query current period totals and previous period totals, calculate percentage change
- Sales chart: GROUP BY date column with period-appropriate grouping (HOUR/DAY/MONTH)
- Top performers: JOIN live_sales + live_schedules + users, ORDER BY total_amount DESC LIMIT 5
- Category breakdown: JOIN live_sale_items + products + categories, SUM quantity GROUP BY category
- Hourly sales: GROUP BY HOUR(sale_date)
- Marketplace sales: JOIN marketplace_orders + platforms GROUP BY platform
- Notifications: SELECT FROM notifications ORDER BY created_at DESC LIMIT 10

**Steps:**
- [ ] 1. Create backend/src/controllers/leaderDashboardController.js
- [ ] 2. Implement getLeaderDashboard with all SQL queries and mock data fallback
- [ ] 3. Create backend/src/routes/leaderDashboardRoutes.js with: router.get('/dashboard', auth.authenticate, role('LEADER'), getLeaderDashboard)
- [ ] 4. Register route in backend/src/server.js: const leaderDashboardRoutes = require('./routes/leaderDashboardRoutes'); app.use('/api/leader', leaderDashboardRoutes)
- [ ] 5. Add to frontend/src/services/index.js: export const leaderDashboardAPI = { getDashboard: (params) => api.get('/leader/dashboard', {params}) }
- [ ] 6. Test GET /api/leader/dashboard returns valid JSON
- [ ] 7. Commit: git add backend/src/controllers/leaderDashboardController.js backend/src/routes/leaderDashboardRoutes.js backend/src/server.js frontend/src/services/index.js && git commit -m "feat(api): add leader dashboard rich data endpoint

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

### Task 7: Build Bonus Calculation Engine

**Files:**
- Create: backend/src/controllers/bonusCalculationController.js
- Create: backend/src/routes/bonusCalculationRoutes.js
- Modify: backend/src/server.js (register routes)
- Modify: backend/src/routes/bonusRoutes.js (add LEADER CRUD for bonus rules)
- Modify: frontend/src/services/index.js (add API client)

**GET /api/leader/bonus/calculation**

Returns the full bonus breakdown:
```json
{
  "summary": {
    "totalBonus": 8750000,
    "totalHosts": 12,
    "totalProductsSold": 875,
    "totalReturned": 25
  },
  "items": [
    {
      "host_name": "Budi Santoso",
      "product_name": "Lenovo IdeaPad Gaming",
      "category_name": "Laptop",
      "units_sold_completed": 50,
      "units_returned": 2,
      "units_counted": 48,
      "bonus_rate": 10000,
      "total_bonus": 480000
    }
    // ... more rows
  ]
}
```

**SQL Query:**
```sql
SELECT 
  u.name as host_name,
  p.name as product_name,
  c.name as category_name,
  COALESCE(SUM(CASE WHEN ls.status='completed' THEN lsi.quantity ELSE 0 END), 0) as units_sold_completed,
  COALESCE((
    SELECT COALESCE(SUM(r.quantity), 0) FROM returns r 
    WHERE r.product_id = p.id AND r.host_id = u.id
  ), 0) as units_returned,
  GREATEST(0, 
    COALESCE(SUM(CASE WHEN ls.status='completed' THEN lsi.quantity ELSE 0 END), 0) - 
    COALESCE((
      SELECT COALESCE(SUM(r.quantity), 0) FROM returns r 
      WHERE r.product_id = p.id AND r.host_id = u.id
    ), 0)
  ) as units_counted,
  COALESCE(br.bonus_amount, 0) as bonus_rate,
  GREATEST(0, 
    COALESCE(SUM(CASE WHEN ls.status='completed' THEN lsi.quantity ELSE 0 END), 0) - 
    COALESCE((
      SELECT COALESCE(SUM(r.quantity), 0) FROM returns r 
      WHERE r.product_id = p.id AND r.host_id = u.id
    ), 0)
  ) * COALESCE(br.bonus_amount, 0) as total_bonus
FROM users u
LEFT JOIN live_sales ls ON u.id = ls.host_id
LEFT JOIN live_sale_items lsi ON ls.id = lsi.live_sale_id
LEFT JOIN products p ON lsi.product_id = p.id
LEFT JOIN categories c ON p.category_id = c.id
LEFT JOIN bonus_rules br ON c.id = br.category_id AND br.is_active = 1
WHERE u.role = 'HOST'
GROUP BY u.id, u.name, p.id, p.name, c.id, c.name, br.bonus_amount
HAVING units_sold_completed > 0
ORDER BY total_bonus DESC
```

**Bonus Rules CRUD:**
GET /api/leader/bonus/rules - list all rules
POST /api/leader/bonus/rules - create: {category_id, bonus_amount, description}
PUT /api/leader/bonus/rules/:id - update
DELETE /api/leader/bonus/rules/:id - delete

**Steps:**
- [ ] 1. Create bonusCalculationController.js with getBonusCalculation function
- [ ] 2. Add getBonusRules, createBonusRule, updateBonusRule, deleteBonusRule functions
- [ ] 3. Create bonusCalculationRoutes.js with all endpoints
- [ ] 4. Register in server.js
- [ ] 5. Add bonus CRUD to bonusRoutes.js for LEADER role
- [ ] 6. Add to frontend/services/index.js: leaderBonusAPI object
- [ ] 7. Commit: git add backend/src/controllers/bonusCalculationController.js backend/src/routes/bonusCalculationRoutes.js backend/src/routes/bonusRoutes.js backend/src/server.js frontend/src/services/index.js && git commit -m "feat(bonus): add bonus calculation engine with rules CRUD

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 6: Report Pages

### Task 8: Build Read-Only Report Pages

**Files:**
- Create: frontend/src/pages/leader/reports/LiveReport.jsx
- Create: frontend/src/pages/leader/reports/MarketplaceReport.jsx
- Create: frontend/src/pages/leader/reports/ReturnReport.jsx
- Modify: frontend/src/routes/AppRoutes.jsx

**Common pattern for all three:**
- Wrap in LeaderLayout
- Use DataTable component with no onAdd prop (no Add button)
- Each column has render functions for formatting (currency, badges, dates)
- Export CSV button available
- Read-only: no edit/delete buttons

**LiveReport.jsx:**
- Title: Laporan Live
- Columns: Tanggal (render from sale_date), Judul Sesi (join live_schedules.title), Host (users.name), Total Penjualan (Rp formatted), Total Unit (sum of quantities), Status (colored Chip: completed=green, pending=orange, cancelled=red)
- Filter: by status (all/completed/pending/cancelled)

**MarketplaceReport.jsx:**
- Title: Laporan Marketplace
- Columns: Tanggal (order_date), Marketplace (platforms.name), Total Penjualan (Rp), Jumlah Order (count), Status
- Filter: by platform, by status

**ReturnReport.jsx:**
- Title: Laporan Retur
- Columns: Tanggal (return_date), Order ID (order_number), Produk (products.name), Jumlah (quantity), Alasan (reason), Status
- Filter: by status (pending/approved/rejected)

**Steps:**
- [ ] 1. Create frontend/src/pages/leader/reports/ directory
- [ ] 2. Create LiveReport.jsx with LeaderLayout + DataTable
- [ ] 3. Create MarketplaceReport.jsx with similar pattern
- [ ] 4. Create ReturnReport.jsx with similar pattern
- [ ] 5. Add routes to AppRoutes.jsx: /leader/laporan-live, /leader/laporan-marketplace, /leader/laporan-retur
- [ ] 6. Test: navigate to each page, verify no console errors, verify no Add buttons
- [ ] 7. Commit: git add frontend/src/pages/leader/reports/ frontend/src/routes/AppRoutes.jsx && git commit -m "feat(leader): add read-only report pages for live, marketplace, returns

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 7: Bonus Report + Rules Page

### Task 9: Build Bonus Report + Bonus Rules Master Data Page

**Files:**
- Modify: frontend/src/pages/leader/BonusReport.jsx
- Create: frontend/src/pages/leader/master-data/BonusRulesPage.jsx
- Modify: frontend/src/routes/AppRoutes.jsx

**BonusReport.jsx:**
- Title: Perhitungan Bonus Host
- Summary card at top: Total Bonus Host (large Rp value), Total Hosts, Total Units Sold, Total Returned
- Full DataTable with breakdown: Host | Product | Category | Sold | Returned | Net | Rate | Bonus
- Grand total row at bottom (summarize all bonuses)
- Read-only, no add/edit buttons
- Fetch from GET /api/leader/bonus/calculation

**BonusRulesPage.jsx:**
- Title: Bonus Host - Aturan Bonus
- DataTable with Add button (FormModal for create)
- Columns: Kategori (categories.name), Bonus Rate (Rp formatted), Status (active/inactive toggle), Actions (Edit/Delete)
- Edit: inline modal with current values
- Delete: confirmation dialog
- Leader can fully CRUD these rules
- Fetch from GET/POST/PUT/DELETE /api/leader/bonus/rules

**Steps:**
- [ ] 1. Read frontend/src/pages/BonusPage.jsx for patterns
- [ ] 2. Replace/create BonusReport.jsx with the new layout above
- [ ] 3. Create BonusRulesPage.jsx using DataTable + FormModal
- [ ] 4. Add routes: /leader/perhitungan-bonus, /leader/master-data/bonus-host
- [ ] 5. Test both pages
- [ ] 6. Commit: git add frontend/src/pages/leader/BonusReport.jsx frontend/src/pages/leader/master-data/ && git commit -m "feat(leader): add bonus calculation report and bonus rules master data

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 8: Master Data + Stock

### Task 10: Build Master Data Pages + Enforce View-Only Stock

**Files:**
- Create: frontend/src/pages/leader/master-data/KategoriPage.jsx
- Create: frontend/src/pages/leader/master-data/KondisiPage.jsx
- Create: frontend/src/pages/leader/master-data/MarketplacePage.jsx
- Create: frontend/src/pages/leader/master-data/PelangganPage.jsx
- Modify: frontend/src/pages/ProductsPage.jsx
- Modify: frontend/src/routes/AppRoutes.jsx

**KategoriPage.jsx:**
- Full CRUD using DataTable + FormModal
- Table: ID, Nama Kategori, Jumlah Produk, created_at
- Add/Edit: name input
- Delete: confirmation

**KondisiPage.jsx:**
- Full CRUD
- Table: ID, Nama Kondisi, Deskripsi, created_at
- Add/Edit: name + description inputs

**MarketplacePage.jsx:**
- Full CRUD
- Table: ID, Nama Platform, Jumlah Order, created_at
- Add/Edit: name input

**PelangganPage.jsx:**
- Read-only (Leader cannot manage customers)
- Table: Nama, Email, Telepon, Alamat, Total Order
- Uses DataTable without onAdd

**ProductsPage — Enforce view-only for Leader:**
- Read the current ProductsPage.jsx
- The canDelete prop already controls delete button
- For Leader role: also remove the Add Product button and Edit button
- Use: const { user } = useAuth(); const isLeader = user?.role === 'LEADER';
- Conditionally hide: <Button variant="contained" onClick={handleOpenAdd}> (Add button)
- On table actions: hide edit/delete buttons when isLeader

**Routes:**
- /leader/master-data/kategori → KategoriPage
- /leader/master-data/kondisi → KondisiPage
- /leader/master-data/marketplace → MarketplacePage
- /leader/master-data/pelanggan → PelangganPage

**Steps:**
- [ ] 1. Create master-data directory and all 4 pages
- [ ] 2. Modify ProductsPage.jsx: add role check, hide mutation buttons for LEADER
- [ ] 3. Add all routes to AppRoutes.jsx
- [ ] 4. Test ProductsPage as Leader — verify no Add/Edit/Delete buttons
- [ ] 5. Commit: git add frontend/src/pages/leader/master-data/ frontend/src/pages/ProductsPage.jsx frontend/src/routes/AppRoutes.jsx && git commit -m "feat(leader): add master data pages and enforce view-only on Products for Leader

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## PHASE 9: Wire Real Data + Polish + Final Testing

### Task 11: Wire Mock Data to Real API Calls

**Steps:**
- [ ] 1. In LeaderDashboard.jsx: replace mock data with API calls to leaderDashboardAPI.getDashboard()
- [ ] 2. Add loading state with skeleton loader matching new card layout
- [ ] 3. Add error state with retry button
- [ ] 4. Wire period switcher: when period changes, call API with new period param
- [ ] 5. Wire notification bell in LeaderLayout header: fetch /api/leader/notifications count
- [ ] 6. Wire StatCard sparklines: use actual data array from API response
- [ ] 7. Commit: git add frontend/src/pages/leader/LeaderDashboard.jsx frontend/src/components/layout/LeaderLayout.jsx && git commit -m "feat(leader): wire leader dashboard to real API endpoints

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

### Task 12: Role Enforcement Audit

**Backend audit:**
- [ ] 1. Check all backend routes in server.js — every POST/PUT/DELETE endpoint must have role('LEADER') middleware
- [ ] 2. Audit: products routes, users routes, bonus_rules routes
- [ ] 3. Add role enforcement to any missing endpoints
- [ ] 4. Test: curl -X POST with non-LEADER token to /api/products — should return 403
- [ ] 5. Commit any fixes

**Frontend audit:**
- [ ] 1. Navigate to ProductsPage as Leader — no Add/Edit/Delete buttons
- [ ] 2. Navigate to StockMovementsPage as Leader — no mutation buttons
- [ ] 3. Navigate to Report pages — no mutation buttons
- [ ] 4. Navigate to BonusRulesPage as Leader — ADD/EDIT/DELETE buttons present
- [ ] 5. Commit any fixes

---

### Task 13: Responsive Testing + Bug Fixes

**Testing:**
- [ ] 1. Open browser DevTools at 375px (mobile) — sidebar should be hamburger menu
- [ ] 2. Cards should stack vertically (1 column)
- [ ] 3. Charts should resize responsively
- [ ] 4. Tables should scroll horizontally if needed
- [ ] 5. Test period switcher tabs are clickable and switch chart data
- [ ] 6. Test notification bell opens notification panel
- [ ] 7. Test search bar in header
- [ ] 8. Check all interactive elements have hover states
- [ ] 9. Fix any console errors or broken elements
- [ ] 10. Final commit: git add . && git commit -m "fix(leader): responsive layout and interactive elements

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"

---

## Summary

| Phase | Tasks | Focus |
|-------|-------|-------|
| 1 | 1 | DB schema |
| 2 | 2-3 | Shared UI components |
| 3 | 4 | LeaderLayout |
| 4 | 5 | Dashboard page |
| 5 | 6-7 | Backend API + bonus engine |
| 6 | 8 | Report pages |
| 7 | 9 | Bonus pages |
| 8 | 10 | Master data pages |
| 9 | 11-13 | Wire real data + testing |

---
