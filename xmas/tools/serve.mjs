// serve.mjs: static file server for the local browser tests (Node, no packages). On Windows the Python
// http.server randomly refused connections when a fresh browser opened ~15 module requests at once
// (net::ERR_CONNECTION_REFUSED), which made pages look broken on their first load in tests.
//   node xmas/tools/serve.mjs 8765 dist [host]      (host 0.0.0.0: reachable from a phone on the same Wi-Fi / hotspot)
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname, resolve } from 'node:path';

const port = +(process.argv[2] || 8765), root = resolve(process.argv[3] || '.'), host = process.argv[4] || '127.0.0.1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.ics': 'text/calendar' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(root, p)); if (!f.startsWith(root)) { res.writeHead(403).end(); return; }
  let st; try { st = statSync(f); if (st.isDirectory()) { res.writeHead(301, { Location: p + '/' }).end(); return; } } catch (e) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
  createReadStream(f).pipe(res);
});
server.listen(port, host, 1024, () => console.log(`serving ${root} on http://${host}:${port}`));
