const router = require('express').Router();
const db = require('../db');
router.use(require('./auth').requireAuth);

const COLS = 'id, type, amount, category, note, txn_date AS date';
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function clean(b) {
  const type = b.type, amount = Number(b.amount), category = String(b.category || '').trim();
  const date = String(b.date || ''), note = String(b.note || '').trim().slice(0, 80);
  if (!['income', 'expense'].includes(type)) return { error: 'Choose income or expense.' };
  if (!(amount > 0) || amount > 1e9) return { error: 'Enter an amount greater than zero.' };
  if (!category || category.length > 50) return { error: 'Choose a category.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) return { error: 'Enter a valid date.' };
  return { v: [type, Math.round(amount * 100) / 100, category, note, date] };
}

// GET /api/transactions?type=&category=&month=YYYY-MM&q=
router.get('/', async (req, res) => {
  const { type, category, month, q } = req.query;
  let sql = `SELECT ${COLS} FROM transactions WHERE user_id = ?`;
  const p = [req.userId];
  if (type === 'income' || type === 'expense') { sql += ' AND type = ?'; p.push(type); }
  if (category) { sql += ' AND category = ?'; p.push(String(category)); }
  if (month && MONTH.test(month)) { sql += " AND DATE_FORMAT(txn_date,'%Y-%m') = ?"; p.push(month); }
  if (q) { sql += ' AND note LIKE ?'; p.push('%' + String(q).slice(0, 80) + '%'); }
  const [rows] = await db.execute(sql + ' ORDER BY txn_date DESC, id DESC LIMIT 2000', p);
  res.json({ transactions: rows });
});

// GET /api/transactions/summary?month=YYYY-MM  (dashboard + reports)
router.get('/summary', async (req, res) => {
  const month = MONTH.test(req.query.month) ? req.query.month : new Date().toISOString().slice(0, 7);
  const u = req.userId, sum = t => `COALESCE(SUM(CASE WHEN type='${t}' THEN amount END),0)`;
  const [[overall]] = await db.execute(`SELECT ${sum('income')} AS income, ${sum('expense')} AS expense FROM transactions WHERE user_id = ?`, [u]);
  const [[mon]] = await db.execute(`SELECT ${sum('income')} AS income, ${sum('expense')} AS expense FROM transactions WHERE user_id = ? AND DATE_FORMAT(txn_date,'%Y-%m') = ?`, [u, month]);
  const [categories] = await db.execute(`SELECT category, SUM(amount) AS total FROM transactions WHERE user_id = ? AND type='expense' AND DATE_FORMAT(txn_date,'%Y-%m') = ? GROUP BY category ORDER BY total DESC`, [u, month]);
  const [recent] = await db.execute(`SELECT ${COLS} FROM transactions WHERE user_id = ? ORDER BY txn_date DESC, id DESC LIMIT 5`, [u]);
  const [monthly] = await db.execute(`SELECT DATE_FORMAT(txn_date,'%Y-%m') AS month, ${sum('income')} AS income, ${sum('expense')} AS expense FROM transactions WHERE user_id = ? AND txn_date >= DATE_SUB(STR_TO_DATE(CONCAT(?, '-01'),'%Y-%m-%d'), INTERVAL 5 MONTH) AND txn_date < DATE_ADD(STR_TO_DATE(CONCAT(?, '-01'),'%Y-%m-%d'), INTERVAL 1 MONTH) GROUP BY month ORDER BY month`, [u, month, month]);
  res.json({ month, overall: overall, thisMonth: mon, categories, recent, monthly });
});

router.get('/:id', async (req, res) => {
  const [rows] = await db.execute(`SELECT ${COLS} FROM transactions WHERE id = ? AND user_id = ?`, [req.params.id, req.userId]);
  rows[0] ? res.json({ transaction: rows[0] }) : res.status(404).json({ error: 'Transaction not found.' });
});

router.post('/', async (req, res) => {
  const c = clean(req.body); if (c.error) return res.status(400).json({ error: c.error });
  const [r] = await db.execute('INSERT INTO transactions (user_id, type, amount, category, note, txn_date) VALUES (?,?,?,?,?,?)', [req.userId, ...c.v]);
  res.status(201).json({ id: r.insertId });
});

router.put('/:id', async (req, res) => {
  const c = clean(req.body); if (c.error) return res.status(400).json({ error: c.error });
  const [r] = await db.execute('UPDATE transactions SET type=?, amount=?, category=?, note=?, txn_date=? WHERE id=? AND user_id=?', [...c.v, req.params.id, req.userId]);
  r.affectedRows ? res.json({ ok: true }) : res.status(404).json({ error: 'Transaction not found.' });
});

router.delete('/:id', async (req, res) => {
  const [r] = await db.execute('DELETE FROM transactions WHERE id = ? AND user_id = ?', [req.params.id, req.userId]);
  r.affectedRows ? res.json({ ok: true }) : res.status(404).json({ error: 'Transaction not found.' });
});

module.exports = router;
