const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

// GET /api/materials
router.get('/materials', async (req, res) => {
  try {
    const {
      search,
      category_id,
      city,
      location_id,
      condition_type,
      is_negotiable,
      min_price,
      max_price,
      seller_id,
      status,
      sort
    } = req.query;

    let query = `
      SELECT m.*,
             u.full_name AS seller_name, u.email AS seller_email, u.phone AS seller_phone, u.user_type AS seller_role,
             up.company_name AS seller_company,
             c.category_name, c.unit_label,
             l.address_line, l.city, l.state, l.pincode, l.latitude, l.longitude,
             COALESCE((SELECT SUM(change_value) FROM trust_score_logs WHERE user_id = m.seller_id), 0) + 50.0 AS seller_trust_score
      FROM materials m
      JOIN users u ON m.seller_id = u.user_id
      LEFT JOIN user_profiles up ON u.user_id = up.user_id
      JOIN categories c ON m.category_id = c.category_id
      JOIN locations l ON m.location_id = l.location_id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ' AND m.status = ?';
      params.push(status.toUpperCase());
    } else {
      query += ' AND m.status = "AVAILABLE"';
    }

    if (category_id) {
      query += ' AND m.category_id = ?';
      params.push(category_id);
    }

    if (location_id) {
      query += ' AND m.location_id = ?';
      params.push(location_id);
    }

    if (city) {
      query += ' AND (l.city LIKE ? OR l.state LIKE ?)';
      params.push(`%${city}%`, `%${city}%`);
    }

    if (condition_type) {
      query += ' AND m.condition_type = ?';
      params.push(condition_type.toUpperCase());
    }

    if (is_negotiable !== undefined && is_negotiable !== '') {
      query += ' AND m.is_negotiable = ?';
      params.push(Number(is_negotiable));
    }

    if (min_price) {
      query += ' AND m.price >= ?';
      params.push(parseFloat(min_price));
    }

    if (max_price) {
      query += ' AND m.price <= ?';
      params.push(parseFloat(max_price));
    }

    if (seller_id) {
      query += ' AND m.seller_id = ?';
      params.push(seller_id);
    }

    if (search) {
      query += ' AND (m.material_name LIKE ? OR m.description LIKE ? OR c.category_name LIKE ? OR l.city LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (sort === 'price_asc') {
      query += ' ORDER BY m.price ASC';
    } else if (sort === 'price_desc') {
      query += ' ORDER BY m.price DESC';
    } else if (sort === 'quantity_desc') {
      query += ' ORDER BY m.quantity DESC';
    } else {
      query += ' ORDER BY m.material_id DESC';
    }

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('Fetch materials error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/materials/:id
router.get('/materials/:id', async (req, res) => {
  try {
    const materialId = req.params.id;
    const [rows] = await pool.query(`
      SELECT m.*,
             u.full_name AS seller_name, u.email AS seller_email, u.phone AS seller_phone, u.user_type AS seller_role,
             up.company_name AS seller_company, up.gst_number AS seller_gst,
             c.category_name, c.unit_label,
             l.address_line, l.city, l.state, l.pincode, l.latitude, l.longitude,
             COALESCE((SELECT SUM(change_value) FROM trust_score_logs WHERE user_id = m.seller_id), 0) + 50.0 AS seller_trust_score,
             (SELECT COUNT(*) FROM reviews WHERE to_user_id = m.seller_id) AS seller_review_count,
             (SELECT COALESCE(AVG(rating), 5.0) FROM reviews WHERE to_user_id = m.seller_id) AS seller_avg_rating
      FROM materials m
      JOIN users u ON m.seller_id = u.user_id
      LEFT JOIN user_profiles up ON u.user_id = up.user_id
      JOIN categories c ON m.category_id = c.category_id
      JOIN locations l ON m.location_id = l.location_id
      WHERE m.material_id = ?
    `, [materialId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('Fetch single material error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/materials
router.post('/materials', requireAuth, async (req, res) => {
  try {
    const seller_id = req.user.user_id;
    const {
      material_name,
      description,
      category_id,
      location_id,
      quantity,
      unit,
      condition_type,
      price,
      is_negotiable,
      status
    } = req.body;

    if (!material_name || !category_id || !location_id || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Material name, category, location, and quantity are required.'
      });
    }

    const numQty = parseFloat(quantity);
    if (isNaN(numQty) || numQty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be a positive number.' });
    }

    const numPrice = price !== undefined && price !== '' ? parseFloat(price) : null;
    if (numPrice !== null && (isNaN(numPrice) || numPrice < 0)) {
      return res.status(400).json({ success: false, message: 'Price cannot be negative.' });
    }

    // Verify category and location exist
    const [cat] = await pool.query('SELECT category_id FROM categories WHERE category_id = ?', [category_id]);
    if (cat.length === 0) return res.status(400).json({ success: false, message: 'Selected category does not exist.' });

    const [loc] = await pool.query('SELECT location_id FROM locations WHERE location_id = ?', [location_id]);
    if (loc.length === 0) return res.status(400).json({ success: false, message: 'Selected location does not exist.' });

    const [result] = await pool.query(
      `INSERT INTO materials (seller_id, category_id, location_id, material_name, description, quantity, unit, condition_type, price, is_negotiable, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seller_id,
        category_id,
        location_id,
        material_name.trim(),
        description || null,
        numQty,
        unit || 'Piece',
        (condition_type || 'NEW').toUpperCase(),
        numPrice,
        is_negotiable ? 1 : 0,
        (status || 'AVAILABLE').toUpperCase()
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Surplus material listed successfully!',
      material_id: result.insertId
    });
  } catch (err) {
    console.error('Create material error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/materials/:id
router.put('/materials/:id', requireAuth, async (req, res) => {
  try {
    const materialId = req.params.id;
    const userId = req.user.user_id;

    const [existing] = await pool.query('SELECT * FROM materials WHERE material_id = ?', [materialId]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Material not found.' });
    }

    if (existing[0].seller_id !== userId) {
      return res.status(403).json({ success: false, message: 'You can only update your own listings.' });
    }

    const {
      material_name,
      description,
      category_id,
      location_id,
      quantity,
      unit,
      condition_type,
      price,
      is_negotiable,
      status
    } = req.body;

    let parsedQty = null;
    if (quantity !== undefined && quantity !== '') {
      parsedQty = parseFloat(quantity);
      if (isNaN(parsedQty) || parsedQty < 0) {
        return res.status(400).json({ success: false, message: 'Quantity cannot be negative.' });
      }
    }

    let parsedPrice = null;
    if (price !== undefined && price !== '') {
      parsedPrice = parseFloat(price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ success: false, message: 'Price cannot be negative.' });
      }
    }

    if (category_id) {
      const [cat] = await pool.query('SELECT category_id FROM categories WHERE category_id = ?', [category_id]);
      if (cat.length === 0) return res.status(400).json({ success: false, message: 'Selected category does not exist.' });
    }
    if (location_id) {
      const [loc] = await pool.query('SELECT location_id FROM locations WHERE location_id = ?', [location_id]);
      if (loc.length === 0) return res.status(400).json({ success: false, message: 'Selected location does not exist.' });
    }

    const cleanCond = condition_type ? condition_type.toUpperCase() : null;
    const cleanStatus = status ? status.toUpperCase() : null;

    await pool.query(
      `UPDATE materials
       SET material_name = COALESCE(?, material_name),
           description = COALESCE(?, description),
           category_id = COALESCE(?, category_id),
           location_id = COALESCE(?, location_id),
           quantity = COALESCE(?, quantity),
           unit = COALESCE(?, unit),
           condition_type = COALESCE(?, condition_type),
           price = COALESCE(?, price),
           is_negotiable = COALESCE(?, is_negotiable),
           status = COALESCE(?, status)
       WHERE material_id = ?`,
      [
        material_name ? material_name.trim() : null,
        description !== undefined ? description : null,
        category_id || null,
        location_id || null,
        parsedQty,
        unit || null,
        cleanCond,
        parsedPrice,
        is_negotiable !== undefined ? (is_negotiable ? 1 : 0) : null,
        cleanStatus,
        materialId
      ]
    );

    res.json({ success: true, message: 'Material updated successfully!' });
  } catch (err) {
    console.error('Update material error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
