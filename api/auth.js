// auth.js — requires "Authorization: Bearer <API_KEY>" on protected routes.

const crypto = require('crypto');

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  // Refuse to start rather than silently run with no protection
  console.error('API_KEY is not set. See "Setup" in README.md.');
  process.exit(1);
}

const hash = value => crypto.createHash('sha256').update(value).digest();
const expected = hash(API_KEY);

module.exports = function requireApiKey(req, res, next) {
  const [, key = ''] = (req.get('Authorization') || '').match(/^Bearer (.+)$/i) || [];

  // Constant-time compare, so response timing doesn't leak how close a guess was
  if (crypto.timingSafeEqual(hash(key), expected)) return next();

  res.set('WWW-Authenticate', 'Bearer');
  res.status(401).json({ error: 'missing or invalid API key' });
};
