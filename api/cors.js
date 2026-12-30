// cors.js — decides which websites may call this API from a browser.
//
// CORS_ORIGINS is a comma-separated allowlist. Tools like curl ignore CORS,
// so this is not a login system — that's what auth.js is for.

const allowed = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

module.exports = function cors(req, res, next) {
  res.vary('Origin'); // the response differs per site, so caches must not mix them up

  const origin = req.get('Origin');
  if (origin && allowed.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Expose-Headers', 'X-Served-By');
  }

  // Before some requests the browser sends an OPTIONS "preflight" to ask permission.
  // It never carries the API key, so answer it here, before auth runs.
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
};
