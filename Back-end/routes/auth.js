const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const db = require('../db');

if (!process.env.JWT_SECRET) console.warn('JWT_SECRET not set — using a temporary one; logins reset on restart.');
const SECRET = process.env.JWT_SECRET || require('crypto').randomBytes(32).toString('hex');
const COOKIE = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 };
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { error: 'Too many attempts. Try again in a few minutes.' } });

const sign = (res, id) => res.cookie('token', jwt.sign({ id }, SECRET, { expiresIn: '7d' }), COOKIE);

function requireAuth(req, res, next) {
  try { req.userId = jwt.verify(req.cookies.token, SECRET).id; next(); }
  catch { res.status(401).json({ error: 'Please log in.' }); }
}

router.post('/register', limiter, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || name.length > 100) return res.status(400).json({ error: 'Enter your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < 6 || password.length > 72) return res.status(400).json({ error: 'Password must be 6–72 characters.' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.execute('INSERT INTO users (name, email, password_hash) VALUES (?,?,?)', [name, email, hash]);
    sign(res, r.insertId);
    res.status(201).json({ user: { name, email } });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That email already has an account. Try logging in instead.' });
    throw e;
  }
});

router.post('/login', limiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const [rows] = await db.execute('SELECT id, name, email, password_hash FROM users WHERE email = ?', [email]);
  const u = rows[0];
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password_hash)))
    return res.status(401).json({ error: 'Email or password is incorrect. Check both and try again.' });
  sign(res, u.id);
  res.json({ user: { name: u.name, email: u.email } });
});

router.get('/me', requireAuth, async (req, res) => {
  const [rows] = await db.execute('SELECT name, email FROM users WHERE id = ?', [req.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'Please log in.' });
  res.json({ user: rows[0] });
});

router.post('/logout', (req, res) => { res.clearCookie('token', COOKIE); res.json({ ok: true }); });

module.exports = router;
module.exports.requireAuth = requireAuth;
