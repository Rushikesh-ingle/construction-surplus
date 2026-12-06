// routes/materials.nearby.routes.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { haversineSQL } = require('../utils/distance');

/**
 * GET /api/materials/nearby?latitude=...&longitude=...&radius=...
 * Returns available materials ordered by distance (km). If radius is omitted, returns all with coordinates.
 */
router.get('/materials/nearby', async (req, res) => {
  try {
    const { latitude, longitude, radius } = req.query;
    if (latitude === undefined || longitude === undefined || latitude === '' || longitude === '') {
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

    let query = `
      SELECT m.*,
             u.full_name AS seller_name, u.email AS seller_email, u.phone AS seller_phone, u.user_type AS seller_role,
             up.company_name AS seller_company,
             c.category_name, c.unit_label,
             l.address_line, l.city, l.state, l.pincode, l.latitude, l.longitude,
             COALESCE((SELECT SUM(change_value) FROM trust_score_logs WHERE user_id = m.seller_id), 0) + 50.0 AS seller_trust_score,
             ${haversineSQL('?', '?', '?')} AS distance_km
      FROM materials m
      JOIN users u ON m.seller_id = u.user_id
      LEFT JOIN user_profiles up ON u.user_id = up.user_id
      JOIN categories c ON m.category_id = c.category_id
      JOIN locations l ON m.location_id = l.location_id
      WHERE m.status = 'AVAILABLE'
        AND l.latitude IS NOT NULL
        AND l.longitude IS NOT NULL
    `;
    const params = [lat, lon, lat];

    if (radius !== undefined && radius !== '') {
      const numRadius = parseFloat(radius);
      if (isNaN(numRadius) || numRadius <= 0) {
        return res.status(400).json({ success: false, message: 'Radius must be a positive number.' });
      }
      query += ' HAVING distance_km <= ?';
      params.push(numRadius);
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
