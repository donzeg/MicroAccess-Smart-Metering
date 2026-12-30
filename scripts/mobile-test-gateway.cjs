// Private Android preview. Only the customer endpoints used by this build are forwarded.
const { readFileSync, createReadStream, statSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');
const https = require('node:https');
const http = require('node:http');

const directory = join(homedir(), '.config', 'msm-mobile');
const routes = new Set([
  'GET /availability', 'GET /branding', 'GET /logo', 'GET /account',
  'GET /meter-overview', 'GET /orders', 'GET /cases', 'GET /inbox/unread', 'GET /inbox',
  'POST /cases', 'POST /inbox/read', 'POST /email/request', 'POST /mobile/verify',
  'POST /mobile/refresh', 'POST /mobile/sign-out'
]);
const prefix = '/api/v1/customer-portal';
const server = https.createServer({
  key: readFileSync(join(directory, 'server.key')),
  cert: readFileSync(join(directory, 'server.crt')),
  minVersion: 'TLSv1.2'
}, (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const path = req.url.split('?')[0];
  const route = path.slice(prefix.length);
  const usage = req.method === 'GET' && /^\/meters\/[A-Z0-9-]{4,32}\/activity$/.test(route);
  const conversation = (req.method === 'GET' || req.method === 'POST') &&
    /^\/cases\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(route);
  if (!path.startsWith(prefix + '/') || (!usage && !conversation && !routes.has(req.method + ' ' + route))) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'This request is unavailable in the mobile preview.' }));
    return;
  }
  const headers = { accept: 'application/json' };
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (req.method === 'POST') headers['content-type'] = 'application/json';
  const upstream = http.request({
    host: '127.0.0.1', port: 3000, method: req.method, path: req.url, headers, timeout: 20000
  }, response => {
    res.statusCode = response.statusCode;
    for (const name of ['content-type', 'retry-after']) {
      if (response.headers[name]) res.setHeader(name, response.headers[name]);
    }
    response.pipe(res);
  });
  upstream.on('timeout', () => upstream.destroy());
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(503);
    res.end();
  });
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
});
const tailnetAddress = '100.112.217.3';
server.listen(8443, tailnetAddress);

// The phone browser can download the signed preview over Tailscale without
// importing the app's private test certificate. This listener serves one file.
const filename = 'MicroAccess-Android-Preview.apk';
const apk = join(directory, filename);
http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method) || req.url !== '/' + filename) {
    res.writeHead(404).end();
    return;
  }
  const info = statSync(apk, { throwIfNoEntry: false });
  if (!info?.isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Length': info.size,
    'Content-Disposition': 'attachment; filename="' + filename + '"',
    'Cache-Control': 'private, no-store'
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(apk).on('error', () => res.destroy()).pipe(res);
}).listen(8445, tailnetAddress);
