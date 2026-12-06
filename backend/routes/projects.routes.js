const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth, optionalAuth } = require('../middleware/auth');

// GET /api/projects
router.get('/projects', async (req, res) => {
  try {
    const { customer_id, builder_id, user_id, status, type } = req.query;

    let query = `
      SELECT p.*,
             cust_user.user_id AS customer_user_id, cust_user.full_name AS customer_name, cust_user.email AS customer_email, cust_user.phone AS customer_phone,
             bldr_user.user_id AS builder_user_id, bldr_user.full_name AS builder_name, bldr_user.phone AS builder_phone,
             (SELECT COUNT(*) FROM project_requirements pr WHERE pr.project_id = p.project_id) AS requirements_count
      FROM projects p
      JOIN customers cust ON p.customer_id = cust.customer_id
      JOIN users cust_user ON cust.user_id = cust_user.user_id
      LEFT JOIN builders bldr ON p.builder_id = bldr.builder_id
      LEFT JOIN users bldr_user ON bldr.user_id = bldr_user.user_id
      WHERE 1=1
    `;
    const params = [];

    if (customer_id) {
      query += ' AND p.customer_id = ?';
      params.push(customer_id);
    }

    if (builder_id) {
      query += ' AND p.builder_id = ?';
      params.push(builder_id);
    }

    if (user_id) {
      query += ' AND (cust_user.user_id = ? OR bldr_user.user_id = ?)';
      params.push(user_id, user_id);
    }

    if (status) {
      query += ' AND p.status = ?';
      params.push(status.toUpperCase());
    }

    if (type) {
      query += ' AND p.project_type = ?';
      params.push(type.toUpperCase());
    }

    query += ' ORDER BY p.project_id DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    console.error('List projects error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/projects/:id
router.get('/projects/:id', async (req, res) => {
  try {
    const projectId = req.params.id;
    const [rows] = await pool.query(`
      SELECT p.*,
             cust_user.user_id AS customer_user_id, cust_user.full_name AS customer_name, cust_user.email AS customer_email, cust_user.phone AS customer_phone,
             bldr_user.user_id AS builder_user_id, bldr_user.full_name AS builder_name, bldr_user.phone AS builder_phone
      FROM projects p
      JOIN customers cust ON p.customer_id = cust.customer_id
      JOIN users cust_user ON cust.user_id = cust_user.user_id
      LEFT JOIN builders bldr ON p.builder_id = bldr.builder_id
      LEFT JOIN users bldr_user ON bldr.user_id = bldr_user.user_id
      WHERE p.project_id = ?
    `, [projectId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    // Get requirements
    const [reqs] = await pool.query(`
      SELECT pr.*, c.category_name, c.unit_label
      FROM project_requirements pr
      JOIN categories c ON pr.category_id = c.category_id
      WHERE pr.project_id = ?
      ORDER BY pr.requirement_id ASC
    `, [projectId]);

    const project = rows[0];
    project.requirements = reqs;

    res.json({ success: true, data: project });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/projects
router.post('/projects', requireAuth, async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { project_name, description, project_type, start_date, expected_end_date, status, budget, builder_id } = req.body;

    if (!project_name) {
      return res.status(400).json({ success: false, message: 'Project name is required.' });
    }

    // Ensure customer record for creator
    let customer_id;
    const [custRows] = await pool.query('SELECT customer_id FROM customers WHERE user_id = ?', [userId]);
    if (custRows.length === 0) {
      const [newCust] = await pool.query('INSERT INTO customers (user_id) VALUES (?)', [userId]);
      customer_id = newCust.insertId;
    } else {
      customer_id = custRows[0].customer_id;
    }

    let bldrId = builder_id || null;
    if (bldrId) {
      const [bldrCheck] = await pool.query('SELECT builder_id FROM builders WHERE builder_id = ?', [bldrId]);
      if (bldrCheck.length === 0) bldrId = null;
    }

    const [result] = await pool.query(
      `INSERT INTO projects (customer_id, builder_id, project_name, description, project_type, start_date, expected_end_date, status, budget)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customer_id,
        bldrId,
        project_name.trim(),
        description || null,
        project_type || 'RESIDENTIAL',
        start_date || null,
        expected_end_date || null,
        (status || 'PLANNED').toUpperCase(),
        budget !== undefined && budget !== '' ? parseFloat(budget) : null
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Project created successfully!',
      project_id: result.insertId
    });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/project-requirements
router.get('/project-requirements', async (req, res) => {
  try {
    const { project_id, category_id, status } = req.query;
    let query = `
      SELECT pr.*, c.category_name, c.unit_label, p.project_name, p.project_type, cust_user.full_name AS customer_name
      FROM project_requirements pr
      JOIN projects p ON pr.project_id = p.project_id
      JOIN customers cust ON p.customer_id = cust.customer_id
      JOIN users cust_user ON cust.user_id = cust_user.user_id
      JOIN categories c ON pr.category_id = c.category_id
      WHERE 1=1
    `;
    const params = [];

    if (project_id) {
      query += ' AND pr.project_id = ?';
      params.push(project_id);
    }
    if (category_id) {
      query += ' AND pr.category_id = ?';
      params.push(category_id);
    }
    if (status) {
      query += ' AND pr.status = ?';
      params.push(status.toUpperCase());
    }

    query += ' ORDER BY pr.requirement_id DESC';

    const [rows] = await pool.query(query, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/project-requirements/project/:projectId
router.get('/project-requirements/project/:projectId', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT pr.*, c.category_name, c.unit_label
      FROM project_requirements pr
      JOIN categories c ON pr.category_id = c.category_id
      WHERE pr.project_id = ?
      ORDER BY pr.requirement_id ASC
    `, [req.params.projectId]);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/project-requirements
router.post('/project-requirements', requireAuth, async (req, res) => {
  try {
    const { project_id, category_id, required_quantity, unit, description, status } = req.body;

    if (!project_id || !category_id || required_quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Project ID, Category ID, and Required Quantity are required.'
      });
    }

    const numQty = parseFloat(required_quantity);
    if (isNaN(numQty) || numQty <= 0) {
      return res.status(400).json({ success: false, message: 'Required quantity must be greater than 0.' });
    }

    // Verify project exists and caller owns or is assigned builder on the project
    const [prj] = await pool.query(`
      SELECT p.project_id, cust.user_id AS customer_user_id, b.user_id AS builder_user_id
      FROM projects p
      JOIN customers cust ON p.customer_id = cust.customer_id
      LEFT JOIN builders b ON p.builder_id = b.builder_id
      WHERE p.project_id = ?
    `, [project_id]);
    if (prj.length === 0) return res.status(404).json({ success: false, message: 'Project not found.' });

    const callerId = Number(req.user.user_id);
    if (Number(prj[0].customer_user_id) !== callerId && Number(prj[0].builder_user_id) !== callerId) {
      return res.status(403).json({ success: false, message: 'You are not authorized to add requirements to this project.' });
    }

    // Verify category exists
    const [cat] = await pool.query('SELECT category_id, unit_label FROM categories WHERE category_id = ?', [category_id]);
    if (cat.length === 0) return res.status(404).json({ success: false, message: 'Category not found.' });

    const [result] = await pool.query(
      `INSERT INTO project_requirements (project_id, category_id, required_quantity, unit, description, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        project_id,
        category_id,
        numQty,
        unit || cat[0].unit_label || 'Piece',
        description || null,
        (status || 'PENDING').toUpperCase()
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Material requirement added to project!',
      requirement_id: result.insertId
    });
  } catch (err) {
    console.error('Add requirement error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
