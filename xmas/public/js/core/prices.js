// prices.js: the frontend's prices.
// What is charged is decided by the Worker (worker/src/prices.js): India pays INR, everyone else USD, from Cloudflare's
// country. The page asks GET /price once per visit (localPrices) and shows that; if the Worker can't be reached it
// shows the INR prices below. build.py checks PRICES against worker/src/prices.js (INR + FAMILY_CARDS) and stops the
// build if they differ. pages/pricing.html gets the INR prices via {{PRICE_*}} and swaps them with applyPrices().
import { PAY_API } from './site.js';

export const PRICES = {
  pro: 49,          // Pro: one card (₹, the fallback)
  family: 199,      // Family Pack (₹)
  familyCards: 10,  // cards in a Family Pack
};

/** "₹49" */
export const inr = n => '₹' + n;

/** The INR prices, as /price would answer for India. */
export const FALLBACK = { currency: 'INR', symbol: '₹', pro: PRICES.pro, family: PRICES.family, familyCards: PRICES.familyCards, approx: null };

const amount = (symbol, n) => symbol + (Number.isInteger(n) ? String(n) : n.toFixed(2));
const valid = d => d && d.ok && /^[A-Z]{3}$/.test(d.currency) && typeof d.symbol === 'string' && d.symbol.length <= 3
  && [d.pro, d.family].every(n => typeof n === 'number' && n > 0 && n < 100000);

let pending = null;
/** This visitor's prices ({currency, symbol, pro, family, familyCards, approx}); FALLBACK if the Worker can't answer. */
export function localPrices() {
  if (pending) return pending;
  pending = (async () => {
    try { const c = JSON.parse(sessionStorage.getItem('vq-price') || 'null'); if (valid(c)) return c; } catch (e) { /* private mode */ }
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3500);
      const r = await fetch(PAY_API + '/price', { signal: ctl.signal, credentials: 'omit' });
      clearTimeout(t);
      const d = await r.json();
      if (!valid(d)) return FALLBACK;
      try { sessionStorage.setItem('vq-price', JSON.stringify(d)); } catch (e) { /* private mode */ }
      return d;
    } catch (e) { return FALLBACK; }
  })();
  return pending;
}

/** "$1.99", "₹49", or (USD charging off, outside India) "₹49 (about $0.58)". plan: "pro" | "family" | "free". */
export function priceText(plan, p = FALLBACK) {
  const main = amount(p.symbol, plan === 'free' ? 0 : p[plan]);
  return p.approx && plan !== 'free' ? `${main} (about ${amount(p.approx.symbol, p.approx[plan])})` : main;
}

/** Fill every [data-price="pro|family|free"] under root with this visitor's price (from the Worker's config; the HTML
 *  holds the INR price as a fallback). */
export async function applyPrices(root = document) {
  const p = await localPrices();
  root.querySelectorAll('[data-price]').forEach(el => { el.textContent = priceText(el.dataset.price, p); });
  if (p.currency === 'INR' && !p.approx) return p;
  root.querySelectorAll('[data-currency-note]').forEach(el => {
    el.textContent = p.currency === 'USD' ? 'Prices in US dollars (USD) for payments from outside India.'
      : 'Charged in Indian Rupees (INR); the dollar amount is approximate.';
  });
  return p;
}
