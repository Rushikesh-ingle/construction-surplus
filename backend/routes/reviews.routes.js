const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/reviews
router.get('/reviews', async (req, res) => {
  try {
    const { to_user_id, from_user_id, order_id } = req.query;

    let query = `
      SELECT r.*,
             reviewer.full_name AS reviewer_name, reviewer.user_type AS reviewer_role,
             reviewed.full_name AS reviewed_name, reviewed.user_type AS reviewed_role,
             ord.total_amount, ord.order_date
      FROM reviews r
      JOIN users reviewer ON r.from_user_id = reviewer.user_id
      JOIN users reviewed ON r.to_user_id = reviewed.user_id
      JOIN orders ord ON r.order_id = ord.order_id
      WHERE 1=1
    `;
    const params = [];

    if (to_user_id) {
      query += ' AND r.to_user_id = ?';
      params.push(to_user_id);
    }
    if (from_user_id) {
      query += ' AND r.from_user_id = ?';
      params.push(from_user_id);
    }
    if (order_id) {
      query += ' AND r.order_id = ?';
      params.push(order_id);
    }

    query += ' ORDER BY r.review_id DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('List reviews error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/reviews/user/:userId
router.get('/reviews/user/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const [rows] = await pool.query(`
      SELECT r.*,
             reviewer.full_name AS reviewer_name, reviewer.user_type AS reviewer_role,
             ord.total_amount, ord.order_date
      FROM reviews r
      JOIN users reviewer ON r.from_user_id = reviewer.user_id
      JOIN orders ord ON r.order_id = ord.order_id
      WHERE r.to_user_id = ?
      ORDER BY r.review_id DESC
    `, [userId]);

    const [summary] = await pool.query(`
      SELECT COUNT(*) AS total_reviews, COALESCE(AVG(rating), 5.0) AS average_rating
      FROM reviews
      WHERE to_user_id = ?
    `, [userId]);

    res.json({
      success: true,
      summary: summary[0],
      count: rows.length,
      data: rows
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/reviews
router.post('/reviews', requireAuth, async (req, res) => {
  try {
    const from_user_id = req.user.user_id;
    const { to_user_id, order_id, rating, review_text } = req.body;

    if (!to_user_id || !order_id || !rating) {
      return res.status(400).json({
        success: false,
        message: 'to_user_id, order_id, and rating (1-5) are required.'
      });
    }

    const numRating = parseInt(rating, 10);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5.' });
    }

    if (parseInt(from_user_id, 10) === parseInt(to_user_id, 10)) {
      return res.status(400).json({ success: false, message: 'You cannot review yourself.' });
    }

    // Verify order exists and user is a participant reviewing the counterparty
    const [orders] = await pool.query(`
      SELECT ord.order_id, ord.seller_id, cust.user_id AS buyer_user_id
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.order_id = ?
    `, [order_id]);
    if (orders.length === 0) return res.status(404).json({ success: false, message: 'Order not found.' });

    const order = orders[0];
    const fromId = Number(from_user_id);
    const toId = Number(to_user_id);
    const sellerId = Number(order.seller_id);
    const buyerId = Number(order.buyer_user_id);

    if (fromId !== sellerId && fromId !== buyerId) {
      return res.status(403).json({ success: false, message: 'You can only review orders you participated in.' });
    }
    const expectedCounterparty = fromId === sellerId ? buyerId : sellerId;
    if (toId !== expectedCounterparty) {
      return res.status(400).json({ success: false, message: 'to_user_id must match the counterparty of this order.' });
    }

    // Check if user already reviewed this order
    const [existing] = await pool.query(
      'SELECT review_id FROM reviews WHERE from_user_id = ? AND order_id = ?',
      [from_user_id, order_id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this order.' });
    }

    // Insert review
    const [result] = await pool.query(
      'INSERT INTO reviews (from_user_id, to_user_id, order_id, rating, review_text) VALUES (?, ?, ?, ?, ?)',
      [from_user_id, to_user_id, order_id, numRating, review_text || null]
    );

    // Calculate trust score impact
    let scoreChange = 1.00;
    let changeType = 'POSITIVE';
    if (numRating === 5) scoreChange = 5.00;
    else if (numRating === 4) scoreChange = 3.00;
    else if (numRating === 3) scoreChange = 1.00;
    else {
      scoreChange = -3.00;
      changeType = 'NEGATIVE';
    }

    // Log trust score
    await pool.query(
      'INSERT INTO trust_score_logs (user_id, change_type, change_value, reason) VALUES (?, ?, ?, ?)',
      [to_user_id, changeType, scoreChange, `Received ${numRating}-star review for order #${order_id}`]
    );

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully!',
      review_id: result.insertId
    });
  } catch (err) {
    console.error('Create review error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
