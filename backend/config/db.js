const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'construction_surplus',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0,
  dateStrings: true
};

const pool = mysql.createPool(dbConfig);

pool.verifyConnection = async () => {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    return true;
  } finally {
    connection.release();
  }
};

// Test connection on startup
(async () => {
  try {
    await pool.verifyConnection();
    console.log(`[MySQL] Connected successfully to database: ${dbConfig.database} (${dbConfig.host}:${dbConfig.port})`);
  } catch (err) {
    console.error('[MySQL] Database connection failed:', err.message);
  }
})();

module.exports = pool;
