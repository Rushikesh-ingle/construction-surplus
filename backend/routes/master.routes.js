const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// GET /api/locations
router.get('/locations', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM locations ORDER BY city ASC, address_line ASC');
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/locations
router.post('/locations', async (req, res) => {
  try {
    const { address_line, city, state, pincode, latitude, longitude } = req.body;
    if (!city || !state) {
      return res.status(400).json({ success: false, message: 'City and state are required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO locations (address_line, city, state, pincode, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?)',
      [address_line || null, city, state, pincode || null, latitude || null, longitude || null]
    );

    res.status(201).json({
      success: true,
      message: 'Location created successfully!',
      location_id: result.insertId,
      data: {
        location_id: result.insertId,
        address_line,
        city,
        state,
        pincode
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/categories
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.*, p.category_name AS parent_category_name,
             (SELECT COUNT(*) FROM materials m WHERE m.category_id = c.category_id) AS material_count
      FROM categories c
      LEFT JOIN categories p ON c.parent_category_id = p.category_id
      ORDER BY c.category_name ASC
    `);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/categories
router.post('/categories', async (req, res) => {
  try {
    const { category_name, parent_category_id, unit_label } = req.body;
    if (!category_name) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const [result] = await pool.query(
      'INSERT INTO categories (category_name, parent_category_id, unit_label) VALUES (?, ?, ?)',
      [category_name, parent_category_id || null, unit_label || null]
    );

    res.status(201).json({
      success: true,
      message: 'Category created successfully!',
      category_id: result.insertId
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
