const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging in development
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Import route modules
const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');
const masterRoutes = require('./routes/master.routes');
const rolesRoutes = require('./routes/roles.routes');
const materialsRoutes = require('./routes/materials.routes');
const offersRoutes = require('./routes/offers.routes');
const projectsRoutes = require('./routes/projects.routes');
const ordersRoutes = require('./routes/orders.routes');
const reviewsRoutes = require('./routes/reviews.routes');
const trustRoutes = require('./routes/trust.routes');
const messagesRoutes = require('./routes/messages.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const floorplanRoutes = require('./routes/floorplan.routes');
const locationsRoutes = require('./routes/locations.routes');
const nearbyMaterialsRoutes = require('./routes/materials.nearby.routes');

// Mount routes (supporting both /api/auth/* and /api/* directly as requested)
app.use('/api', authRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', usersRoutes);
app.use('/api', masterRoutes);
app.use('/api', rolesRoutes);
app.use('/api', materialsRoutes);
app.use('/api', offersRoutes);
app.use('/api', projectsRoutes);
app.use('/api', ordersRoutes);
app.use('/api', reviewsRoutes);
app.use('/api', trustRoutes);
app.use('/api', messagesRoutes);
app.use('/api', dashboardRoutes);
app.use('/api', floorplanRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'Construction Surplus Marketplace',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Serve frontend static files
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

// Fallback for API 404
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: `Endpoint ${req.originalUrl} not found.` });
});

// Fallback for SPA/browser navigation
app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` Construction Surplus Marketplace API Server Running `);
  console.log(` Local URL: http://localhost:${PORT}                `);
  console.log(` Database:  construction_surplus (MySQL)            `);
  console.log(`====================================================`);
});
