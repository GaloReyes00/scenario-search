// proxy.js — the control plane. Plain Node, no dependencies.
//
// It does two jobs:
//   1. Health-checks every backend API instance every 3 seconds.
//   2. Routes each incoming request to the next healthy instance (round-robin).
//
// Clients only ever talk to http://localhost:3000 — they never need to know
// how many API instances exist or which ports they're on.

const http = require('http');

const PORT = 3000;

// The "registry": every API instance the control plane knows about.
// Add a third entry and run PORT=4003 node --env-file=.env api/server.js to scale out.
const BACKENDS = [
  { host: 'localhost', port: 4001, healthy: false },
  { host: 'localhost', port: 4002, healthy: false },
];

let cursor = 0; // where round-robin left off

// ---- Health checking ----
function checkHealth() {
  for (const backend of BACKENDS) {
    const req = http.get(
      { host: backend.host, port: backend.port, path: '/health', timeout: 2000 },
      res => {
        const wasHealthy = backend.healthy;
        backend.healthy = res.statusCode === 200;
        if (!wasHealthy && backend.healthy) console.log(`[health] api-${backend.port} is UP`);
        res.resume(); // discard body
      }
    );
    const markDown = () => {
      if (backend.healthy) console.log(`[health] api-${backend.port} is DOWN`);
      backend.healthy = false;
    };
    req.on('error', markDown);
    req.on('timeout', () => { req.destroy(); markDown(); });
  }
}
checkHealth();
setInterval(checkHealth, 3000);

// ---- Round-robin selection ----
function nextBackend() {
  for (let i = 0; i < BACKENDS.length; i++) {
    const backend = BACKENDS[(cursor + i) % BACKENDS.length];
    if (backend.healthy) {
      cursor = (cursor + i + 1) % BACKENDS.length; // start after this one next time
      return backend;
    }
  }
  return null; // nothing healthy
}

// ---- The proxy itself ----
const server = http.createServer((clientReq, clientRes) => {
  const backend = nextBackend();
  if (!backend) {
    clientRes.writeHead(503, { 'Content-Type': 'application/json' });
    return clientRes.end(JSON.stringify({ error: 'no healthy backends' }));
  }

  console.log(`${clientReq.method} ${clientReq.url}  ->  api-${backend.port}`);

  // Re-issue the client's request against the chosen backend...
  const proxyReq = http.request(
    {
      host: backend.host,
      port: backend.port,
      path: clientReq.url,
      method: clientReq.method,
      headers: clientReq.headers,
    },
    proxyRes => {
      // ...and stream the backend's response straight back to the client.
      clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(clientRes);
    }
  );

  proxyReq.on('error', () => {
    backend.healthy = false; // don't wait for the next health check
    clientRes.writeHead(502, { 'Content-Type': 'application/json' });
    clientRes.end(JSON.stringify({ error: `api-${backend.port} failed mid-request` }));
  });

  clientReq.pipe(proxyReq); // stream any request body through
});

server.listen(PORT, () => {
  console.log(`Control plane on http://localhost:${PORT}  ->  backends: ${BACKENDS.map(b => b.port).join(', ')}`);
});
