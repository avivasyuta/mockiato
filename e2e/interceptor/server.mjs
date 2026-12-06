// Deterministic local backend for the interceptor e2e suite.
//
// Serves the repo root as static files (so test pages live next to the specs) and a
// handful of /api/* endpoints whose responses the specs can assert on exactly. Requests
// that a mock does NOT catch land here, so "the request reached the real server" is always
// observable (every API response carries `x-served-by: e2e-server`).
//
// The server is reachable both as http://localhost:PORT and http://127.0.0.1:PORT, which the
// specs use as two different origins to exercise cross-origin requests.
import { createReadStream, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const PORT = Number(process.env.E2E_SERVER_PORT ?? 3100);
const ROOT = process.cwd();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const corsHeaders = (req) => ({
  'access-control-allow-origin': req.headers.origin ?? '*',
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
  'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*',
  'access-control-expose-headers': 'x-served-by, x-custom-header, content-type, content-length',
});

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

const sendJson = (req, res, status, payload, extraHeaders = {}) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...corsHeaders(req),
    'content-type': 'application/json; charset=utf-8',
    'x-served-by': 'e2e-server',
    ...extraHeaders,
  });
  res.end(body);
};

const handleApi = async (req, res, url) => {
  const body = await readBody(req);

  // Echoes back everything the server received, so specs can assert on the request the page
  // actually sent: method, headers (e.g. ones added by header profiles) and body bytes.
  if (url.pathname.startsWith('/api/echo')) {
    sendJson(req, res, 200, {
      method: req.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      headers: req.headers,
      body: body.toString('utf8'),
      bodyBase64: body.toString('base64'),
      bodyLength: body.length,
    });
    return;
  }

  // /api/status/418 -> responds with that status code.
  const statusMatch = url.pathname.match(/^\/api\/status\/(\d{3})$/);
  if (statusMatch) {
    const status = Number(statusMatch[1]);
    if (status === 204 || status === 304) {
      res.writeHead(status, { ...corsHeaders(req), 'x-served-by': 'e2e-server' });
      res.end();
      return;
    }
    sendJson(req, res, status, { status });
    return;
  }

  // Raw bytes 0..255, to check binary bodies survive the interceptor untouched.
  if (url.pathname === '/api/binary') {
    const bytes = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
    res.writeHead(200, {
      ...corsHeaders(req),
      'content-type': 'application/octet-stream',
      'content-length': String(bytes.length),
      'x-served-by': 'e2e-server',
    });
    res.end(bytes);
    return;
  }

  if (url.pathname === '/api/slow') {
    const ms = Number(url.searchParams.get('ms') ?? 500);
    setTimeout(() => sendJson(req, res, 200, { slow: true, ms }), ms);
    return;
  }

  if (url.pathname === '/api/redirect') {
    res.writeHead(302, { ...corsHeaders(req), location: '/api/echo/redirected', 'x-served-by': 'e2e-server' });
    res.end();
    return;
  }

  if (url.pathname === '/api/text') {
    res.writeHead(200, {
      ...corsHeaders(req),
      'content-type': 'text/plain; charset=utf-8',
      'x-served-by': 'e2e-server',
      'x-custom-header': 'from-server',
    });
    res.end('plain text from server');
    return;
  }

  sendJson(req, res, 404, { error: 'not found', path: url.pathname });
};

const handleStatic = (req, res, url) => {
  const filePath = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end();
    return;
  }

  try {
    const stat = statSync(filePath);
    if (!stat.isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }

  if (url.pathname === '/health') {
    res.writeHead(200);
    res.end('ok');
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((err) => {
      res.writeHead(500);
      res.end(String(err));
    });
    return;
  }

  handleStatic(req, res, url);
});

// Listen on all loopback names so both localhost and 127.0.0.1 resolve to this server.
server.listen(PORT, () => {
  console.log(`e2e server listening on http://localhost:${PORT}`);
});
