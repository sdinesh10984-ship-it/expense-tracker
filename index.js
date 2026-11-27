// Vercel entry point — exports the Express app (Vercel runs it as a serverless function).
require('express'); // lets Vercel detect this as an Express project
module.exports = require('./Back-end/server');
