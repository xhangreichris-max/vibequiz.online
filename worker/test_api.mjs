// test_api.mjs: server-side checks of the vibequiz-pay Worker (TEST mode), against `node worker/dev.mjs`.
//   RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/dev.mjs 8787     (in another terminal)
//   RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/test_api.mjs [http://localhost:8787]
// Reads RAZORPAY_KEY_SECRET from .env only to build a correctly SIGNED but UNPAID verify call. Prints no secrets.

import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { join, dirname } from 'node:path';
import { PRICES } from './src/prices.js';
import { fileURLToPath } from 'node:url';

const API = process.argv[2] || 'http://localhost:8787';
const here = dirname(fileURLToPath(import.meta.url));
const env = {};
for (const line of readFileSync(join(here, '..', '.env'), 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*[=:]\s*(.*?)\s*$/.exec(line); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const WH = process.env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET;   // the deployed Worker: the value in .env
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
async function post(path, body, headers = {}) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://vibequiz.online', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  let d = null; const t = await r.text(); try { d = JSON.parse(t); } catch (e) { d = t; }
  return { status: r.status, d, h: r.headers };
}

// 1) order: the price comes from the server, not from the browser
const o = await post('/order', { plan: 'pro', card: '123456', amount: 100 });
check(o.status === 200 && o.d.amount === PRICES.INR.pro && /^order_/.test(o.d.order_id) && /^rzp_test_/.test(o.d.key_id), `Pro order: ₹${o.d.amount / 100} (browser asked for ₹1), ${o.d.order_id}, test key id only`);
check(!JSON.stringify(o.d).includes(env.RAZORPAY_KEY_SECRET), 'the key secret is not in the /order response');
const f = await post('/order', { plan: 'family', card: '123456' });
check(f.status === 200 && f.d.amount === PRICES.INR.family, `Family order: ₹${f.d.amount / 100}`);
check((await post('/order', { plan: 'gold', card: '1' })).status === 400, 'unknown plan → 400');
check((await post('/order', { plan: 'pro', card: 'x<script>' })).status === 400, 'bad card id → 400');

// 2) verify: a fake signature never unlocks anything
const fake = await post('/verify', { razorpay_order_id: o.d.order_id, razorpay_payment_id: 'pay_FAKE1234567890', razorpay_signature: 'a'.repeat(64) });
check(fake.status === 400 && fake.d.error === 'signature mismatch' && !fake.d.token, `fake signature → ${fake.status} "${fake.d.error}", no token`);
const badShape = await post('/verify', { razorpay_order_id: o.d.order_id, razorpay_payment_id: 'pay_x', razorpay_signature: 'nope' });
check(badShape.status === 400 && !badShape.d.token, 'malformed verify → 400, no token');
// a CORRECT signature for a payment that never happened: the Worker asks Razorpay and refuses
const pid = 'pay_NOTREAL12345678';
const sig = createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${o.d.order_id}|${pid}`).digest('hex');
const unpaid = await post('/verify', { razorpay_order_id: o.d.order_id, razorpay_payment_id: pid, razorpay_signature: sig });
check(unpaid.status === 400 && !unpaid.d.token, `valid signature but no real payment → ${unpaid.status} "${unpaid.d.error}", no token`);

// 3) claim / restore with forged data
const forged = Buffer.from(JSON.stringify({ v: 1, t: 'family', n: 10, oid: f.d.order_id, exp: 4102444800 })).toString('base64url') + '.' + 'x'.repeat(43);
check((await post('/claim', { token: forged, card: '42' })).status === 400, 'forged Family Pack token → 400');
check((await post('/restore', { payment_id: 'pay_DOESNOTEXIST1' })).status === 404, 'restore an unknown payment id → 404');
check((await post('/restore', { payment_id: 'hello' })).status === 400, 'restore with a non-payment id → 400');

// 4) webhook: only Razorpay's signature counts
const ev = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_WEBHOOKTEST0001', order_id: o.d.order_id, amount: 100, currency: 'INR' } } } });
check((await post('/webhook', ev, { 'X-Razorpay-Signature': 'b'.repeat(64) })).status === 400, 'webhook with a bad signature → 400');
if (WH) {
  const good = createHmac('sha256', WH).update(ev).digest('hex');
  const w = await post('/webhook', ev, { 'X-Razorpay-Signature': good });
  check(w.status === 200 && w.d === 'amount or currency mismatch', `signed webhook with the wrong amount → ignored ("${w.d}")`);
  check((await post('/restore', { payment_id: 'pay_WEBHOOKTEST0001' })).status === 404, '…and nothing was unlocked by it');
}

// 5) CORS
const corsOk = await fetch(API + '/order', { method: 'OPTIONS', headers: { Origin: 'https://vibequiz.online', 'Access-Control-Request-Method': 'POST' } });
const corsBad = await fetch(API + '/order', { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } });
check(corsOk.headers.get('access-control-allow-origin') === 'https://vibequiz.online' && !corsBad.headers.get('access-control-allow-origin'),
  `CORS: vibequiz.online allowed, evil.example → ${corsBad.headers.get('access-control-allow-origin') || 'no header'}`);

console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
