const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// ================= ORDERS =================

// GET /api/orders
router.get('/orders', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const { type, order_status, payment_status } = req.query;

    let query = `
      SELECT ord.*,
             seller.full_name AS seller_name, seller.email AS seller_email, seller.phone AS seller_phone,
             buyer_user.user_id AS buyer_user_id, buyer_user.full_name AS buyer_name, buyer_user.email AS buyer_email, buyer_user.phone AS buyer_phone,
             r.receipt_id, r.receipt_number, r.receipt_date,
             (SELECT COUNT(*) FROM reviews rev WHERE rev.order_id = ord.order_id AND rev.from_user_id = ?) AS user_reviewed,
             (SELECT m.material_name FROM order_items oi JOIN materials m ON oi.material_id = m.material_id WHERE oi.order_id = ord.order_id LIMIT 1) AS primary_material_name,
             (SELECT oi.quantity FROM order_items oi WHERE oi.order_id = ord.order_id LIMIT 1) AS primary_quantity,
             (SELECT m.unit FROM order_items oi JOIN materials m ON oi.material_id = m.material_id WHERE oi.order_id = ord.order_id LIMIT 1) AS primary_unit
      FROM orders ord
      JOIN users seller ON ord.seller_id = seller.user_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN receipts r ON ord.order_id = r.order_id
      WHERE 1=1
    `;
    const params = [currentUserId];

    if (type === 'purchases') {
      query += ' AND buyer_user.user_id = ?';
      params.push(currentUserId);
    } else if (type === 'sales') {
      query += ' AND ord.seller_id = ?';
      params.push(currentUserId);
    } else if (!req.query.all) {
      query += ' AND (buyer_user.user_id = ? OR ord.seller_id = ?)';
      params.push(currentUserId, currentUserId);
    }

    if (order_status) {
      query += ' AND ord.order_status = ?';
      params.push(order_status.toUpperCase());
    }
    if (payment_status) {
      query += ' AND ord.payment_status = ?';
      params.push(payment_status.toUpperCase());
    }

    query += ' ORDER BY ord.order_id DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('List orders error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/orders/:id
router.get('/orders/:id', requireAuth, async (req, res) => {
  try {
    const orderId = req.params.id;
    const currentUserId = req.user.user_id;

    const [orders] = await pool.query(`
      SELECT ord.*,
             seller.full_name AS seller_name, seller.email AS seller_email, seller.phone AS seller_phone,
             buyer_user.user_id AS buyer_user_id, buyer_user.full_name AS buyer_name, buyer_user.email AS buyer_email, buyer_user.phone AS buyer_phone,
             r.receipt_id, r.receipt_number, r.receipt_date, r.file_url
      FROM orders ord
      JOIN users seller ON ord.seller_id = seller.user_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN receipts r ON ord.order_id = r.order_id
      WHERE ord.order_id = ?
    `, [orderId]);

    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const order = orders[0];
    if (Number(order.seller_id) !== Number(currentUserId) && Number(order.buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this order.' });
    }

    // Get order items
    const [items] = await pool.query(`
      SELECT oi.*, m.material_name, m.unit, m.description, c.category_name, l.city, l.state
      FROM order_items oi
      JOIN materials m ON oi.material_id = m.material_id
      JOIN categories c ON m.category_id = c.category_id
      JOIN locations l ON m.location_id = l.location_id
      WHERE oi.order_id = ?
    `, [orderId]);

    order.items = items;

    // Check reviews for this order
    const [reviews] = await pool.query(`
      SELECT r.*, u.full_name AS reviewer_name
      FROM reviews r
      JOIN users u ON r.from_user_id = u.user_id
      WHERE r.order_id = ?
    `, [orderId]);

    order.reviews = reviews;

    res.json({ success: true, data: order });
  } catch (err) {
    console.error('Get order error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/orders (Create order from accepted offer)
router.post('/orders', requireAuth, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const userId = req.user.user_id;
    const { offer_id, payment_mode } = req.body;

    if (!offer_id) {
      await connection.rollback();
      return res.status(400).json({ success: false, message: 'offer_id is required to create an order.' });
    }

    // Check if an order already exists for this offer (since offer_id is UNIQUE in orders table)
    const [existingOrder] = await connection.query('SELECT order_id FROM orders WHERE offer_id = ?', [offer_id]);
    if (existingOrder.length > 0) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: 'An order has already been created for this offer.',
        order_id: existingOrder[0].order_id
      });
    }

    // Fetch offer details
    const [offers] = await connection.query(`
      SELECT o.*, m.seller_id, m.price AS listing_price, m.quantity AS available_qty, m.material_name, m.unit,
             cust.user_id AS buyer_user_id
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      JOIN customers cust ON o.buyer_id = cust.customer_id
      WHERE o.offer_id = ?
    `, [offer_id]);

    if (offers.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Offer not found.' });
    }

    const offer = offers[0];

    if (Number(offer.buyer_user_id) !== Number(userId) && Number(offer.seller_id) !== Number(userId)) {
      await connection.rollback();
      return res.status(403).json({ success: false, message: 'You are not authorized to create an order for this offer.' });
    }

    // Must be in ACCEPTED state
    if (offer.status !== 'ACCEPTED') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot create order for an offer in "${offer.status}" status. Offer must be ACCEPTED first.`
      });
    }

    // Lock material row to prevent concurrent overselling
    const [lockedMat] = await connection.query('SELECT quantity, status FROM materials WHERE material_id = ? FOR UPDATE', [offer.material_id]);
    const currentAvailableQty = lockedMat.length > 0 ? parseFloat(lockedMat[0].quantity) : 0;

    // Determine final price per unit: counter_price if countered, else offered_price
    const finalUnitPrice = offer.counter_price ? parseFloat(offer.counter_price) : parseFloat(offer.offered_price);
    const orderQty = parseFloat(offer.requested_quantity);

    if (orderQty > currentAvailableQty) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Insufficient stock remaining (${currentAvailableQty}) for requested quantity (${orderQty}).`
      });
    }

    const totalAmount = parseFloat((finalUnitPrice * orderQty).toFixed(2));
    const payMode = payment_mode || offer.payment_mode || 'UPI';

    // 1. Insert into orders
    const [orderResult] = await connection.query(`
      INSERT INTO orders (offer_id, buyer_id, seller_id, total_amount, payment_mode, payment_status, order_status)
      VALUES (?, ?, ?, ?, ?, 'PAID', 'CONFIRMED')
    `, [offer.offer_id, offer.buyer_id, offer.seller_id, totalAmount, payMode]);

    const orderId = orderResult.insertId;

    // 2. Insert into order_items
    await connection.query(`
      INSERT INTO order_items (order_id, material_id, quantity, unit_price, subtotal)
      VALUES (?, ?, ?, ?, ?)
    `, [orderId, offer.material_id, orderQty, finalUnitPrice, totalAmount]);

    // 3. Update material remaining quantity
    const newQty = Math.max(0, currentAvailableQty - orderQty);
    const newMaterialStatus = newQty === 0 ? 'SOLD' : 'AVAILABLE';
    await connection.query(`
      UPDATE materials SET quantity = ?, status = ? WHERE material_id = ?
    `, [newQty, newMaterialStatus, offer.material_id]);

    // 4. Generate Receipt
    const receiptNum = `REC-2026-${String(orderId).padStart(4, '0')}`;
    const today = new Date().toISOString().slice(0, 10);
    await connection.query(`
      INSERT INTO receipts (order_id, receipt_number, receipt_date, file_url)
      VALUES (?, ?, ?, ?)
    `, [orderId, receiptNum, today, `/api/receipts/view/${orderId}`]);

    // 5. Add trust score reward for seller and buyer
    await connection.query(`
      INSERT INTO trust_score_logs (user_id, change_type, change_value, reason)
      VALUES (?, 'POSITIVE', 5.00, ?)
    `, [offer.seller_id, `Completed sale for order #${orderId} (${offer.material_name})`]);

    await connection.query(`
      INSERT INTO trust_score_logs (user_id, change_type, change_value, reason)
      VALUES (?, 'POSITIVE', 3.00, ?)
    `, [offer.buyer_user_id, `Completed purchase for order #${orderId}`]);

    // 6. Send confirmation message
    await connection.query(`
      INSERT INTO messages (sender_id, receiver_id, message_text, is_read)
      VALUES (?, ?, ?, 0)
    `, [
      userId,
      offer.seller_id === userId ? offer.buyer_user_id : offer.seller_id,
      `Order #${orderId} has been confirmed for ${orderQty} ${offer.unit} of "${offer.material_name}". Total: ₹${totalAmount}. Receipt: ${receiptNum}.`
    ]);

    await connection.commit();

    res.status(201).json({
      success: true,
      message: 'Order created and confirmed successfully!',
      order_id: orderId,
      receipt_number: receiptNum,
      total_amount: totalAmount
    });
  } catch (err) {
    await connection.rollback();
    console.error('Create order error:', err);
    res.status(500).json({ success: false, message: err.message });
  } finally {
    connection.release();
  }
});

// PATCH /api/orders/:id/status
router.patch('/orders/:id/status', requireAuth, async (req, res) => {
  try {
    const orderId = req.params.id;
    const currentUserId = req.user.user_id;
    const { order_status, payment_status } = req.body;

    const [orders] = await pool.query(`
      SELECT ord.*, cust.user_id AS buyer_user_id
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.order_id = ?
    `, [orderId]);
    if (orders.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });

    const order = orders[0];
    if (Number(order.seller_id) !== Number(currentUserId) && Number(order.buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to update this order.' });
    }

    const cleanOrderStatus = order_status ? order_status.toUpperCase() : null;
    const cleanPayStatus = payment_status ? payment_status.toUpperCase() : null;

    if (cleanOrderStatus && !['PLACED', 'CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED'].includes(cleanOrderStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid order_status.' });
    }
    if (cleanPayStatus && !['PENDING', 'PAID', 'FAILED', 'REFUNDED'].includes(cleanPayStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payment_status.' });
    }

    let completedAt = null;
    if (cleanOrderStatus === 'COMPLETED') {
      completedAt = new Date();
    }

    await pool.query(`
      UPDATE orders
      SET order_status = COALESCE(?, order_status),
          payment_status = COALESCE(?, payment_status),
          completed_at = COALESCE(?, completed_at)
      WHERE order_id = ?
    `, [
      cleanOrderStatus,
      cleanPayStatus,
      completedAt,
      orderId
    ]);

    res.json({ success: true, message: 'Order status updated successfully!' });
  } catch (err) {
    console.error('Update order status error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ================= ORDER ITEMS =================

// GET /api/order-items
router.get('/order-items', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const [rows] = await pool.query(`
      SELECT oi.*, m.material_name, m.unit
      FROM order_items oi
      JOIN orders ord ON oi.order_id = ord.order_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN materials m ON oi.material_id = m.material_id
      WHERE ord.seller_id = ? OR cust.user_id = ?
      ORDER BY oi.order_item_id DESC
    `, [currentUserId, currentUserId]);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/order-items/order/:orderId
router.get('/order-items/order/:orderId', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const [ordRows] = await pool.query(`
      SELECT ord.seller_id, cust.user_id AS buyer_user_id
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.order_id = ?
    `, [req.params.orderId]);
    if (ordRows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (Number(ordRows[0].seller_id) !== Number(currentUserId) && Number(ordRows[0].buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view these order items.' });
    }

    const [rows] = await pool.query(`
      SELECT oi.*, m.material_name, m.unit, m.condition_type, c.category_name
      FROM order_items oi
      JOIN materials m ON oi.material_id = m.material_id
      JOIN categories c ON m.category_id = c.category_id
      WHERE oi.order_id = ?
    `, [req.params.orderId]);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/order-items
router.post('/order-items', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const { order_id, material_id, quantity, unit_price } = req.body;
    if (!order_id || !material_id || !quantity || !unit_price) {
      return res.status(400).json({ success: false, message: 'All order item fields are required.' });
    }
    const [ordRows] = await pool.query(`
      SELECT ord.seller_id, cust.user_id AS buyer_user_id
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.order_id = ?
    `, [order_id]);
    if (ordRows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (Number(ordRows[0].seller_id) !== Number(currentUserId) && Number(ordRows[0].buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to modify this order.' });
    }

    const qty = parseFloat(quantity);
    const price = parseFloat(unit_price);
    if (isNaN(qty) || qty <= 0 || isNaN(price) || price < 0) {
      return res.status(400).json({ success: false, message: 'Valid positive quantity and non-negative unit_price are required.' });
    }
    const subtotal = qty * price;

    const [result] = await pool.query(`
      INSERT INTO order_items (order_id, material_id, quantity, unit_price, subtotal)
      VALUES (?, ?, ?, ?, ?)
    `, [order_id, material_id, qty, price, subtotal]);

    res.status(201).json({ success: true, order_item_id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ================= RECEIPTS =================

// GET /api/receipts
router.get('/receipts', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const [rows] = await pool.query(`
      SELECT r.*, ord.total_amount, ord.payment_mode, ord.payment_status, ord.order_date,
             seller.full_name AS seller_name,
             buyer_user.full_name AS buyer_name
      FROM receipts r
      JOIN orders ord ON r.order_id = ord.order_id
      JOIN users seller ON ord.seller_id = seller.user_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      WHERE ord.seller_id = ? OR buyer_user.user_id = ?
      ORDER BY r.receipt_id DESC
    `, [currentUserId, currentUserId]);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/receipts/:id
router.get('/receipts/:id', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const receiptId = req.params.id;
    const [rows] = await pool.query(`
      SELECT r.*, ord.total_amount, ord.payment_mode, ord.payment_status, ord.order_date,
             ord.seller_id, buyer_user.user_id AS buyer_user_id,
             seller.full_name AS seller_name, seller.email AS seller_email, seller.phone AS seller_phone,
             buyer_user.full_name AS buyer_name, buyer_user.email AS buyer_email, buyer_user.phone AS buyer_phone,
             up_seller.company_name AS seller_company, up_seller.gst_number AS seller_gst, up_seller.address AS seller_address,
             up_buyer.address AS buyer_address
      FROM receipts r
      JOIN orders ord ON r.order_id = ord.order_id
      JOIN users seller ON ord.seller_id = seller.user_id
      LEFT JOIN user_profiles up_seller ON seller.user_id = up_seller.user_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN user_profiles up_buyer ON buyer_user.user_id = up_buyer.user_id
      WHERE r.receipt_id = ?
    `, [receiptId]);

    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Receipt not found.' });

    const receipt = rows[0];
    if (Number(receipt.seller_id) !== Number(currentUserId) && Number(receipt.buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this receipt.' });
    }

    // Get line items
    const [items] = await pool.query(`
      SELECT oi.*, m.material_name, m.unit
      FROM order_items oi
      JOIN materials m ON oi.material_id = m.material_id
      WHERE oi.order_id = ?
    `, [receipt.order_id]);

    receipt.items = items;
    res.json({ success: true, data: receipt });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/receipts/order/:orderId
router.get('/receipts/order/:orderId', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const [rows] = await pool.query(`
      SELECT r.*, ord.seller_id, cust.user_id AS buyer_user_id
      FROM receipts r
      JOIN orders ord ON r.order_id = ord.order_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE r.order_id = ?
    `, [req.params.orderId]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Receipt not found for this order.' });
    if (Number(rows[0].seller_id) !== Number(currentUserId) && Number(rows[0].buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this receipt.' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/receipts
router.post('/receipts', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const { order_id, receipt_number, receipt_date, file_url } = req.body;
    if (!order_id || !receipt_number || !receipt_date) {
      return res.status(400).json({ success: false, message: 'order_id, receipt_number, receipt_date required' });
    }

    const [ordRows] = await pool.query(`
      SELECT ord.seller_id, cust.user_id AS buyer_user_id
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.order_id = ?
    `, [order_id]);
    if (ordRows.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });
    if (Number(ordRows[0].seller_id) !== Number(currentUserId) && Number(ordRows[0].buyer_user_id) !== Number(currentUserId)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to create a receipt for this order.' });
    }

    const [result] = await pool.query(
      'INSERT INTO receipts (order_id, receipt_number, receipt_date, file_url) VALUES (?, ?, ?, ?)',
      [order_id, receipt_number, receipt_date, file_url || null]
    );

    res.status(201).json({ success: true, receipt_id: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
