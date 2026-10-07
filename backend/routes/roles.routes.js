const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// Customers
router.get('/customers', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.customer_id, c.user_id, u.full_name, u.email, u.phone, u.created_at,
             p.company_name, p.city, p.state
      FROM customers c
      JOIN users u ON c.user_id = u.user_id
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      ORDER BY c.customer_id ASC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/customers', async (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) return res.status(400).json({ success: false, message: 'user_id is required' });

    const [existing] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [user_id]);
    if (existing.length > 0) {
      return res.json({ success: true, customer_id: existing[0].customer_id, message: 'Customer already exists' });
    }

    const [result] = await pool.query('INSERT INTO customers (user_id) VALUES (?)', [user_id]);
    res.status(201).json({ success: true, customer_id: result.insertId, message: 'Customer role added' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Builders
router.get('/builders', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT b.builder_id, b.user_id, u.full_name, u.email, u.phone, u.created_at,
             p.company_name, p.city, p.state, p.license_number,
             (SELECT COUNT(*) FROM projects pr WHERE pr.builder_id = b.builder_id) AS active_projects
      FROM builders b
      JOIN users u ON b.user_id = u.user_id
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      ORDER BY b.builder_id ASC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/builders', async (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) return res.status(400).json({ success: false, message: 'user_id is required' });

    const [existing] = await pool.query('SELECT builder_id FROM builders WHERE user_id = ?', [user_id]);
    if (existing.length > 0) {
      return res.json({ success: true, builder_id: existing[0].builder_id, message: 'Builder already exists' });
    }

    const [result] = await pool.query('INSERT INTO builders (user_id) VALUES (?)', [user_id]);
    res.status(201).json({ success: true, builder_id: result.insertId, message: 'Builder role added' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Engineers
router.get('/engineers', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT e.engineer_id, e.user_id, u.full_name, u.email, u.phone, u.created_at,
             p.company_name, p.city, p.state, p.license_number
      FROM engineers e
      JOIN users u ON e.user_id = u.user_id
      LEFT JOIN user_profiles p ON u.user_id = p.user_id
      ORDER BY e.engineer_id ASC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/engineers', async (req, res) => {
  try {
    const { user_id } = req.body;
    if (!user_id) return res.status(400).json({ success: false, message: 'user_id is required' });

    const [existing] = await pool.query('SELECT engineer_id FROM engineers WHERE user_id = ?', [user_id]);
    if (existing.length > 0) {
      return res.json({ success: true, engineer_id: existing[0].engineer_id, message: 'Engineer already exists' });
    }

    const [result] = await pool.query('INSERT INTO engineers (user_id) VALUES (?)', [user_id]);
    res.status(201).json({ success: true, engineer_id: result.insertId, message: 'Engineer role added' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
