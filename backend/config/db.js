const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'Scott@123',
  database: process.env.DB_NAME || 'construction_surplus',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  dateStrings: true
});

// Test connection on startup
(async () => {
  try {
    const connection = await pool.getConnection();
    console.log('[MySQL] Connected successfully to database: construction_surplus');
    connection.release();
  } catch (err) {
    console.error('[MySQL] Database connection failed:', err.message);
  }
})();

module.exports = pool;
