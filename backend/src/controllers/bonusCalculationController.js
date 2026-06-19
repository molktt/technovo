// controllers/bonusCalculationController.js
const pool = require('../config/db');

/* ─── Bonus Calculation ─────────────────────────────────────────────────── */

/**
 * GET /leader/bonus/calculation
 * Returns full breakdown: host, product, category, units sold/completed,
 * units returned, units counted (net), bonus rate, total bonus
 *
 * Formula: bonus = max(0, units_sold_completed - units_returned) * bonus_rate
 * Only COMPLETED orders count. Returns fully excluded.
 */
const getBonusCalculation = async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Math.max(parseInt(page, 10), 1) - 1) * parseInt(limit, 10);
    const lim = Math.min(parseInt(limit, 10), 100);

    // Main calculation query
    const [rows] = await conn.query(
      `SELECT
         u.id as host_id,
         u.name as host_name,
         p.id as product_id,
         p.name as product_name,
         p.sku as product_sku,
         c.id as category_id,
         c.name as category_name,
         COALESCE(SUM(CASE WHEN ls.status = 'completed' THEN lsi.quantity ELSE 0 END), 0) as units_sold_completed,
         COALESCE(SUM(r.quantity), 0) as units_returned,
         GREATEST(
           0,
           COALESCE(SUM(CASE WHEN ls.status = 'completed' THEN lsi.quantity ELSE 0 END), 0) -
           COALESCE(SUM(r.quantity), 0)
         ) as units_counted,
         COALESCE(br.bonus_amount, 0) as bonus_rate,
         br.description as bonus_description,
         GREATEST(
           0,
           COALESCE(SUM(CASE WHEN ls.status = 'completed' THEN lsi.quantity ELSE 0 END), 0) -
           COALESCE(SUM(r.quantity), 0)
         ) * COALESCE(br.bonus_amount, 0) as total_bonus
       FROM users u
       LEFT JOIN live_sales ls ON u.id = ls.host_id
       LEFT JOIN live_sale_items lsi ON ls.id = lsi.live_sale_id
       LEFT JOIN products p ON lsi.product_id = p.id
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN bonus_rules br ON c.id = br.category_id AND br.is_active = 1
       LEFT JOIN returns r ON r.product_id = p.id AND r.host_id = u.id
       WHERE u.role = 'HOST'
       GROUP BY u.id, u.name, p.id, p.name, p.sku, c.id, c.name, br.bonus_amount, br.description
       HAVING units_sold_completed > 0
       ORDER BY total_bonus DESC
       LIMIT ? OFFSET ?`,
      [lim, offset]
    );

    // Count query
    const [[{ total }]] = await conn.query(
      `SELECT COUNT(DISTINCT CONCAT(u.id, '-', p.id)) as total
       FROM users u
       LEFT JOIN live_sales ls ON u.id = ls.host_id
       LEFT JOIN live_sale_items lsi ON ls.id = lsi.live_sale_id
       LEFT JOIN products p ON lsi.product_id = p.id
       WHERE u.role = 'HOST' AND lsi.id IS NOT NULL`
    );

    // Summary totals
    const summary = rows.reduce((acc, r) => {
      acc.totalBonus += Number(r.total_bonus) || 0;
      acc.totalHosts = rows.reduce((s, x) => {
        if (!acc._hostSet) acc._hostSet = new Set();
        acc._hostSet.add(x.host_id);
        return acc._hostSet.size;
      }, 0);
      acc.totalProductsSold += Number(r.units_sold_completed) || 0;
      acc.totalReturned += Number(r.units_returned) || 0;
      return acc;
    }, { totalBonus: 0, totalHosts: 0, totalProductsSold: 0, totalReturned: 0 });

    const summaryClean = {
      totalBonus: summary.totalBonus,
      totalHosts: summary.totalHosts || new Set(rows.map(r => r.host_id)).size,
      totalProductsSold: summary.totalProductsSold,
      totalReturned: summary.totalReturned,
    };

    const formattedRows = rows.map(r => ({
      host_id: r.host_id,
      host_name: r.host_name,
      product_id: r.product_id,
      product_name: r.product_name,
      product_sku: r.product_sku,
      category_id: r.category_id,
      category_name: r.category_name,
      units_sold_completed: Number(r.units_sold_completed) || 0,
      units_returned: Number(r.units_returned) || 0,
      units_counted: Number(r.units_counted) || 0,
      bonus_rate: Number(r.bonus_rate) || 0,
      bonus_description: r.bonus_description || (r.bonus_rate > 0 ? 'Rate not configured' : null),
      total_bonus: Number(r.total_bonus) || 0,
    }));

    conn.release();

    return res.status(200).json({
      success: true,
      data: {
        summary: summaryClean,
        items: formattedRows,
        page: parseInt(page, 10),
        limit: lim,
        total: Number(total) || 0,
      },
    });
  } catch (error) {
    console.error('Bonus calculation error:', error);
    conn.release();
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

/* ─── Bonus Rules CRUD ─────────────────────────────────────────────────── */

/**
 * GET /leader/bonus/rules — list all bonus rules
 */
const getBonusRules = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT br.id, br.category_id, c.name as category_name,
              br.bonus_amount, br.description, br.is_active,
              br.created_at, br.updated_at
       FROM bonus_rules br
       JOIN categories c ON br.category_id = c.id
       ORDER BY c.name`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('Get bonus rules error:', error);
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

/**
 * POST /leader/bonus/rules — create bonus rule
 */
const createBonusRule = async (req, res) => {
  try {
    const { category_id, bonus_amount, description } = req.body;
    if (!category_id || !bonus_amount) {
      return res.status(400).json({ success: false, message: 'category_id and bonus_amount are required' });
    }
    const [result] = await pool.query(
      `INSERT INTO bonus_rules (category_id, bonus_amount, description) VALUES (?, ?, ?)`,
      [category_id, bonus_amount, description || null]
    );
    return res.status(201).json({ success: true, data: { id: result.insertId, category_id, bonus_amount, description } });
  } catch (error) {
    console.error('Create bonus rule error:', error);
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

/**
 * PUT /leader/bonus/rules/:id — update bonus rule
 */
const updateBonusRule = async (req, res) => {
  try {
    const { id } = req.params;
    const { bonus_amount, description, is_active } = req.body;
    const updates = [];
    const values = [];
    if (bonus_amount !== undefined) { updates.push('bonus_amount = ?'); values.push(bonus_amount); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(is_active ? 1 : 0); }
    if (!updates.length) return res.status(400).json({ success: false, message: 'No fields to update' });
    values.push(id);
    await pool.query(`UPDATE bonus_rules SET ${updates.join(', ')} WHERE id = ?`, values);
    return res.status(200).json({ success: true, message: 'Bonus rule updated' });
  } catch (error) {
    console.error('Update bonus rule error:', error);
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

/**
 * DELETE /leader/bonus/rules/:id — delete bonus rule
 */
const deleteBonusRule = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM bonus_rules WHERE id = ?', [id]);
    return res.status(200).json({ success: true, message: 'Bonus rule deleted' });
  } catch (error) {
    console.error('Delete bonus rule error:', error);
    return res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

module.exports = {
  getBonusCalculation,
  getBonusRules,
  createBonusRule,
  updateBonusRule,
  deleteBonusRule,
};
