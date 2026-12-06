const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/offers
router.get('/offers', requireAuth, async (req, res) => {
  try {
    const { buyer_id, seller_id, material_id, status, type } = req.query;
    const currentUserId = req.user.user_id;

    let query = `
      SELECT o.*,
             m.material_name, m.unit, m.price AS listing_price, m.quantity AS available_quantity, m.seller_id,
             seller.full_name AS seller_name, seller.email AS seller_email, seller.phone AS seller_phone,
             buyer_user.user_id AS buyer_user_id, buyer_user.full_name AS buyer_name, buyer_user.email AS buyer_email, buyer_user.phone AS buyer_phone,
             ord.order_id, ord.order_status
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      JOIN users seller ON m.seller_id = seller.user_id
      JOIN customers cust ON o.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN orders ord ON o.offer_id = ord.offer_id
      WHERE 1=1
    `;
    const params = [];

    // Filter by type: 'received' (seller view) or 'sent' (buyer view)
    if (type === 'received') {
      query += ' AND m.seller_id = ?';
      params.push(currentUserId);
    } else if (type === 'sent') {
      query += ' AND buyer_user.user_id = ?';
      params.push(currentUserId);
    } else if (seller_id) {
      query += ' AND m.seller_id = ?';
      params.push(seller_id);
    } else if (buyer_id) {
      query += ' AND o.buyer_id = ?';
      params.push(buyer_id);
    } else if (!req.query.all) {
      // Default: show any offers where user is either buyer or seller
      query += ' AND (m.seller_id = ? OR buyer_user.user_id = ?)';
      params.push(currentUserId, currentUserId);
    }

    if (material_id) {
      query += ' AND o.material_id = ?';
      params.push(material_id);
    }

    if (status) {
      query += ' AND o.status = ?';
      params.push(status.toUpperCase());
    }

    query += ' ORDER BY o.offer_id DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('List offers error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/offers/:id
router.get('/offers/:id', requireAuth, async (req, res) => {
  try {
    const offerId = req.params.id;
    const [rows] = await pool.query(`
      SELECT o.*,
             m.material_name, m.unit, m.price AS listing_price, m.quantity AS available_quantity, m.seller_id,
             seller.full_name AS seller_name, seller.email AS seller_email, seller.phone AS seller_phone,
             buyer_user.user_id AS buyer_user_id, buyer_user.full_name AS buyer_name, buyer_user.email AS buyer_email, buyer_user.phone AS buyer_phone,
             ord.order_id, ord.order_status
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      JOIN users seller ON m.seller_id = seller.user_id
      JOIN customers cust ON o.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN orders ord ON o.offer_id = ord.offer_id
      WHERE o.offer_id = ?
    `, [offerId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Offer not found.' });
    }

    const offer = rows[0];
    if (Number(offer.seller_id) !== Number(req.user.user_id) && Number(offer.buyer_user_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this offer.' });
    }

    res.json({ success: true, data: offer });
  } catch (err) {
    console.error('Get offer error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/offers (Create new offer)
router.post('/offers', requireAuth, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { material_id, offered_price, requested_quantity, payment_mode, message } = req.body;

    if (!material_id || offered_price === undefined || !requested_quantity) {
      return res.status(400).json({
        success: false,
        message: 'Material, offered price, and requested quantity are required.'
      });
    }

    const numPrice = parseFloat(offered_price);
    const numQty = parseFloat(requested_quantity);

    if (isNaN(numPrice) || numPrice <= 0) {
      return res.status(400).json({ success: false, message: 'Offered price must be greater than 0.' });
    }
    if (isNaN(numQty) || numQty <= 0) {
      return res.status(400).json({ success: false, message: 'Requested quantity must be greater than 0.' });
    }

    // Check material
    const [materials] = await pool.query('SELECT * FROM materials WHERE material_id = ?', [material_id]);
    if (materials.length === 0) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }
    const material = materials[0];

    if (material.seller_id === userId) {
      return res.status(400).json({ success: false, message: 'You cannot make an offer on your own material.' });
    }

    if ((material.status || '').toUpperCase() !== 'AVAILABLE') {
      return res.status(400).json({ success: false, message: `This material is currently ${material.status} and cannot receive offers.` });
    }

    if (numQty > parseFloat(material.quantity)) {
      return res.status(400).json({
        success: false,
        message: `Requested quantity (${numQty}) exceeds available stock (${material.quantity}).`
      });
    }

    // Ensure user has customer_id
    let customer_id;
    const [custRows] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [userId]);
    if (custRows.length === 0) {
      const [newCust] = await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
      customer_id = newCust.insertId;
    } else {
      customer_id = custRows[0].customer_id;
    }

    // Insert offer
    const [result] = await pool.query(
      `INSERT INTO offers (material_id, buyer_id, offered_price, requested_quantity, payment_mode, message, status)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`,
      [material_id, customer_id, numPrice, numQty, payment_mode || 'UPI', message || null]
    );

    // Also send automated notification message from buyer to seller
    await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, message_text, is_read)
       VALUES (?, ?, ?, 0)`,
      [
        userId,
        material.seller_id,
        `New offer received: ${numQty} ${material.unit || 'units'} of "${material.material_name}" at ₹${numPrice}/${material.unit || 'unit'}. Note: "${message || 'No additional note'}"`
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Offer submitted successfully!',
      offer_id: result.insertId
    });
  } catch (err) {
    console.error('Create offer error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/offers/:id/status (Accept / Reject / Counter)
router.patch('/offers/:id/status', requireAuth, async (req, res) => {
  try {
    const offerId = req.params.id;
    const userId = req.user.user_id;
    const { status, counter_price } = req.body;

    const validStatuses = ['ACCEPTED', 'REJECTED', 'COUNTERED'];
    const newStatus = (status || '').toUpperCase();

    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Allowed: ACCEPTED, REJECTED, COUNTERED' });
    }

    // Check offer and ownership
    const [offers] = await pool.query(`
      SELECT o.*, m.seller_id, m.material_name, cust.user_id AS buyer_user_id
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      JOIN customers cust ON o.buyer_id = cust.customer_id
      WHERE o.offer_id = ?
    `, [offerId]);

    if (offers.length === 0) {
      return res.status(404).json({ success: false, message: 'Offer not found.' });
    }

    const offer = offers[0];

    // Authorization & state transitions:
    // PENDING -> Seller can ACCEPTED, REJECTED, or COUNTERED
    // COUNTERED -> Buyer can ACCEPTED or REJECTED
    const isSeller = Number(offer.seller_id) === Number(userId);
    const isBuyer = Number(offer.buyer_user_id) === Number(userId);
    const currentStatus = (offer.status || '').toUpperCase();

    if (!isSeller && !isBuyer) {
      return res.status(403).json({ success: false, message: 'You are not authorized to modify this offer.' });
    }

    if (currentStatus === 'ACCEPTED' || currentStatus === 'REJECTED') {
      return res.status(400).json({ success: false, message: `Offer is already ${currentStatus} and cannot be modified.` });
    }

    if (currentStatus === 'PENDING' && !isSeller) {
      return res.status(403).json({ success: false, message: 'Only the seller can accept, counter, or decline a pending offer.' });
    }

    if (currentStatus === 'COUNTERED' && !isBuyer) {
      return res.status(403).json({ success: false, message: 'Only the buyer can accept or decline a counter offer.' });
    }

    if (newStatus === 'COUNTERED') {
      if (!isSeller) {
        return res.status(403).json({ success: false, message: 'Only the seller can make a counter offer.' });
      }
      const numCounter = parseFloat(counter_price);
      if (isNaN(numCounter) || numCounter <= 0) {
        return res.status(400).json({ success: false, message: 'Please specify a valid counter price.' });
      }

      await pool.query(
        'UPDATE offers SET status = ?, counter_price = ? WHERE offer_id = ?',
        ['COUNTERED', numCounter, offerId]
      );

      // Notify buyer
      await pool.query(
        'INSERT INTO messages (sender_id, receiver_id, message_text, is_read) VALUES (?, ?, ?, 0)',
        [
          userId,
          offer.buyer_user_id,
          `The seller countered your offer for "${offer.material_name}" at ₹${numCounter}. You can review and accept it in Offers.`
        ]
      );

      return res.json({ success: true, message: `Offer countered at ₹${numCounter}` });
    }

    if (newStatus === 'ACCEPTED') {
      await pool.query(
        'UPDATE offers SET status = "ACCEPTED" WHERE offer_id = ?',
        [offerId]
      );

      const recipient = isSeller ? offer.buyer_user_id : offer.seller_id;
      await pool.query(
        'INSERT INTO messages (sender_id, receiver_id, message_text, is_read) VALUES (?, ?, ?, 0)',
        [
          userId,
          recipient,
          `Offer for "${offer.material_name}" has been accepted! You can now generate an official order.`
        ]
      );

      return res.json({ success: true, message: 'Offer accepted successfully! You can now proceed to order.' });
    }

    if (newStatus === 'REJECTED') {
      await pool.query(
        'UPDATE offers SET status = "REJECTED" WHERE offer_id = ?',
        [offerId]
      );

      const recipient = isSeller ? offer.buyer_user_id : offer.seller_id;
      await pool.query(
        'INSERT INTO messages (sender_id, receiver_id, message_text, is_read) VALUES (?, ?, ?, 0)',
        [
          userId,
          recipient,
          `Offer for "${offer.material_name}" was declined.`
        ]
      );

      return res.json({ success: true, message: 'Offer rejected.' });
    }

  } catch (err) {
    console.error('Update offer status error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
