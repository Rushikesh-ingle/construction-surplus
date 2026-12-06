const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/dashboard/summary/:userId
router.get('/dashboard/summary/:userId', requireAuth, async (req, res) => {
  try {
    const userId = req.params.userId;
    if (Number(userId) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only view your own dashboard summary.' });
    }

    // 1. User and Profile
    const [users] = await pool.query(`
      SELECT u.user_id, u.full_name, u.email, u.phone, u.user_type, u.created_at,
             p.company_name, p.city, p.state, p.gst_number, p.license_number
      FROM users u
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      WHERE u.user_id = ?
    `, [userId]);

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const user = users[0];

    // 2. Trust score
    const [trustRows] = await pool.query(
      'SELECT COALESCE(SUM(change_value), 0) AS total_change FROM trust_score_logs WHERE user_id = ?',
      [userId]
    );
    const trustScore = Math.min(100, Math.max(0, 50.0 + parseFloat(trustRows[0].total_change || 0)));

    // 3. Materials listed by this user
    const [materialsCount] = await pool.query(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN status = "AVAILABLE" THEN 1 ELSE 0 END) AS active FROM materials WHERE seller_id = ?',
      [userId]
    );

    // 4. Offers
    // Received as seller
    const [receivedOffers] = await pool.query(`
      SELECT COUNT(*) AS total, SUM(CASE WHEN o.status = "PENDING" THEN 1 ELSE 0 END) AS pending
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      WHERE m.seller_id = ?
    `, [userId]);

    // Sent as buyer
    const [sentOffers] = await pool.query(`
      SELECT COUNT(*) AS total, SUM(CASE WHEN o.status = "ACCEPTED" THEN 1 ELSE 0 END) AS accepted
      FROM offers o
      JOIN customers cust ON o.buyer_id = cust.customer_id
      WHERE cust.user_id = ?
    `, [userId]);

    // 5. Orders
    const [ordersSummary] = await pool.query(`
      SELECT 
        COUNT(*) AS total_orders,
        SUM(CASE WHEN ord.order_status = "COMPLETED" THEN 1 ELSE 0 END) AS completed_orders,
        SUM(CASE WHEN ord.order_status IN ("PLACED", "CONFIRMED") THEN 1 ELSE 0 END) AS active_orders
      FROM orders ord
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      WHERE ord.seller_id = ? OR cust.user_id = ?
    `, [userId, userId]);

    // 6. Projects
    const [projectsSummary] = await pool.query(`
      SELECT COUNT(*) AS total_projects
      FROM projects p
      JOIN customers cust ON p.customer_id = cust.customer_id
      LEFT JOIN builders b ON p.builder_id = b.builder_id
      WHERE cust.user_id = ? OR b.user_id = ?
    `, [userId, userId]);

    // 7. Unread messages
    const [unreadMessages] = await pool.query(
      'SELECT COUNT(*) AS unread_count FROM messages WHERE receiver_id = ? AND is_read = 0',
      [userId]
    );

    // 8. Recent materials (3)
    const [recentMaterials] = await pool.query(`
      SELECT m.*, c.category_name, l.city
      FROM materials m
      JOIN categories c ON m.category_id = c.category_id
      JOIN locations l ON m.location_id = l.location_id
      WHERE m.seller_id = ?
      ORDER BY m.material_id DESC LIMIT 4
    `, [userId]);

    // 9. Recent orders (3)
    const [recentOrders] = await pool.query(`
      SELECT ord.*,
             seller.full_name AS seller_name,
             buyer_user.full_name AS buyer_name,
             r.receipt_number
      FROM orders ord
      JOIN users seller ON ord.seller_id = seller.user_id
      JOIN customers cust ON ord.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      LEFT JOIN receipts r ON ord.order_id = r.order_id
      WHERE ord.seller_id = ? OR cust.user_id = ?
      ORDER BY ord.order_id DESC LIMIT 4
    `, [userId, userId]);

    // 10. Recent received offers (3)
    const [recentOffers] = await pool.query(`
      SELECT o.*, m.material_name, m.unit, buyer_user.full_name AS buyer_name
      FROM offers o
      JOIN materials m ON o.material_id = m.material_id
      JOIN customers cust ON o.buyer_id = cust.customer_id
      JOIN users buyer_user ON cust.user_id = buyer_user.user_id
      WHERE m.seller_id = ?
      ORDER BY o.offer_id DESC LIMIT 4
    `, [userId]);

    res.json({
      success: true,
      data: {
        user,
        stats: {
          trust_score: parseFloat(trustScore.toFixed(1)),
          materials_total: materialsCount[0].total || 0,
          materials_active: materialsCount[0].active || 0,
          offers_received_pending: receivedOffers[0].pending || 0,
          offers_received_total: receivedOffers[0].total || 0,
          offers_sent_total: sentOffers[0].total || 0,
          orders_active: ordersSummary[0].active_orders || 0,
          orders_completed: ordersSummary[0].completed_orders || 0,
          projects_count: projectsSummary[0].total_projects || 0,
          unread_messages: unreadMessages[0].unread_count || 0
        },
        recent_materials: recentMaterials,
        recent_orders: recentOrders,
        recent_offers: recentOffers
      }
    });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
