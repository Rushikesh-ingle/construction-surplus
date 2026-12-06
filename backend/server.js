const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(` Construction Surplus Marketplace API Server Running `);
  console.log(` Local URL: http://localhost:${PORT}                `);
  console.log(` Database:  ${process.env.DB_NAME || 'construction_surplus'} (MySQL)`);
  console.log(`====================================================`);
});
