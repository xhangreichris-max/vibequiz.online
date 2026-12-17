// vibequiz-pay: Razorpay payments for the Vibequiz Christmas cards (Cloudflare Worker, free plan).
//
//   GET  /price                                               → {currency, symbol, pro, family, familyCards, approx} for this visitor
//   POST /order    {plan: "pro"|"family", card}              → Razorpay order (price + currency fixed HERE, never from the browser)
//   POST /verify   {razorpay_order_id, razorpay_payment_id, razorpay_signature}
//                  → checks the checkout signature + asks Razorpay for the payment → signed unlock token(s)
//   POST /claim    {token: <family token>, card}               → one Family Pack card (max 10 per pack) → card token
//   POST /restore  {payment_id}                                → the tokens again (from KV)
//   POST /webhook  Razorpay "payment.captured" (X-Razorpay-Signature) → marks the order paid (backup for /verify)
//
// Tokens: base64url(JSON payload) + "." + base64url(HMAC-SHA256(payload, TOKEN_SECRET)).
//   card token:   {v:1, t:"card",   card, oid, pid, exp}   → Pro for that one card
//   family token: {v:1, t:"family", n:10, oid, pid, exp}   → claim up to 10 cards via /claim
// KV (ORDERS), written only for PAID orders (so spamming /order cannot use up the free plan's KV writes):
//              order:<order_id> = {plan, card, amount, currency, status:"paid", created, payment_id, paid_at, via, claimed:[]}
//              (records from before 17 Dec 2026 have no currency: they are INR)
//              pay:<payment_id> = <order_id>
// An unpaid order's plan + card + amount come from Razorpay itself (the order notes, set by /order; the browser can't
// change them, and only this Worker can create orders with our key).
// Currency: India (request.cf.country "IN") pays INR, everyone else USD; prices in ./prices.js. wrangler.toml var
// USD_CHARGE = "off" charges INR everywhere (outside India the price is then shown with an approximate dollar amount).
// Secrets (wrangler secret put): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, TOKEN_SECRET.

import { PRICES, FAMILY_CARDS, APPROX_INR_PER_USD } from './prices.js';
export { PRICES, FAMILY_CARDS };
export const PLANS = {
  pro: { label: 'Vibequiz Pro: 1 Christmas card' },
  family: { label: 'Vibequiz Family Pack: 10 Christmas cards' },
};
const CARD_RE = /^[0-9]{1,10}$/;                  // a card id = the card's seed (uint32)
const RZP = 'https://api.razorpay.com/v1';
const ALLOWED = [/^https:\/\/vibequiz\.online$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

// ---------------------------------------------------------------- helpers
const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = s => b64url(enc.encode(s));
const fromB64url = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, enc.encode(message));
}
/** Constant-time string compare. */
function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** 31 January 23:59:59 IST of the current season (after 31 Jan: the next one), as a unix time in seconds. */
export function seasonEnd(now = Date.now()) {
  const y = new Date(now + 5.5 * 3600e3).getUTCFullYear();
  let end = Date.UTC(y, 0, 31, 23, 59, 59) - 5.5 * 3600e3;
  if (end < now) end = Date.UTC(y + 1, 0, 31, 23, 59, 59) - 5.5 * 3600e3;
  return Math.floor(end / 1000);
}
/** Pro: until 31 Jan. Family Pack: 30 days or until 31 Jan, whichever is later. */
export function expiryFor(plan, paidAt = Date.now()) {
  const s = seasonEnd(paidAt);
  return plan === 'family' ? Math.max(s, Math.floor(paidAt / 1000) + 30 * 86400) : s;
}

export async function signToken(payload, secret) {
  const body = b64urlText(JSON.stringify(payload));
  return body + '.' + b64url(await hmac(secret, body));
}
export async function readToken(token, secret, now = Date.now()) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  if (!same(sig, b64url(await hmac(secret, body)))) return null;
  let p; try { p = JSON.parse(fromB64url(body)); } catch (e) { return null; }
  if (!p || p.v !== 1 || !(p.exp * 1000 > now)) return null;
  return p;
}

function cors(req) {
  const o = req.headers.get('Origin') || '';
  const h = { 'Vary': 'Origin' };
  if (ALLOWED.some(r => r.test(o))) Object.assign(h, { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' });
  return h;
}
/** The currency this visitor pays in, from Cloudflare's country (never from the browser). */
export function chargeCurrency(req, env) {
  const country = (req.cf && req.cf.country) || '';
  if (country === 'IN') return 'INR';
  return env.USD_CHARGE === 'off' ? 'INR' : 'USD';
}
const major = (cur, n) => Math.round(n) / 100;   // paise / cents → rupees / dollars

const json = (req, status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) } });
const fail = (req, status, error) => json(req, status, { ok: false, error });

async function rzp(env, method, path, body) {
  const r = await fetch(RZP + path, {
    method,
    headers: { 'Authorization': 'Basic ' + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data };
}

const getOrder = async (env, oid) => JSON.parse((await env.ORDERS.get('order:' + oid)) || 'null');
/** The order: from KV once paid, else from Razorpay (only if we made it: our notes, our currency, the amount /order set).
 *  The amount is the one in the notes (written by /order), so a price change doesn't break orders already open. */
async function orderInfo(env, oid) {
  const kv = await getOrder(env, oid);
  if (kv) return { currency: 'INR', ...kv };
  const r = await rzp(env, 'GET', '/orders/' + encodeURIComponent(oid));
  if (!r.ok) return null;
  const n = r.data.notes || {}, plan = PLANS[n.plan] ? n.plan : null, cur = r.data.currency;
  if (!plan || !PRICES[cur] || !CARD_RE.test(String(n.card || ''))) return null;
  const expected = n.amt ? Number(n.amt) : PRICES[cur][plan];   // orders made before notes.amt: the current price
  if (r.data.amount !== expected) return null;
  return { plan, card: String(n.card), amount: r.data.amount, currency: cur, status: 'created', created: (r.data.created_at || 0) * 1000, claimed: [] };
}
const putOrder = (env, oid, rec) => env.ORDERS.put('order:' + oid, JSON.stringify(rec));

/** Tokens for a paid order: {card} for Pro, {family, cards:{card: token}} for a Family Pack. */
async function tokensFor(env, oid, rec) {
  const base = { v: 1, oid, pid: rec.payment_id, exp: expiryFor(rec.plan, rec.paid_at) };
  if (rec.plan === 'pro') return { plan: 'pro', card: rec.card, token: await signToken({ ...base, t: 'card', card: rec.card }, env.TOKEN_SECRET) };
  const cards = {};
  for (const c of rec.claimed || []) cards[c] = await signToken({ ...base, t: 'card', card: c, fam: 1 }, env.TOKEN_SECRET);
  return { plan: 'family', family: await signToken({ ...base, t: 'family', n: FAMILY_CARDS }, env.TOKEN_SECRET), cards, left: FAMILY_CARDS - (rec.claimed || []).length };
}

/** Ask Razorpay whether the payment really happened for this order and amount. */
async function confirmPayment(env, oid, pid, rec) {
  const p = await rzp(env, 'GET', '/payments/' + encodeURIComponent(pid));
  if (!p.ok) return 'payment not found';
  const d = p.data;
  if (d.order_id !== oid) return 'payment is for another order';
  if (d.amount !== rec.amount || d.currency !== (rec.currency || 'INR')) return 'amount or currency mismatch';
  if (d.status !== 'captured' && d.status !== 'authorized') return 'payment not completed (' + d.status + ')';
  return null;
}

async function markPaid(env, oid, rec, pid, via) {
  if (rec.status !== 'paid') Object.assign(rec, { status: 'paid', payment_id: pid, paid_at: Date.now(), via, claimed: rec.claimed || [] });
  await putOrder(env, oid, rec);
  await env.ORDERS.put('pay:' + pid, oid);
  return rec;
}

// ---------------------------------------------------------------- routes
/** GET /price: what this visitor pays (display only; /order decides again on its own). Major units (49, 1.99). */
function price(req, env) {
  const cur = chargeCurrency(req, env), p = PRICES[cur];
  const outside = ((req.cf && req.cf.country) || '') !== 'IN';
  const approx = cur === 'INR' && outside   // USD charging off: the INR price plus about how much that is in dollars
    ? { currency: 'USD', symbol: '$', pro: Math.round(PRICES.INR.pro / APPROX_INR_PER_USD) / 100, family: Math.round(PRICES.INR.family / APPROX_INR_PER_USD) / 100 }
    : null;
  return new Response(JSON.stringify({ ok: true, currency: cur, symbol: p.symbol, pro: major(cur, p.pro), family: major(cur, p.family), familyCards: FAMILY_CARDS, approx }),
    { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=900', ...cors(req) } });
}

async function order(req, env) {
  const b = await req.json().catch(() => ({}));
  const plan = PLANS[b.plan] ? b.plan : null;
  const card = String(b.card ?? '');
  if (!plan) return fail(req, 400, 'unknown plan');
  if (!CARD_RE.test(card)) return fail(req, 400, 'bad card id');
  const { label } = PLANS[plan];
  const make = cur => rzp(env, 'POST', '/orders', { amount: PRICES[cur][plan], currency: cur, receipt: `vq_${plan}_${Date.now()}`,
    notes: { plan, card, amt: String(PRICES[cur][plan]) } });
  let currency = chargeCurrency(req, env), r = await make(currency);
  if (!r.ok && currency !== 'INR') { currency = 'INR'; r = await make(currency); }   // currency not enabled on the account: INR
  if (!r.ok) return fail(req, 502, 'could not create the order');
  return json(req, 200, { ok: true, order_id: r.data.id, amount: r.data.amount, currency, key_id: env.RAZORPAY_KEY_ID, name: 'Vibequiz', description: label });
}

async function verify(req, env) {
  const b = await req.json().catch(() => ({}));
  const oid = String(b.razorpay_order_id || ''), pid = String(b.razorpay_payment_id || ''), sig = String(b.razorpay_signature || '');
  if (!/^order_[A-Za-z0-9]+$/.test(oid) || !/^pay_[A-Za-z0-9]+$/.test(pid) || !/^[0-9a-f]{64}$/.test(sig)) return fail(req, 400, 'bad request');
  if (!same(sig, hex(await hmac(env.RAZORPAY_KEY_SECRET, `${oid}|${pid}`)))) return fail(req, 400, 'signature mismatch');
  const rec = await orderInfo(env, oid);
  if (!rec) return fail(req, 400, 'unknown order');
  const problem = await confirmPayment(env, oid, pid, rec);
  if (problem) return fail(req, 400, problem);
  await markPaid(env, oid, rec, pid, 'verify');
  if (rec.plan === 'family' && CARD_RE.test(rec.card) && !rec.claimed.includes(rec.card)) {   // the card it was bought on
    rec.claimed.push(rec.card); await putOrder(env, oid, rec);
  }
  return json(req, 200, { ok: true, ...(await tokensFor(env, oid, rec)) });
}

async function claim(req, env) {
  const b = await req.json().catch(() => ({}));
  const t = await readToken(b.token, env.TOKEN_SECRET);
  const card = String(b.card ?? '');
  if (!t || t.t !== 'family') return fail(req, 400, 'invalid or expired Family Pack');
  if (!CARD_RE.test(card)) return fail(req, 400, 'bad card id');
  const rec = await getOrder(env, t.oid);
  if (!rec || rec.status !== 'paid') return fail(req, 400, 'unknown order');
  rec.claimed ||= [];
  if (!rec.claimed.includes(card)) {
    if (rec.claimed.length >= FAMILY_CARDS) return fail(req, 409, 'all 10 Family Pack cards are used');
    rec.claimed.push(card); await putOrder(env, t.oid, rec);
  }
  const all = await tokensFor(env, t.oid, rec);
  return json(req, 200, { ok: true, card, token: all.cards[card], left: all.left });
}

async function restore(req, env) {
  const b = await req.json().catch(() => ({}));
  const pid = String(b.payment_id || '').trim();
  if (!/^pay_[A-Za-z0-9]{6,30}$/.test(pid)) return fail(req, 400, 'that does not look like a payment ID (pay_…)');
  const oid = await env.ORDERS.get('pay:' + pid);
  const rec = oid && await getOrder(env, oid);
  if (!rec || rec.status !== 'paid') return fail(req, 404, 'no purchase found for that payment ID');
  return json(req, 200, { ok: true, ...(await tokensFor(env, oid, rec)) });
}

async function webhook(req, env) {
  const raw = await req.text();
  const sig = req.headers.get('X-Razorpay-Signature') || '';
  if (!env.RAZORPAY_WEBHOOK_SECRET || !same(sig, hex(await hmac(env.RAZORPAY_WEBHOOK_SECRET, raw)))) return new Response('bad signature', { status: 400 });
  let ev; try { ev = JSON.parse(raw); } catch (e) { return new Response('bad json', { status: 400 }); }
  if (ev.event !== 'payment.captured') return new Response('ignored', { status: 200 });
  const p = ev.payload && ev.payload.payment && ev.payload.payment.entity;
  if (!p || !p.order_id || !p.id) return new Response('no payment', { status: 200 });
  const rec = await orderInfo(env, p.order_id);
  if (!rec) return new Response('unknown order', { status: 200 });   // not one of ours: acknowledge, do nothing
  if (p.amount !== rec.amount || p.currency !== (rec.currency || 'INR')) return new Response('amount or currency mismatch', { status: 200 });
  await markPaid(env, p.order_id, rec, p.id, 'webhook');
  return new Response('ok', { status: 200 });
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (req.method === 'GET' && pathname === '/price') return price(req, env);
    if (req.method !== 'POST') return pathname === '/' ? new Response('vibequiz-pay ok', { status: 200 }) : new Response('not found', { status: 404 });
    try {
      if (pathname === '/order') return await order(req, env);
      if (pathname === '/verify') return await verify(req, env);
      if (pathname === '/claim') return await claim(req, env);
      if (pathname === '/restore') return await restore(req, env);
      if (pathname === '/webhook') return await webhook(req, env);
      return new Response('not found', { status: 404 });
    } catch (e) {
      return fail(req, 500, 'server error');
    }
  },
};
