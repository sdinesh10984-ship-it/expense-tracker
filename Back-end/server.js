require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const db = require('./db');

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the frontend from the same origin (so cookies just work)
app.use(express.static(path.join(__dirname, '..', 'Front-end')));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body.' });
  console.error(err);
  res.status(500).json({ error: 'Server error. Please try again.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Penny Pot running at http://localhost:${PORT}`);
  try { await db.query('SELECT 1'); console.log('MySQL connected'); }
  catch (e) { console.error('MySQL connection failed:', e.message, '\n→ Check backend/.env and that database.sql has been run.'); }
});
