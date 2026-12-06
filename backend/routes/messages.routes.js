const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/messages
router.get('/messages', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const { other_user_id, project_id } = req.query;

    let query = `
      SELECT m.*,
             s.full_name AS sender_name,
             r.full_name AS receiver_name,
             p.project_name
      FROM messages m
      JOIN users s ON m.sender_id = s.user_id
      JOIN users r ON m.receiver_id = r.user_id
      LEFT JOIN projects p ON m.project_id = p.project_id
      WHERE (m.sender_id = ? OR m.receiver_id = ?)
    `;
    const params = [currentUserId, currentUserId];

    if (other_user_id) {
      query += ' AND ( (m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?) )';
      params.push(currentUserId, other_user_id, other_user_id, currentUserId);
    }

    if (project_id) {
      query += ' AND m.project_id = ?';
      params.push(project_id);
    }

    query += ' ORDER BY m.sent_at ASC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('Fetch messages error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/messages/user/:userId (Conversations summary)
router.get('/messages/user/:userId', requireAuth, async (req, res) => {
  try {
    const userId = req.params.userId;
    if (Number(userId) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only view your own conversations.' });
    }

    // Get list of distinct conversation partners
    const [threads] = await pool.query(`
      SELECT 
        CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END AS partner_id,
        u.full_name AS partner_name, u.email AS partner_email, u.user_type AS partner_role,
        up.company_name AS partner_company,
        MAX(m.sent_at) AS last_message_time,
        (SELECT message_text FROM messages m2 
         WHERE (m2.sender_id = ? AND m2.receiver_id = partner_id) OR (m2.sender_id = partner_id AND m2.receiver_id = ?)
         ORDER BY m2.sent_at DESC LIMIT 1) AS last_message_text,
        (SELECT COUNT(*) FROM messages m3 
         WHERE m3.sender_id = partner_id AND m3.receiver_id = ? AND m3.is_read = 0) AS unread_count
      FROM messages m
      JOIN users u ON (CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END) = u.user_id
      LEFT JOIN user_profiles up ON u.user_id = up.user_id
      WHERE m.sender_id = ? OR m.receiver_id = ?
      GROUP BY partner_id, u.full_name, u.email, u.user_type, up.company_name
      ORDER BY last_message_time DESC
    `, [userId, userId, userId, userId, userId, userId, userId]);

    res.json({ success: true, count: threads.length, data: threads });
  } catch (err) {
    console.error('Fetch conversation threads error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/messages/project/:projectId
router.get('/messages/project/:projectId', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const [rows] = await pool.query(`
      SELECT m.*, s.full_name AS sender_name, r.full_name AS receiver_name
      FROM messages m
      JOIN users s ON m.sender_id = s.user_id
      JOIN users r ON m.receiver_id = r.user_id
      WHERE m.project_id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
      ORDER BY m.sent_at ASC
    `, [req.params.projectId, currentUserId, currentUserId]);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/messages
router.post('/messages', requireAuth, async (req, res) => {
  try {
    const sender_id = req.user.user_id;
    const { receiver_id, project_id, message_text } = req.body;

    if (!receiver_id || !message_text || !message_text.trim()) {
      return res.status(400).json({ success: false, message: 'receiver_id and message_text are required.' });
    }

    if (parseInt(sender_id, 10) === parseInt(receiver_id, 10)) {
      return res.status(400).json({ success: false, message: 'You cannot send a message to yourself.' });
    }

    // Verify receiver exists
    const [receiverCheck] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [receiver_id]);
    if (receiverCheck.length === 0) {
      return res.status(404).json({ success: false, message: 'Recipient user not found.' });
    }

    let prjId = project_id || null;
    if (prjId) {
      const [prjCheck] = await pool.query('SELECT project_id FROM projects WHERE project_id = ?', [prjId]);
      if (prjCheck.length === 0) prjId = null;
    }

    const [result] = await pool.query(
      'INSERT INTO messages (sender_id, receiver_id, project_id, message_text, is_read) VALUES (?, ?, ?, ?, 0)',
      [sender_id, receiver_id, prjId, message_text.trim()]
    );

    res.status(201).json({
      success: true,
      message: 'Message sent successfully!',
      message_id: result.insertId
    });
  } catch (err) {
    console.error('Send message error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH /api/messages/:id/read
router.patch('/messages/:id/read', requireAuth, async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.user.user_id;

    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE message_id = ? AND receiver_id = ?',
      [messageId, userId]
    );

    res.json({ success: true, message: 'Message marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/messages/mark-thread-read
router.post('/messages/mark-thread-read', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user.user_id;
    const { sender_id } = req.body;

    if (!sender_id) return res.status(400).json({ success: false, message: 'sender_id is required' });

    await pool.query(
      'UPDATE messages SET is_read = 1 WHERE receiver_id = ? AND sender_id = ?',
      [currentUserId, sender_id]
    );

    res.json({ success: true, message: 'Thread marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
