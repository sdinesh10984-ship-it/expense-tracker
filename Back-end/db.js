require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');

mongoose.set('bufferCommands', false); // fail fast if the database isn't connected

let pending = null; // cached so serverless cold starts connect once per instance
function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!process.env.MONGODB_URI) return Promise.reject(new Error('MONGODB_URI is not set (add it to Back-end/.env or Vercel settings)'));
  if (!pending) {
    pending = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .then(() => Promise.all([User.init(), Transaction.init()])) // make sure indexes exist
      .catch(e => { pending = null; throw e; });
  }
  return pending;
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
