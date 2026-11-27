require('dotenv').config();
const mongoose = require('mongoose');

mongoose.set('bufferCommands', false); // fail fast if the database isn't connected

async function connect() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set (add it to Back-end/.env)');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Transaction.init()]); // make sure indexes exist
}

const User = mongoose.model('User', new mongoose.Schema({
  name:         { type: String, required: true, trim: true, maxlength: 100 },
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 150 },
  passwordHash: { type: String, required: true },
  createdAt:    { type: Date, default: Date.now }
}));

const txSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type:     { type: String, enum: ['income', 'expense'], required: true },
  amount:   { type: Number, required: true, min: 0.01 },
  category: { type: String, required: true, trim: true, maxlength: 50 },
  note:     { type: String, default: '', trim: true, maxlength: 80 },
  date:     { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // 'YYYY-MM-DD'
  createdAt:{ type: Date, default: Date.now }
});
txSchema.index({ user: 1, date: -1 });
const Transaction = mongoose.model('Transaction', txSchema);

module.exports = { connect, mongoose, User, Transaction };
