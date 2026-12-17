// dev.mjs: run the Worker locally with plain Node 22 (no npm, no wrangler) for testing.
//   node worker/dev.mjs [port=8787]
// Secrets: RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET from the repo-root .env (TEST keys only: refuses live keys).
// TOKEN_SECRET + RAZORPAY_WEBHOOK_SECRET: random per run unless set in the environment. KV: in memory.
// Never prints secrets. Country (Cloudflare's request.cf.country): header X-Dev-Country, else env DEV_COUNTRY, else IN.

import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import worker from './src/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const port = +(process.argv[2] || 8787);
const dotenv = {};
const envFile = join(here, '..', '.env');
if (existsSync(envFile)) for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*[=:]\s*(.*?)\s*$/.exec(line);   // NAME=value or NAME: value
  if (m) dotenv[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const pick = k => process.env[k] || dotenv[k] || '';
const env = {
  RAZORPAY_KEY_ID: pick('RAZORPAY_KEY_ID'),
  RAZORPAY_KEY_SECRET: pick('RAZORPAY_KEY_SECRET'),
  TOKEN_SECRET: pick('TOKEN_SECRET') || randomBytes(32).toString('hex'),
  RAZORPAY_WEBHOOK_SECRET: pick('RAZORPAY_WEBHOOK_SECRET') || randomBytes(32).toString('hex'),
  USD_CHARGE: process.env.USD_CHARGE || 'on',   // as wrangler.toml [vars]
};
if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) { console.error('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing in .env'); process.exit(1); }
if (!env.RAZORPAY_KEY_ID.startsWith('rzp_test_')) { console.error('dev.mjs only runs with Razorpay TEST keys (rzp_test_…)'); process.exit(1); }

// in-memory KV with the Workers KV API subset we use
const store = new Map();
env.ORDERS = {
  async get(k) { return store.has(k) ? store.get(k) : null; },
  async put(k, v) { store.set(k, String(v)); },
};
export { env, store };

const server = createServer(async (nreq, nres) => {
  const chunks = [];
  for await (const c of nreq) chunks.push(c);
  const body = Buffer.concat(chunks);
  const req = new Request(`http://localhost:${port}${nreq.url}`, {
    method: nreq.method, headers: nreq.headers, body: ['GET', 'HEAD'].includes(nreq.method) ? undefined : body,
  });
  // Cloudflare's request.cf.country, simulated locally: header X-Dev-Country (default IN). Only this dev server reads it.
  Object.defineProperty(req, 'cf', { value: { country: String(nreq.headers['x-dev-country'] || process.env.DEV_COUNTRY || 'IN').toUpperCase() } });
  const res = await worker.fetch(req, env);
  nres.writeHead(res.status, Object.fromEntries(res.headers));
  nres.end(Buffer.from(await res.arrayBuffer()));
});
server.listen(port, () => console.log(`vibequiz-pay (local, TEST mode) on http://localhost:${port}`));
