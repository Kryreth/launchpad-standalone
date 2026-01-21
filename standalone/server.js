#!/usr/bin/env node
/*
  LaunchPad standalone tester
  - Serves standalone/public UI
  - Serves /manifest.json from ../launchpad/manifest.json

  Run: node standalone/server.js
*/

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT ? Number(process.env.PORT) : 5177;
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');
const MANIFEST_PATH = path.join(ROOT, 'launchpad', 'manifest.json');

function send(res, code, body, headers = {}) {
  res.writeHead(code, { 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html': return 'text/html; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.js': return 'text/javascript; charset=utf-8';
    case '.png': return 'image/png';
    case '.json': return 'application/json; charset=utf-8';
    default: return 'application/octet-stream';
  }
}

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (url.pathname === '/manifest.json') {
      if (!fs.existsSync(MANIFEST_PATH)) {
        return send(res, 404, JSON.stringify({ error: 'manifest.json not found' }), { 'Content-Type': 'application/json; charset=utf-8' });
      }
      const data = fs.readFileSync(MANIFEST_PATH);
      return send(res, 200, data, { 'Content-Type': 'application/json; charset=utf-8' });
    }

    // default route
    let rel = url.pathname === '/' ? '/index.html' : url.pathname;
    // prevent path traversal
    rel = rel.replace(/\\/g, '/');
    if (rel.includes('..')) return send(res, 400, 'bad request');

    const filePath = path.join(PUBLIC_DIR, rel);
    if (!filePath.startsWith(PUBLIC_DIR)) return send(res, 400, 'bad request');

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      return send(res, 404, 'not found');
    }

    const data = fs.readFileSync(filePath);
    return send(res, 200, data, { 'Content-Type': contentType(filePath) });
  } catch (err) {
    return send(res, 500, 'server error');
  }
});

server.listen(PORT, () => {
  console.log(`LaunchPad tester running on http://localhost:${PORT}`);
});
