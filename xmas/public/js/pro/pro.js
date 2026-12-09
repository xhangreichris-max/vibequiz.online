// pro.js: Pro per card, paid with Razorpay through the vibequiz-pay Worker (PAY_API).
//   Pro ₹49     → a card token for ONE card (the card id = the card's seed, the "s" in its link)
//   Family ₹99  → a family token; each card is claimed with /claim (max 10) → a card token for that card
// Tokens are signed by the Worker (HMAC); the browser only stores them (localStorage "vq-pay") and reads their
// payload. Only the Worker can make or check a signature. The secret key never reaches the browser:
// checkout gets the public key id from /order.

import { PAY_API } from '../core/site.js';

const KEY = 'vq-pay';
const CHECKOUT_JS = 'https://checkout.razorpay.com/v1/checkout.js';
try { localStorage.removeItem('vq-pro'); } catch (e) { /* the old ?pro=test unlock is gone */ }

const blank = () => ({ cards: {}, family: null, left: null, drafts: {} });
function load() {
  try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return blank(); }
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: works until reload */ } }

/** The token's payload (not its signature: only the Worker can check that). null if unreadable or expired. */
export function tokenPayload(t) {
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(String(t).split('.')[0].replace(/-/g, '+').replace(/_/g, '/')))));
    return p && p.v === 1 && p.exp * 1000 > Date.now() ? p : null;
  } catch (e) { return null; }
}

/** Is this card Pro? (a valid card token for exactly this card id) */
export function isProCard(card) {
  const t = load().cards[String(card)], p = t && tokenPayload(t);
  return !!(p && p.t === 'card' && p.card === String(card));
}
/** Is this card one of a Family Pack's cards? (it gets a printable QR card) */
export function isFamilyCard(card) {
  const t = load().cards[String(card)], p = t && tokenPayload(t);
  return !!(p && p.fam);
}
/** The Family Pack on this device: { token, left } or null. */
export function familyPack() {
  const s = load(), p = s.family && tokenPayload(s.family);
  return p && p.t === 'family' ? { token: s.family, left: s.left, exp: p.exp } : null;
}
/** Paid cards on this device with their saved settings, newest first: [{ card, draft }] */
export function proCards() {
  const s = load();
  return Object.keys(s.cards).filter(isProCard).map(card => ({ card, draft: s.drafts[card] || null }))
    .sort((a, b) => ((b.draft && b.draft.at) || 0) - ((a.draft && a.draft.at) || 0));
}
/** Remember a Pro card's settings (names, message, theme, music) so it can be continued / re-downloaded later. */
export function saveDraft(card, draft) {
  if (!isProCard(card)) return;
  const s = load(); s.drafts[String(card)] = { ...draft, at: Date.now() }; save(s);
}

function keep(d) {   // store what /verify, /restore or /claim returned
  const s = load();
  if (d.plan === 'pro' && d.card && d.token) s.cards[d.card] = d.token;
  if (d.plan === 'family') { s.family = d.family; s.left = d.left; Object.assign(s.cards, d.cards || {}); }
  if (!d.plan && d.card && d.token) { s.cards[d.card] = d.token; s.left = d.left; }
  save(s);
}

export class PayError extends Error {}
async function api(path, body) {
  let r, d;
  try {
    r = await fetch(PAY_API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    d = await r.json();
  } catch (e) { throw new PayError('Could not reach the payment server. Check your connection.'); }
  if (!r.ok || !d.ok) throw new PayError(d.error || 'Something went wrong');
  return d;
}

/** Use one Family Pack card for this card id. */
export async function claimCard(card) {
  const f = familyPack();
  if (!f) throw new PayError('No Family Pack on this device');
  const d = await api('/claim', { token: f.token, card: String(card) });
  keep(d); return d;
}
/** "Restore my purchase": the tokens again, from the payment ID (pay_…). */
export async function restorePurchase(paymentId) {
  const d = await api('/restore', { payment_id: String(paymentId).trim() });
  keep(d); return d;
}

let checkoutP = null;
function loadCheckout() {
  return (checkoutP ||= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = CHECKOUT_JS; s.async = true;
    s.onload = () => (window.Razorpay ? res(window.Razorpay) : rej(new Error('no Razorpay')));
    s.onerror = () => { checkoutP = null; s.remove(); rej(new Error('checkout did not load')); };
    document.head.appendChild(s);
  }));
}

/**
 * Pay for a plan in Razorpay Checkout. Must start from a tap.
 * → { ok: true, result } | { ok: false, reason: 'cancelled' | 'failed' | 'verify' | 'error', message }
 */
export async function buy(plan, card, { onStage = () => {} } = {}) {
  let Razorpay, o;
  try { [Razorpay, o] = await Promise.all([loadCheckout(), api('/order', { plan, card: String(card) })]); }
  catch (e) { return { ok: false, reason: 'error', message: e instanceof PayError ? e.message : 'Could not open the payment page. Check your connection.' }; }
  return new Promise(resolve => {
    let done = false, failed = null;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    const rzp = new Razorpay({
      key: o.key_id, order_id: o.order_id, amount: o.amount, currency: o.currency,
      name: o.name, description: o.description, notes: { plan, card: String(card) },
      theme: { color: '#c9a24a' },
      handler: async resp => {
        onStage('verifying');
        try { const d = await api('/verify', resp); keep(d); finish({ ok: true, result: d }); }
        catch (e) { finish({ ok: false, reason: 'verify', message: e.message }); }
      },
      modal: { ondismiss: () => finish(failed ? { ok: false, reason: 'failed', message: failed } : { ok: false, reason: 'cancelled' }) },
    });
    rzp.on('payment.failed', r => { failed = (r && r.error && r.error.description) || 'The payment failed'; });
    onStage('checkout');
    rzp.open();
  });
}
