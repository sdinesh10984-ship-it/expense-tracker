const router = require('express').Router();
const { mongoose, Transaction } = require('../db');
router.use(require('./auth').requireAuth);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const money = n => Math.round((n || 0) * 100) / 100;
const dto = t => ({ id: String(t._id), type: t.type, amount: t.amount, category: t.category, note: t.note, date: t.date });
const validId = id => mongoose.isValidObjectId(id);
const nowMonth = () => new Date().toISOString().slice(0, 7);

function clean(b) {
  const type = b.type, amount = Number(b.amount), category = String(b.category || '').trim();
  const date = String(b.date || ''), note = String(b.note || '').trim().slice(0, 80);
  if (!['income', 'expense'].includes(type)) return { error: 'Choose income or expense.' };
  if (!(amount > 0) || amount > 1e9) return { error: 'Enter an amount greater than zero.' };
  if (!category || category.length > 50) return { error: 'Choose a category.' };
  const d = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(d) || d.toISOString().slice(0, 10) !== date) return { error: 'Enter a valid date.' };
  return { v: { type, amount: money(amount), category, note, date } };
}

// GET /api/transactions?type=&category=&month=YYYY-MM&q=
router.get('/', async (req, res) => {
  const { type, category, month, q } = req.query;
  const f = { user: req.userId };
  if (type === 'income' || type === 'expense') f.type = type;
  if (category) f.category = String(category);
  if (month && MONTH.test(month)) f.date = new RegExp('^' + month);
  if (q) f.note = new RegExp(String(q).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const rows = await Transaction.find(f).sort({ date: -1, _id: -1 }).limit(2000).lean();
  res.json({ transactions: rows.map(dto) });
});

// GET /api/transactions/summary?month=YYYY-MM  (dashboard + reports)
router.get('/summary', async (req, res) => {
  const month = MONTH.test(req.query.month) ? req.query.month : nowMonth();
  const user = new mongoose.Types.ObjectId(req.userId);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 - 5, 1)).toISOString().slice(0, 7);

  const byType = match => Transaction.aggregate([{ $match: match }, { $group: { _id: '$type', total: { $sum: '$amount' } } }]);
  const fold = rows => ({ income: money(rows.find(r => r._id === 'income')?.total), expense: money(rows.find(r => r._id === 'expense')?.total) });

  const [overall, thisMonth, categories, recent, monthly] = await Promise.all([
    byType({ user }),
    byType({ user, date: new RegExp('^' + month) }),
    Transaction.aggregate([
      { $match: { user, type: 'expense', date: new RegExp('^' + month) } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]),
    Transaction.find({ user }).sort({ date: -1, _id: -1 }).limit(5).lean(),
    Transaction.aggregate([
      { $match: { user, date: { $gte: first + '-01', $lte: month + '-31' } } },
      { $group: {
          _id: { $substrCP: ['$date', 0, 7] },
          income:  { $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0] } },
          expense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0] } } } },
      { $sort: { _id: 1 } }
    ])
  ]);

  res.json({
    month,
    overall: fold(overall),
    thisMonth: fold(thisMonth),
    categories: categories.map(c => ({ category: c._id, total: money(c.total) })),
    recent: recent.map(dto),
    monthly: monthly.map(x => ({ month: x._id, income: money(x.income), expense: money(x.expense) }))
  });
});

router.get('/:id', async (req, res) => {
  const t = validId(req.params.id) && await Transaction.findOne({ _id: req.params.id, user: req.userId }).lean();
  t ? res.json({ transaction: dto(t) }) : res.status(404).json({ error: 'Transaction not found.' });
});

router.post('/', async (req, res) => {
  const c = clean(req.body); if (c.error) return res.status(400).json({ error: c.error });
  const t = await Transaction.create({ ...c.v, user: req.userId });
  res.status(201).json({ id: String(t._id) });
});

router.put('/:id', async (req, res) => {
  const c = clean(req.body); if (c.error) return res.status(400).json({ error: c.error });
  const t = validId(req.params.id) && await Transaction.findOneAndUpdate({ _id: req.params.id, user: req.userId }, c.v);
  t ? res.json({ ok: true }) : res.status(404).json({ error: 'Transaction not found.' });
});

router.delete('/:id', async (req, res) => {
  const r = validId(req.params.id) && await Transaction.deleteOne({ _id: req.params.id, user: req.userId });
  r && r.deletedCount ? res.json({ ok: true }) : res.status(404).json({ error: 'Transaction not found.' });
});

module.exports = router;
