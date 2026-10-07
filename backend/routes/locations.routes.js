// routes/locations.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// POST /api/locations - create a new location, returns the inserted location_id
router.post('/locations', requireAuth, async (req, res) => {
  try {
    const { address_line, city, state, pincode, latitude, longitude } = req.body;
    // Basic validation
    if (!address_line || !city || !state || !pincode) {
      return res.status(400).json({ success: false, message: 'Address, city, state, and pincode are required.' });
    }
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ success: false, message: 'Invalid latitude.' });
    }
    if (isNaN(lon) || lon < -180 || lon > 180) {
      return res.status(400).json({ success: false, message: 'Invalid longitude.' });
    }
    const [result] = await pool.query(
      `INSERT INTO locations (address_line, city, state, pincode, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [address_line, city, state, pincode, lat, lon]
    );
    res.status(201).json({ success: true, location_id: result.insertId });
  } catch (err) {
    console.error('Create location error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/locations/:id - retrieve a location (optional, useful for future extensions)
router.get('/locations/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [rows] = await pool.query('SELECT * FROM locations WHERE location_id = ?', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Location not found.' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Get location error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
