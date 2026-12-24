// house.js: the site's own "house ad" in the film maker (no ad networks, no third-party scripts).
// Shown ONLY to free cards in the full maker page (pro/make.html, never in the maker panel on a keyword page, never on
// "Make it a card", never on the receiver): while the free video is being made (it takes ~40 s) and after "⬇️ Save".
// Also on the Christmas Eve Express maker's ticket-ready screen, after the first share (reason "sent"; never in the story).
// It rotates between a Pro card and a Family Pack card; its button opens the existing upgrade sheet. The × appears after
// 5 s; the export runs on underneath and the card closes itself when the video is ready. Counts stay in localStorage.
//
// GIFT_IDEAS: Amazon (affiliate) gift ideas to show under the card later: [{ title, image, url }], https only.
// Empty = nothing shown. When it has items, the card shows them with the Amazon Associates disclosure.

import { localPrices, priceText, FALLBACK } from '../core/prices.js';

export const GIFT_IDEAS = [
  // { title: 'Personalised photo ornament', image: 'https://…', url: 'https://www.amazon.in/…?tag=…' },
];

const KEY = 'vq-house';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };
const write = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode */ } };
/** Counts: { turn, shown: {pro, family}, upgrade: {pro, family}, closed } (this browser only). */
export function houseStats() { return read(); }
function count(what, plan) {
  const d = read();
  if (plan) { d[what] = d[what] || {}; d[what][plan] = (d[what][plan] || 0) + 1; } else d[what] = (d[what] || 0) + 1;
  write(d);
}
/** pro, family, pro, family… across visits */
function nextPlan() { const d = read(); const plan = (d.turn || 0) % 2 ? 'family' : 'pro'; d.turn = (d.turn || 0) + 1; write(d); return plan; }

const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const httpsOk = u => /^https:\/\/[^\s"'<>]+$/.test(u || '');

const CARDS = {
  pro: {
    kicker: 'Make it unforgettable',
    title: 'Make this card Pro',
    points: ['HD 720p video, no watermark', 'Up to 6 photos', 'Your voice message', 'Your own song'],
    cta: p => `👑 Get Pro for ${priceText('pro', p)}`,
    small: 'One card · one-time payment',
  },
  // after a free Christmas Eve Express link (reason "sent"): the Pro film card, not "make this card Pro"
  film: {
    kicker: 'Want a film too?',
    title: 'A Pro Christmas film card',
    points: ['10 film styles: snow globe, carousel, train…', 'HD 720p video, no watermark', 'Up to 6 photos, your voice, your song'],
    cta: p => `👑 Make a Pro film for ${priceText('pro', p)}`,
    small: 'One card · one-time payment',
  },
  family: {
    kicker: 'One for everyone',
    title: 'The Family Pack',
    points: ['Pro for 10 names', 'The Dinner Table film with your family', 'The Family Express train ride', 'A printable QR card for each name'],
    cta: p => `👨‍👩‍👧 Get 10 cards for ${priceText('family', p)}`,
    small: 'Ten cards · one-time payment',
  },
};

let open = null;

/**
 * Show the house ad. reason: "export" (with a live progress line; call setProgress(0..1)) | "saved" | "sent" (the
 * Christmas Eve Express maker, after the first share of a free link).
 * onUpgrade(): open the upgrade sheet. → { setProgress(v), close() }
 */
export function showHouseAd({ reason, onUpgrade }) {
  if (open) open.close();
  const plan = nextPlan(), c = reason === 'sent' && plan === 'pro' ? CARDS.film : CARDS[plan];
  count('shown', plan);

  const ov = el('div', 'ha-ov', null, document.body);
  const card = el('div', 'ha-card', null, ov);
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false'); card.setAttribute('aria-label', c.title); card.tabIndex = -1;
  const x = el('button', 'ha-x', '✕', card); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.hidden = true;

  const top = el('div', 'ha-top', null, card);
  let bar = null, lab = null;
  if (reason === 'export') {
    lab = el('p', 'ha-status', 'Your free video is being made… 0%', top);
    bar = el('i', null, null, el('div', 'ha-bar', null, top));
  } else el('p', 'ha-status', reason === 'sent' ? '✓ Your link is ready' : '✓ Saved to your phone', top);

  if (reason === 'sent') {   // the Express ready screen: a looping Pro film clip (fictional sample family, labelled)
    const clip = ['globe', 'carousel', 'train'][read().turn % 3 || 0];
    const box = el('div', 'ha-clip', null, card), im = el('img', '', null, box);
    im.src = new URL(`../../art/film/clips/${clip}.webp`, import.meta.url).href; im.alt = 'A sample Pro Christmas film'; im.width = 270; im.height = 480; im.decoding = 'async';
    el('span', 'lx-sample', 'Sample', box);
  }
  el('p', 'ha-kicker', c.kicker, card);
  el('h3', 'ha-title', c.title, card);
  const ul = el('ul', 'ha-points', null, card);
  c.points.forEach(t => el('li', '', t, ul));
  const go = el('button', 'ha-go', c.cta(FALLBACK), card); go.type = 'button';
  el('p', 'ha-small', c.small, card);
  localPrices().then(p => { if (go.isConnected) go.textContent = c.cta(p); });

  const gifts = GIFT_IDEAS.filter(g => g && g.title && httpsOk(g.url) && httpsOk(g.image)).slice(0, 3);
  if (gifts.length) {
    const g = el('div', 'ha-gifts', null, card);
    el('p', 'ha-gifts-h', 'Gift ideas', g);
    const row = el('div', 'ha-gift-row', null, g);
    for (const it of gifts) {
      const a = el('a', 'ha-gift', null, row); a.href = it.url; a.target = '_blank'; a.rel = 'sponsored nofollow noopener';
      const im = el('img', '', null, a); im.src = it.image; im.alt = ''; im.width = 72; im.height = 72; im.loading = 'lazy';
      el('span', '', it.title, a);
    }
    el('p', 'ha-disclose', 'As an Amazon Associate, Vibequiz earns from qualifying purchases.', g);
  }
  el('p', 'ha-from', 'From Vibequiz', card);

  const timer = setTimeout(() => { x.hidden = false; }, 5000);   // closeable after 5 s
  const onKey = e => { if (e.key === 'Escape' && !x.hidden) close('closed'); };
  document.addEventListener('keydown', onKey);
  function close(why) {
    if (!ov.isConnected) return;
    clearTimeout(timer); document.removeEventListener('keydown', onKey);
    ov.remove(); if (open === api) open = null;
    if (why === 'closed') count('closed');
  }
  x.addEventListener('click', () => close('closed'));
  go.addEventListener('click', () => { count('upgrade', plan); close('upgrade'); if (onUpgrade) onUpgrade(plan); });
  requestAnimationFrame(() => card.focus({ preventScroll: true }));

  const api = {
    plan,
    setProgress(v) {
      if (!bar) return;
      const n = Math.max(0, Math.min(100, Math.round(v * 100)));
      bar.style.width = n + '%'; lab.textContent = `Your free video is being made… ${n}%`;
    },
    close: () => close('auto'),
  };
  open = api;
  return api;
}
