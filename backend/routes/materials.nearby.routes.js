// routes/materials.nearby.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { haversineSQL } = require('../utils/distance');

/**
 * GET /materials/nearby?latitude=...&longitude=...&radius=...
 * Returns available materials within the given radius (km). If radius is omitted, returns all.
 */
router.get('/materials/nearby', async (req, res) => {
  try {
    const { latitude, longitude, radius } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'latitude and longitude are required.' });
    }
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ success: false, message: 'Invalid latitude.' });
    }
    if (isNaN(lon) || lon < -180 || lon > 180) {
      return res.status(400).json({ success: false, message: 'Invalid longitude.' });
    }
    // Base query joining materials and locations
    let query = `
      SELECT m.*, l.city, l.state, l.pincode, l.latitude, l.longitude,
        ${haversineSQL('?', '?')} AS distance_km
      FROM materials m
      JOIN locations l ON m.location_id = l.location_id
      WHERE m.status = 'AVAILABLE'
    `;
    const params = [lat, lon];
    if (radius) {
      query += ' HAVING distance_km <= ?';
      params.push(parseFloat(radius));
    }
    query += ' ORDER BY distance_km ASC';
    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('Nearby materials error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
