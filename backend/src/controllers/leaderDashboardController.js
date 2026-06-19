// controllers/leaderDashboardController.js
const pool = require('../config/db');

/* ─── Helpers ──────────────────────────────────────────────────────────────── */

const calculateChange = (current, previous) => {
  if (!previous || previous === 0) return current > 0 ? 100 : 0;
  return +(((current - previous) / previous) * 100).toFixed(1);
};

/* ─── Main Controller ─────────────────────────────────────────────────────── */

const getLeaderDashboard = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { period = 'monthly' } = req.query;

    // Period date ranges
    let currStart, prevStart;
    const now = new Date();
    if (period === 'daily') {
      currStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      prevStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13);
    } else if (period === 'weekly') {
      currStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      prevStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    } else {
      currStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);
      prevStart = new Date(now.getFullYear() - 2, now.getMonth(), 1);
    }

    // ── Stats: current period ───────────────────────────────────────────────
    const [[liveSalesCurr], [liveSalesPrev], [transCurr], [transPrev],
            [soldCurr], [soldPrev], [bonusCurr], [bonusPrev],
            [mpCurr], [mpPrev]] = await Promise.all([
      conn.query(`SELECT COALESCE(SUM(total_amount), 0) as total FROM live_sales WHERE status='completed' AND sale_date >= ?`, [currStart]),
      conn.query(`SELECT COALESCE(SUM(total_amount), 0) as total FROM live_sales WHERE status='completed' AND sale_date >= ? AND sale_date < ?`, [prevStart, currStart]),
      conn.query(`SELECT COUNT(*) as total FROM marketplace_orders WHERE order_date >= ?`, [currStart]),
      conn.query(`SELECT COUNT(*) as total FROM marketplace_orders WHERE order_date >= ? AND order_date < ?`, [prevStart, currStart]),
      conn.query(`SELECT COALESCE(SUM(lsi.quantity), 0) as total FROM live_sale_items lsi JOIN live_sales ls ON lsi.live_sale_id=ls.id WHERE ls.status='completed' AND ls.sale_date >= ?`, [currStart]),
      conn.query(`SELECT COALESCE(SUM(lsi.quantity), 0) as total FROM live_sale_items lsi JOIN live_sales ls ON lsi.live_sale_id=ls.id WHERE ls.status='completed' AND ls.sale_date >= ? AND ls.sale_date < ?`, [prevStart, currStart]),
      conn.query(`SELECT COALESCE(SUM(lsi.quantity * br.bonus_amount), 0) as total FROM live_sale_items lsi JOIN live_sales ls ON lsi.live_sale_id=ls.id JOIN products p ON lsi.product_id=p.id JOIN bonus_rules br ON p.category_id=br.category_id AND br.is_active=1 WHERE ls.status='completed' AND ls.sale_date >= ?`, [currStart]),
      conn.query(`SELECT COALESCE(SUM(lsi.quantity * br.bonus_amount), 0) as total FROM live_sale_items lsi JOIN live_sales ls ON lsi.live_sale_id=ls.id JOIN products p ON lsi.product_id=p.id JOIN bonus_rules br ON p.category_id=br.category_id AND br.is_active=1 WHERE ls.status='completed' AND ls.sale_date >= ? AND ls.sale_date < ?`, [prevStart, currStart]),
      conn.query(`SELECT COALESCE(SUM(total_amount), 0) as total FROM marketplace_orders WHERE status='delivered' AND order_date >= ?`, [currStart]),
      conn.query(`SELECT COALESCE(SUM(total_amount), 0) as total FROM marketplace_orders WHERE status='delivered' AND order_date >= ? AND order_date < ?`, [prevStart, currStart]),
    ]);

    const lc = (v) => Number(v?.[0]?.total || 0);

    const stats = {
      totalLiveSales: lc(liveSalesCurr),
      totalLiveSalesChange: calculateChange(lc(liveSalesCurr), lc(liveSalesPrev)),
      totalTransactions: Number(transCurr[0]?.total || 0),
      totalTransactionsChange: calculateChange(Number(transCurr[0]?.total || 0), Number(transPrev[0]?.total || 0)),
      totalProductsSold: lc(soldCurr),
      totalProductsSoldChange: calculateChange(lc(soldCurr), lc(soldPrev)),
      estimatedBonusHost: lc(bonusCurr),
      estimatedBonusHostChange: calculateChange(lc(bonusCurr), lc(bonusPrev)),
      totalMarketplaceSales: lc(mpCurr),
      totalMarketplaceSalesChange: calculateChange(lc(mpCurr), lc(mpPrev)),
    };

    // ── Sales Chart ────────────────────────────────────────────────────────
    let salesChart = [];
    try {
      if (period === 'daily') {
        // Hourly for last 7 days (aggregated)
        const [hourRows] = await conn.query(
          `SELECT HOUR(sale_date) as hr,
             COALESCE(SUM(live_amt), 0) as live,
             COALESCE(SUM(mp_amt), 0) as marketplace
           FROM (
             SELECT sale_date, total_amount as live_amt, 0 as mp_amt FROM live_sales WHERE status='completed' AND sale_date>=?
             UNION ALL
             SELECT order_date as sale_date, 0, total_amount FROM marketplace_orders WHERE status='delivered' AND order_date>=?
           ) combined
           GROUP BY HOUR(sale_date)
           ORDER BY hr`,
          [currStart, currStart]
        );
        salesChart = Array.from({ length: 24 }, (_, i) => {
          const found = hourRows.find(r => Number(r.hr) === i);
          return { date: String(i).padStart(2, '0') + ':00', live: Number(found?.live) || 0, marketplace: Number(found?.marketplace) || 0 };
        });
      } else if (period === 'weekly') {
        // Daily for last 6 weeks
        const [dayRows] = await conn.query(
          `SELECT DATE(ls.sale_date) as dy, COALESCE(SUM(ls.total_amount), 0) as live,
             COALESCE((SELECT SUM(total_amount) FROM marketplace_orders WHERE status='delivered' AND DATE(order_date)=DATE(ls.sale_date)), 0) as marketplace
           FROM live_sales ls
           WHERE ls.status='completed' AND ls.sale_date>=?
           GROUP BY DATE(ls.sale_date)
           ORDER BY dy`,
          [currStart]
        );
        const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        salesChart = dayRows.map(r => ({
          date: dayNames[new Date(r.dy).getDay()],
          live: Number(r.live) || 0,
          marketplace: Number(r.marketplace) || 0,
        }));
      } else {
        // Monthly for last 12 months
        const [monthRows] = await conn.query(
          `SELECT MONTH(ls.sale_date) as mo,
             COALESCE(SUM(ls.total_amount), 0) as live,
             COALESCE((SELECT SUM(total_amount) FROM marketplace_orders WHERE status='delivered' AND MONTH(order_date)=MONTH(ls.sale_date) AND YEAR(order_date)=YEAR(ls.sale_date)), 0) as marketplace
           FROM live_sales ls
           WHERE ls.status='completed' AND ls.sale_date>=?
           GROUP BY MONTH(ls.sale_date), YEAR(ls.sale_date)
           ORDER BY YEAR(ls.sale_date), MONTH(ls.sale_date)`,
          [currStart]
        );
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        salesChart = monthRows.map(r => ({
          date: monthNames[Number(r.mo) - 1] || String(r.mo),
          live: Number(r.live) || 0,
          marketplace: Number(r.marketplace) || 0,
        }));
      }
    } catch (chartErr) {
      console.error('Sales chart query error:', chartErr.message);
      salesChart = [];
    }

    // ── Top Performers ─────────────────────────────────────────────────────
    let topPerformersData = [];
    try {
      const [topPerformers] = await conn.query(
        `SELECT ls.id, lsch.title, u.name as host_name, ls.total_amount as revenue
         FROM live_sales ls
         JOIN live_schedules lsch ON ls.schedule_id=lsch.id
         JOIN users u ON ls.host_id=u.id
         WHERE ls.status='completed'
         ORDER BY ls.total_amount DESC LIMIT 5`
      );
      topPerformersData = topPerformers.map((r, idx) => ({
        rank: idx + 1,
        title: r.title || `Live Session #${r.id}`,
        subtitle: `Host: ${r.host_name}`,
        value: `Rp ${(r.revenue || 0).toLocaleString('id-ID')}`,
      }));
    } catch (e) {
      console.error('Top performers error:', e.message);
    }

    // ── Category Breakdown ─────────────────────────────────────────────────
    let categoryBreakdown = [];
    try {
      const [categories] = await conn.query(
        `SELECT c.name, COALESCE(SUM(lsi.quantity), 0) as total
         FROM categories c
         LEFT JOIN products p ON c.id=p.category_id
         LEFT JOIN live_sale_items lsi ON p.id=lsi.product_id
         LEFT JOIN live_sales ls ON lsi.live_sale_id=ls.id AND ls.status='completed'
         GROUP BY c.id, c.name
         HAVING total > 0 ORDER BY total DESC`
      );
      const COLORS = ['#6C4CF1', '#8A6CFF', '#22C55E', '#F59E0B', '#EF4444', '#3B82F6'];
      categoryBreakdown = categories.map((c, i) => ({
        name: c.name,
        value: Number(c.total) || 0,
        color: COLORS[i % COLORS.length],
      }));
    } catch (e) {
      console.error('Category breakdown error:', e.message);
    }

    // ── Hourly Sales ───────────────────────────────────────────────────────
    let hourlyData = [];
    try {
      const [hourlySales] = await conn.query(
        `SELECT CASE WHEN HOUR(sale_date) BETWEEN 0 AND 5 THEN '00-06'
                   WHEN HOUR(sale_date) BETWEEN 6 AND 11 THEN '06-12'
                   WHEN HOUR(sale_date) BETWEEN 12 AND 17 THEN '12-18'
                   ELSE '18-24' END as hour,
                COALESCE(SUM(lsi.quantity * p.price), 0) as sales
         FROM live_sale_items lsi
         JOIN live_sales ls ON lsi.live_sale_id=ls.id
         JOIN products p ON lsi.product_id=p.id
         WHERE ls.status='completed'
         GROUP BY hour
         ORDER BY FIELD(hour, '00-06', '06-12', '12-18', '18-24')`
      );
      const hourBuckets = ['00-06', '06-12', '12-18', '18-24'];
      hourlyData = hourBuckets.map(h => {
        const found = hourlySales.find(r => r.hour === h);
        return { hour: h, sales: Number(found?.sales) || 0 };
      });
    } catch (e) {
      console.error('Hourly sales error:', e.message);
    }

    // ── Marketplace Sales ────────────────────────────────────────────────
    let marketplaceSales = [];
    try {
      const [mpSales] = await conn.query(
        `SELECT pl.name as label, COALESCE(SUM(mo.total_amount), 0) as value
         FROM platforms pl
         LEFT JOIN marketplace_orders mo ON pl.id=mo.platform_id AND mo.status='delivered'
         GROUP BY pl.id, pl.name
         ORDER BY value DESC`
      );
      const mpTotal = mpSales.reduce((s, m) => s + Number(m.value), 0);
      const MP_COLORS = ['#EE4D2D', '#03AC0E', '#0F147A', '#000000', '#6C4CF1', '#F59E0B'];
      marketplaceSales = mpSales.map((m, i) => ({
        label: m.label,
        value: Number(m.value) || 0,
        total: mpTotal,
        color: MP_COLORS[i % MP_COLORS.length],
      }));
    } catch (e) {
      console.error('Marketplace sales error:', e.message);
    }

    // ── Notifications ────────────────────────────────────────────────────
    let notifications = [];
    try {
      const [notifs] = await conn.query(
        `SELECT id, type, title, message, created_at
         FROM notifications
         ORDER BY created_at DESC LIMIT 10`
      );
      notifications = notifs;
    } catch (e) {
      // notifications table may not exist in fresh DB — use empty array
      console.error('Notifications error:', e.message);
      notifications = [];
    }

    conn.release();

    return res.status(200).json({
      success: true,
      data: {
        stats,
        salesChart,
        topPerformers: topPerformersData,
        categoryBreakdown,
        hourlySales: hourlyData,
        marketplaceSales,
        notifications,
      },
    });
  } catch (error) {
    console.error('Leader dashboard error:', error);
    conn.release();
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

module.exports = { getLeaderDashboard };
