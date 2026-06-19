// controllers/orderController.js
const pool = require('../config/db');

// Get all orders
const getOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, customer_id } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT mo.*, c.name as customer_name, p.name as platform_name
      FROM marketplace_orders mo
      JOIN customers c ON mo.customer_id = c.id
      JOIN platforms p ON mo.platform_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ` AND mo.\`status\` = ?`;
      params.push(status);
    }

    if (customer_id) {
      query += ` AND mo.customer_id = ?`;
      params.push(customer_id);
    }

    query += ` ORDER BY mo.order_date DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const conn = await pool.getConnection();
    const [orders] = await conn.query(query, params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM marketplace_orders WHERE 1=1';
    const countParams = [];
    if (status) {
      countQuery += ` AND \`status\` = ?`;
      countParams.push(status);
    }
    if (customer_id) {
      countQuery += ` AND customer_id = ?`;
      countParams.push(customer_id);
    }

    const [countResult] = await conn.query(countQuery, countParams);
    conn.release();

    return res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: countResult[0].total
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Get order by ID with items
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const conn = await pool.getConnection();

    // Get order header
    const [orders] = await conn.query(
      `SELECT mo.*, c.name as customer_name, p.name as platform_name
       FROM marketplace_orders mo
       JOIN customers c ON mo.customer_id = c.id
       JOIN platforms p ON mo.platform_id = p.id
       WHERE mo.id = ?`,
      [id]
    );

    if (orders.length === 0) {
      conn.release();
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Get order items
    const [items] = await conn.query(
      `SELECT moi.*, pr.name as product_name, pr.sku
       FROM marketplace_order_items moi
       JOIN products pr ON moi.product_id = pr.id
       WHERE moi.marketplace_order_id = ?`,
      [id]
    );

    conn.release();

    return res.status(200).json({
      success: true,
      data: {
        ...orders[0],
        items
      }
    });
  } catch (error) {
    console.error('Get order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Create order
const createOrder = async (req, res) => {
  try {
    const { order_number, customer_id, platform_id, items, total_amount, shipping_cost, discount, payment_method } = req.body;

    if (!order_number || !customer_id || !platform_id || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    const conn = await pool.getConnection();
    await conn.beginTransaction();

    try {
      // Insert order header
      const [orderResult] = await conn.query(
        `INSERT INTO marketplace_orders 
         (order_number, customer_id, platform_id, \`status\`, total_amount, shipping_cost, discount, payment_method, order_date)
         VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, CURDATE())`,
        [order_number, customer_id, platform_id, total_amount, shipping_cost, discount, payment_method]
      );

      const orderId = orderResult.insertId;

      // Insert order items
      for (const item of items) {
        await conn.query(
          `INSERT INTO marketplace_order_items 
           (marketplace_order_id, product_id, quantity, unit_price, total_price)
           VALUES (?, ?, ?, ?, ?)`,
          [orderId, item.product_id, item.quantity, item.unit_price, item.total_price]
        );
      }

      await conn.commit();
      conn.release();

      return res.status(201).json({
        success: true,
        message: 'Order created',
        data: { id: orderId }
      });
    } catch (error) {
      await conn.rollback();
      conn.release();
      throw error;
    }
  } catch (error) {
    console.error('Create order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

// Update order status
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, shipped_date, delivered_date } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }

    const conn = await pool.getConnection();
    await conn.query(
      `UPDATE marketplace_orders 
       SET \`status\` = ?, shipped_date = ?, delivered_date = ?
       WHERE id = ?`,
      [status, shipped_date || null, delivered_date || null, id]
    );
    conn.release();

    return res.status(200).json({
      success: true,
      message: 'Order status updated'
    });
  } catch (error) {
    console.error('Update order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};

module.exports = {
  getOrders,
  getOrderById,
  createOrder,
  updateOrderStatus
};