// routes/locations.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

// POST /api/locations - create a new location, returns the inserted location_id
router.post('/locations', requireAuth, async (req, res) => {
  try {
    const { address_line, city, state, pincode, latitude, longitude } = req.body;
    if (!city || !state) {
      return res.status(400).json({ success: false, message: 'City and state are required.' });
    }

    let lat = null;
    let lon = null;
    if (latitude !== undefined && latitude !== null && String(latitude).trim() !== '') {
      lat = parseFloat(latitude);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        return res.status(400).json({ success: false, message: 'Invalid latitude.' });
      }
    }
    if (longitude !== undefined && longitude !== null && String(longitude).trim() !== '') {
      lon = parseFloat(longitude);
      if (isNaN(lon) || lon < -180 || lon > 180) {
        return res.status(400).json({ success: false, message: 'Invalid longitude.' });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO locations (address_line, city, state, pincode, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        address_line ? address_line.trim() : null,
        city.trim(),
        state.trim(),
        pincode ? pincode.trim() : null,
        lat,
        lon
      ]
    );
    res.status(201).json({
      success: true,
      message: 'Location created successfully!',
      location_id: result.insertId,
      data: {
        location_id: result.insertId,
        address_line: address_line ? address_line.trim() : null,
        city: city.trim(),
        state: state.trim(),
        pincode: pincode ? pincode.trim() : null,
        latitude: lat,
        longitude: lon
      }
    });
  } catch (err) {
    console.error('Create location error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/locations/:id - retrieve a location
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
