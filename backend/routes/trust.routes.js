const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/trust-score-logs
router.get('/trust-score-logs', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT t.*, u.full_name, u.email, u.user_type
      FROM trust_score_logs t
      JOIN users u ON t.user_id = u.user_id
      ORDER BY t.log_id DESC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/trust-score-logs/user/:userId
router.get('/trust-score-logs/user/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;

    const [user] = await pool.query('SELECT user_id, full_name, email, user_type FROM users WHERE user_id = ?', [userId]);
    if (user.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });

    const [logs] = await pool.query(
      'SELECT * FROM trust_score_logs WHERE user_id = ? ORDER BY log_id DESC',
      [userId]
    );

    const baseScore = 50.0;
    const totalChange = logs.reduce((sum, log) => sum + parseFloat(log.change_value), 0);
    const currentScore = Math.min(100, Math.max(0, baseScore + totalChange));

    let tier = 'Bronze Partner';
    let badgeClass = 'badge-bronze';
    if (currentScore >= 90) {
      tier = 'Platinum Verified';
      badgeClass = 'badge-platinum';
    } else if (currentScore >= 75) {
      tier = 'Gold Trusted';
      badgeClass = 'badge-gold';
    } else if (currentScore >= 60) {
      tier = 'Silver Certified';
      badgeClass = 'badge-silver';
    }

    res.json({
      success: true,
      data: {
        user: user[0],
        base_score: baseScore,
        total_change: totalChange,
        current_score: parseFloat(currentScore.toFixed(1)),
        tier,
        badge_class: badgeClass,
        logs
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/trust-score-logs
router.post('/trust-score-logs', requireAuth, async (req, res) => {
  try {
    const { user_id, change_type, change_value, reason } = req.body;
    if (!user_id || !change_type || change_value === undefined) {
      return res.status(400).json({ success: false, message: 'user_id, change_type, and change_value required.' });
    }

    const val = parseFloat(change_value);
    const [result] = await pool.query(
      'INSERT INTO trust_score_logs (user_id, change_type, change_value, reason) VALUES (?, ?, ?, ?)',
      [user_id, change_type.toUpperCase(), val, reason || null]
    );

    res.status(201).json({ success: true, log_id: result.insertId, message: 'Trust score log created' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
