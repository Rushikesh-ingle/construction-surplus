const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// GET /api/users
router.get('/users', async (req, res) => {
  try {
    const { user_type, search } = req.query;
    let query = `
      SELECT u.user_id, u.full_name, u.email, u.phone, u.user_type, u.is_active, u.created_at,
             p.company_name, p.city, p.state,
             COALESCE((SELECT SUM(t.change_value) FROM trust_score_logs t WHERE t.user_id = u.user_id), 0) + 50.0 AS trust_score
      FROM users u
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      WHERE 1=1
    `;
    const params = [];

    if (user_type) {
      query += ' AND u.user_type = ?';
      params.push(user_type.toUpperCase());
    }
    if (search) {
      query += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR p.company_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY u.user_id ASC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/users/:id
router.get('/users/:id', async (req, res) => {
  try {
    const userId = req.params.id;
    const [users] = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.user_type, u.is_active, u.created_at,
              p.profile_id, p.company_name, p.gst_number, p.license_number, p.address, p.city, p.state, p.pincode,
              COALESCE((SELECT SUM(t.change_value) FROM trust_score_logs t WHERE t.user_id = u.user_id), 0) + 50.0 AS trust_score
       FROM users u
       LEFT JOIN user_profiles p ON u.user_id = p.user_id
       WHERE u.user_id = ?`,
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Also get role links
    const [cust] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [userId]);
    const [bldr] = await pool.query('SELECT builder_id FROM builders WHERE user_id = ?', [userId]);
    const [eng] = await pool.query('SELECT engineer_id FROM engineers WHERE user_id = ?', [userId]);

    const user = users[0];
    user.customer_id = cust.length > 0 ? cust[0].customer_id : null;
    user.builder_id = bldr.length > 0 ? bldr[0].builder_id : null;
    user.engineer_id = eng.length > 0 ? eng[0].engineer_id : null;

    res.json({ success: true, data: user });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/users
router.post('/users', requireAuth, async (req, res) => {
  try {
    const { full_name, email, phone, password, user_type } = req.body;
    if (!full_name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'full_name, email, phone, and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const role = (user_type || 'CUSTOMER').toUpperCase();
    if (!['CUSTOMER', 'BUILDER', 'ENGINEER'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid user type. Allowed: CUSTOMER, BUILDER, ENGINEER' });
    }

    const [existing] = await pool.query('SELECT user_id FROM users WHERE email = ? OR phone = ?', [cleanEmail, cleanPhone]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'User with this email or phone already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, user_type, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [full_name.trim(), cleanEmail, cleanPhone, passwordHash, role]
    );
    const userId = result.insertId;

    await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
    if (role === 'BUILDER') await pool.query('INSERT INTO builders (user_id) VALUES (?)', [userId]);
    if (role === 'ENGINEER') await pool.query('INSERT INTO engineers (user_id) VALUES (?)', [userId]);
    await pool.query('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);

    res.status(201).json({ success: true, message: 'User created', userId });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/user-profiles
router.get('/user-profiles', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.*, u.full_name, u.email, u.phone, u.user_type
      FROM user_profiles p
      JOIN users u ON p.user_id = u.user_id
      ORDER BY p.profile_id ASC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/user-profiles/user/:userId
router.get('/user-profiles/user/:userId', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, u.full_name, u.email, u.phone, u.user_type
       FROM user_profiles p
       JOIN users u ON p.user_id = u.user_id
       WHERE p.user_id = ?`,
      [req.params.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Profile not found for this user.' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/user-profiles (Create or Update)
router.post('/user-profiles', requireAuth, async (req, res) => {
  try {
    if (req.body.user_id && Number(req.body.user_id) !== Number(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'You can only update your own profile.' });
    }
    const userId = req.user.user_id;
    const { company_name, gst_number, license_number, address, city, state, pincode } = req.body;

    const [existing] = await pool.query('SELECT profile_id FROM user_profiles WHERE user_id = ?', [userId]);

    if (existing.length > 0) {
      await pool.query(
        `UPDATE user_profiles 
         SET company_name = ?, gst_number = ?, license_number = ?, address = ?, city = ?, state = ?, pincode = ?
         WHERE user_id = ?`,
        [company_name || null, gst_number || null, license_number || null, address || null, city || null, state || null, pincode || null, userId]
      );
      return res.json({ success: true, message: 'Profile updated successfully!' });
    } else {
      const [resInsert] = await pool.query(
        `INSERT INTO user_profiles (user_id, company_name, gst_number, license_number, address, city, state, pincode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, company_name || null, gst_number || null, license_number || null, address || null, city || null, state || null, pincode || null]
      );
      return res.status(201).json({ success: true, message: 'Profile created successfully!', profile_id: resInsert.insertId });
    }
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
