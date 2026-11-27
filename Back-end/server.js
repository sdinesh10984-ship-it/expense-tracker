require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { connect } = require('./db');

const app = express();
app.set('trust proxy', 1); // behind Render/Railway proxy
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the frontend (works with either folder name; Linux is case-sensitive)
const web = ['Front-end', 'frontend'].map(d => path.join(__dirname, '..', d)).find(fs.existsSync);
if (web) app.use(express.static(web)); else console.warn('Frontend folder not found next to Back-end.');

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request body.' });
  console.error(err);
  res.status(500).json({ error: 'Server error. Please try again.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Penny Pot running at http://localhost:${PORT}`);
  try { await connect(); console.log('MongoDB connected'); }
  catch (e) { console.error('MongoDB connection failed:', e.message, '\n→ Check MONGODB_URI in Back-end/.env (and Atlas Network Access).'); }
});
