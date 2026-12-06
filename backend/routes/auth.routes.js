const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');

// Helper to get full user with profile & role IDs
async function getFullUserData(userId) {
  const [users] = await pool.query(
    'SELECT user_id, full_name, email, phone, user_type, is_active, created_at FROM users WHERE user_id = ?',
    [userId]
  );
  if (users.length === 0) return null;
  const user = users[0];

  // Get profile
  const [profiles] = await pool.query(
    'SELECT * FROM user_profiles WHERE user_id = ?',
    [userId]
  );
  user.profile = profiles.length > 0 ? profiles[0] : null;

  // Get role IDs
  const [cust] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [userId]);
  user.customer_id = cust.length > 0 ? cust[0].customer_id : null;

  const [bldr] = await pool.query('SELECT builder_id FROM builders WHERE user_id = ?', [userId]);
  user.builder_id = bldr.length > 0 ? bldr[0].builder_id : null;

  const [eng] = await pool.query('SELECT engineer_id FROM engineers WHERE user_id = ?', [userId]);
  user.engineer_id = eng.length > 0 ? eng[0].engineer_id : null;

  // Calculate trust score
  const [logs] = await pool.query(
    'SELECT COALESCE(SUM(change_value), 0) AS score_change FROM trust_score_logs WHERE user_id = ?',
    [userId]
  );
  const baseScore = 50.0;
  user.trust_score = Math.min(100, Math.max(0, baseScore + parseFloat(logs[0].score_change || 0)));

  return user;
}

// POST /api/register
router.post('/register', async (req, res) => {
  try {
    const { full_name, email, phone, password, user_type } = req.body;

    if (!full_name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'All fields (name, email, phone, password) are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const role = (user_type || 'CUSTOMER').toUpperCase();

    if (!['CUSTOMER', 'BUILDER', 'ENGINEER'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid user type. Allowed: CUSTOMER, BUILDER, ENGINEER' });
    }

    // Check if email or phone already exists
    const [existing] = await pool.query(
      'SELECT user_id, email, phone FROM users WHERE email = ? OR phone = ?',
      [cleanEmail, cleanPhone]
    );

    if (existing.length > 0) {
      if (existing[0].email === cleanEmail) {
        return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      }
      return res.status(409).json({ success: false, message: 'An account with this phone number already exists.' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert user
    const [result] = await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, user_type, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [full_name.trim(), cleanEmail, cleanPhone, passwordHash, role]
    );
    const userId = result.insertId;

    // Create role record
    if (role === 'CUSTOMER') {
      await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
    } else if (role === 'BUILDER') {
      await pool.query('INSERT INTO builders (user_id) VALUES (?)', [userId]);
      // Also give a customer record so builders can purchase surplus materials
      await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
    } else if (role === 'ENGINEER') {
      await pool.query('INSERT INTO engineers (user_id) VALUES (?)', [userId]);
      // Also give a customer record so engineers can purchase surplus materials
      await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
    }

    // Create initial profile
    await pool.query('INSERT INTO user_profiles (user_id) VALUES (?)', [userId]);

    // Create initial trust score entry
    await pool.query(
      'INSERT INTO trust_score_logs (user_id, change_type, change_value, reason) VALUES (?, ?, ?, ?)',
      [userId, 'POSITIVE', 10.00, 'Welcome bonus for joining Construction Surplus']
    );

    const user = await getFullUserData(userId);
    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, user_type: user.user_type, full_name: user.full_name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ success: false, message: 'Server error during registration: ' + err.message });
  }
});

// POST /api/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    const [users] = await pool.query(
      'SELECT * FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const userRow = users[0];

    if (!userRow.is_active) {
      return res.status(403).json({ success: false, message: 'This account has been deactivated.' });
    }

    // Check password compatibility
    let isMatch = false;

    // Check bcrypt
    try {
      isMatch = await bcrypt.compare(password, userRow.password_hash);
    } catch (e) {
      isMatch = false;
    }

    // Check plain match for test/legacy users
    if (!isMatch) {
      if (userRow.password_hash === password) {
        isMatch = true;
      } else if (
        userRow.password_hash.startsWith('hashed_password_') &&
        (password === 'password123' || password === 'Pass@123' || password === userRow.password_hash)
      ) {
        isMatch = true;
      }
    }

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Ensure user has customer_id (needed for buying/offers)
    const [custCheck] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [userRow.user_id]);
    if (custCheck.length === 0) {
      await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userRow.user_id]);
    }

    const fullUser = await getFullUserData(userRow.user_id);
    const token = jwt.sign(
      { user_id: fullUser.user_id, email: fullUser.email, user_type: fullUser.user_type, full_name: fullUser.full_name },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: fullUser
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Server error during login: ' + err.message });
  }
});

// GET /api/auth/me
router.get('/auth/me', requireAuth, async (req, res) => {
  try {
    const user = await getFullUserData(req.user.user_id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true, user });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
