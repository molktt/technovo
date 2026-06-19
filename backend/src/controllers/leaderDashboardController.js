// controllers/leaderDashboardController.js
const pool = require('../config/db');

/* ─── Helpers ──────────────────────────────────────────────────────────────── */

const fmtRp = (v) => `Rp ${(v || 0).toLocaleString('id-ID')}`;

const calculateChange = (current, previous) => {
  if (!previous || previous === 0) return current > 0 ? 100 : 0;
  return +(((current - previous) / previous) * 100).toFixed(1);
};

const getPeriodCondition = (period) => {
  const now = new Date();
  let startDate, groupBy;
  switch (period) {
    case 'daily':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      groupBy = 'HOUR(sale_date)';
      break;
    case 'weekly':
      startDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      groupBy = 'DATE(sale_date)';
      break;
    case 'monthly':
    default:
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), 1);
      groupBy = 'MONTH(sale_date)';
      break;
  }
  return { startDate, groupBy };
};

/* ─── Main Controller ─────────────────────────────────────────────────────── */

const getLeaderDashboard = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { period = 'monthly' } = req.query;
    const { startDate, groupBy } = getPeriodCondition(period);

    // ── Stats: current period ────────────────────────────────────────────
    const [liveSalesCurr] = await conn.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total
       FROM live_sales WHERE status = 'completed'
       AND sale_date >= ?`,
      [startDate]
    );
    const [liveSalesPrev] = await conn.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total
       FROM live_sales WHERE status = 'completed'
       AND sale_date < ? AND sale_date >= DATE_SUB(?, INTERVAL 1 ${period === 'daily' ? 'DAY' : period === 'weekly' ? 'WEEK' : 'MONTH'})`,
      [startDate, startDate]
    );

    const [transCurr] = await conn.query(
      `SELECT COUNT(*) as total FROM marketplace_orders WHERE order_date >= ?`,
      [startDate]
    );
    const [transPrev] = await conn.query(
      `SELECT COUNT(*) as total FROM marketplace_orders
       WHERE order_date < ? AND order_date >= DATE_SUB(?, INTERVAL 1 ${period === 'daily' ? 'DAY' : period === 'weekly' ? 'WEEK' : 'MONTH'})`,
      [startDate, startDate]
    );

    const [soldCurr] = await conn.query(
      `SELECT COALESCE(SUM(lsi.quantity), 0) as total
       FROM live_sale_items lsi
       JOIN live_sales ls ON lsi.live_sale_id = ls.id
       WHERE ls.status = 'completed' AND ls.sale_date >= ?`,
      [startDate]
    );
    const [soldPrev] = await conn.query(
      `SELECT COALESCE(SUM(lsi.quantity), 0) as total
       FROM live_sale_items lsi
       JOIN live_sales ls ON lsi.live_sale_id = ls.id
       WHERE ls.status = 'completed'
       AND ls.sale_date < ? AND ls.sale_date >= DATE_SUB(?, INTERVAL 1 ${period === 'daily' ? 'DAY' : period === 'weekly' ? 'WEEK' : 'MONTH'})`,
      [startDate, startDate]
    );

    const [bonusCurr] = await conn.query(
      `SELECT COALESCE(SUM(lsi.quantity * br.bonus_amount), 0) as total
       FROM live_sale_items lsi
       JOIN live_sales ls ON lsi.live_sale_id = ls.id
       JOIN products p ON lsi.product_id = p.id
       JOIN bonus_rules br ON p.category_id = br.category_id AND br.is_active = 1
       WHERE ls.status = 'completed' AND ls.sale_date >= ?`,
      [startDate]
    );
    const [bonusPrev] = await conn.query(
      `SELECT COALESCE(SUM(lsi.quantity * br.bonus_amount), 0) as total
       FROM live_sale_items lsi
       JOIN live_sales ls ON lsi.live_sale_id = ls.id
       JOIN products p ON lsi.product_id = p.id
       JOIN bonus_rules br ON p.category_id = br.category_id AND br.is_active = 1
       WHERE ls.status = 'completed'
       AND ls.sale_date < ? AND ls.sale_date >= DATE_SUB(?, INTERVAL 1 ${period === 'daily' ? 'DAY' : period === 'weekly' ? 'WEEK' : 'MONTH'})`,
      [startDate, startDate]
    );

    const [mpCurr] = await conn.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total
       FROM marketplace_orders WHERE status = 'delivered' AND order_date >= ?`,
      [startDate]
    );
    const [mpPrev] = await conn.query(
      `SELECT COALESCE(SUM(total_amount), 0) as total
       FROM marketplace_orders WHERE status = 'delivered'
       AND order_date < ? AND order_date >= DATE_SUB(?, INTERVAL 1 ${period === 'daily' ? 'DAY' : period === 'weekly' ? 'WEEK' : 'MONTH'})`,
      [startDate, startDate]
    );

    const stats = {
      totalLiveSales: Number(liveSalesCurr[0]?.total || 0),
      totalLiveSalesChange: calculateChange(Number(liveSalesCurr[0]?.total || 0), Number(liveSalesPrev[0]?.total || 0)),
      totalTransactions: Number(transCurr[0]?.total || 0),
      totalTransactionsChange: calculateChange(Number(transCurr[0]?.total || 0), Number(transPrev[0]?.total || 0)),
      totalProductsSold: Number(soldCurr[0]?.total || 0),
      totalProductsSoldChange: calculateChange(Number(soldCurr[0]?.total || 0), Number(soldPrev[0]?.total || 0)),
      estimatedBonusHost: Number(bonusCurr[0]?.total || 0),
      estimatedBonusHostChange: calculateChange(Number(bonusCurr[0]?.total || 0), Number(bonusPrev[0]?.total || 0)),
      totalMarketplaceSales: Number(mpCurr[0]?.total || 0),
      totalMarketplaceSalesChange: calculateChange(Number(mpCurr[0]?.total || 0), Number(mpPrev[0]?.total || 0)),
    };

    // ── Sales Chart ──────────────────────────────────────────────────────
    let dateFormat, chartGroupBy;
    switch (period) {
      case 'daily':    dateFormat = '%H:00'; chartGroupBy = 'HOUR(sale_date)'; break;
      case 'weekly':   dateFormat = '%a';    chartGroupBy = 'DATE(sale_date)'; break;
      default:         dateFormat = '%b';    chartGroupBy = 'MONTH(sale_date)'; break;
    }

    const [salesChartRaw] = await conn.query(
      `SELECT DATE_FORMAT(m.dt, ?) as date_label,
              (SELECT COALESCE(SUM(total_amount), 0) FROM live_sales WHERE status='completed' AND ${chartGroupBy} = m.dt GROUP BY ${chartGroupBy}) as live,
              (SELECT COALESCE(SUM(total_amount), 0) FROM marketplace_orders WHERE status='delivered' AND ${chartGroupBy} = m.dt GROUP BY ${chartGroupBy}) as marketplace
       FROM (
         SELECT DISTINCT ${chartGroupBy} as dt FROM (
           SELECT DATE(sale_date) as dt FROM live_sales WHERE sale_date >= ?
           UNION
           SELECT DATE(order_date) as dt FROM marketplace_orders WHERE order_date >= ?
         ) combined
       ) m
       ORDER BY m.dt`,
      [dateFormat, startDate, startDate]
    );

    // Fallback mock data if query returns empty
    const salesChart = salesChartRaw.length > 0 ? salesChartRaw.map(r => ({
      date: r.date_label,
      live: Number(r.live) || 0,
      marketplace: Number(r.marketplace) || 0,
    })) : [];

    // ── Top Performers ────────────────────────────────────────────────────
    const [topPerformers] = await conn.query(
      `SELECT ls.id, lsch.title, u.name as host_name,
              ls.total_amount as revenue
       FROM live_sales ls
       JOIN live_schedules lsch ON ls.schedule_id = lsch.id
       JOIN users u ON ls.host_id = u.id
       WHERE ls.status = 'completed'
       ORDER BY ls.total_amount DESC
       LIMIT 5`
    );

    const topPerformersData = topPerformers.map((r, idx) => ({
      rank: idx + 1,
      title: r.title || `Live Session #${r.id}`,
      subtitle: `Host: ${r.host_name}`,
      value: `Rp ${(r.revenue || 0).toLocaleString('id-ID')}`,
    }));

    // ── Category Breakdown ────────────────────────────────────────────────
    const [categories] = await conn.query(
      `SELECT c.name,
              COALESCE(SUM(lsi.quantity), 0) as total
       FROM categories c
       LEFT JOIN products p ON c.id = p.category_id
       LEFT JOIN live_sale_items lsi ON p.id = lsi.product_id
       LEFT JOIN live_sales ls ON lsi.live_sale_id = ls.id AND ls.status = 'completed'
       GROUP BY c.id, c.name
       HAVING total > 0
       ORDER BY total DESC`
    );

    const COLORS = ['#6C4CF1', '#8A6CFF', '#22C55E', '#F59E0B', '#EF4444', '#3B82F6'];
    const totalSold = categories.reduce((s, c) => s + Number(c.total), 0);
    const categoryBreakdown = categories.map((c, i) => ({
      name: c.name,
      value: Number(c.total) || 0,
      color: COLORS[i % COLORS.length],
    }));

    // ── Hourly Sales ─────────────────────────────────────────────────────
    const [hourlySales] = await conn.query(
      `SELECT
         CASE
           WHEN HOUR(sale_date) BETWEEN 0 AND 5 THEN '00-06'
           WHEN HOUR(sale_date) BETWEEN 6 AND 11 THEN '06-12'
           WHEN HOUR(sale_date) BETWEEN 12 AND 17 THEN '12-18'
           ELSE '18-24'
         END as hour,
         COALESCE(SUM(lsi.quantity * p.price), 0) as sales
       FROM live_sale_items lsi
       JOIN live_sales ls ON lsi.live_sale_id = ls.id
       JOIN products p ON lsi.product_id = p.id
       WHERE ls.status = 'completed'
       GROUP BY hour
       ORDER BY MIN(HOUR(ls.sale_date))`
    );

    const hourlyData = ['00-06', '06-12', '12-18', '18-24'].map(h => {
      const found = hourlySales.find(r => r.hour === h);
      return { hour: h, sales: Number(found?.sales) || 0 };
    });

    // ── Marketplace Sales ─────────────────────────────────────────────────
    const [mpSales] = await conn.query(
      `SELECT p.name as platform,
              p.color as platform_color,
              COALESCE(SUM(mo.total_amount), 0) as sales
       FROM platforms p
       LEFT JOIN marketplace_orders mo ON p.id = mo.platform_id AND mo.status = 'delivered'
       GROUP BY p.id, p.name, p.color
       ORDER BY sales DESC`
    );

    const mpTotal = mpSales.reduce((s, m) => s + Number(m.sales), 0);
    const marketplaceSales = mpSales.map(m => ({
      label: m.platform,
      value: Number(m.sales) || 0,
      total: mpTotal,
      color: m.platform_color || '#6C4CF1',
    }));

    // ── Notifications ────────────────────────────────────────────────────
    const [notifications] = await conn.query(
      `SELECT id, type, title, message, created_at
       FROM notifications
       ORDER BY created_at DESC
       LIMIT 10`
    );

    conn.release();

    return res.status(200).json({
      success: true,
      data: {
        stats,
        salesChart: salesChart.length > 0 ? salesChart : null,
        topPerformers: topPerformersData.length > 0 ? topPerformersData : null,
        categoryBreakdown: categoryBreakdown.length > 0 ? categoryBreakdown : null,
        hourlySales: hourlyData.length > 0 ? hourlyData : null,
        marketplaceSales: marketplaceSales.length > 0 ? marketplaceSales : null,
        notifications: notifications.length > 0 ? notifications : [],
      },
    });
  } catch (error) {
    console.error('Leader dashboard error:', error);
    conn.release();
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

module.exports = { getLeaderDashboard };
