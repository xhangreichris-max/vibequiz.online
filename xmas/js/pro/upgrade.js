// upgrade.js: the "👑 Make this card Pro" sheet (make.html). Pro for this card, Family Pack (prices: js/core/prices.js),
// a Family Pack card if this device has one, and "Restore my purchase". Payments: pro.js (Razorpay via the Worker).
// Prices shown here are only labels: the Worker sets the real amount.
//
// openUpgrade({ card, why, onUnlocked(result), onRestored(result), toast })

import { buy, claimCard, restorePurchase, familyPack, PayError } from './pro.js';
import { PRICES, inr, applyPrices } from '../core/prices.js';

const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const btn = (cls, text, parent) => { const b = el('button', cls, text, parent); b.type = 'button'; return b; };
let open = null;

export function openUpgrade({ card, why = '', onUnlocked = () => {}, onRestored = () => {} }) {
  if (open) open.close();
  const ov = el('div', 'vs-ov', null, document.body);
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Make this card Pro');
  const sh = el('div', 'vs-sheet', null, ov), head = el('div', 'vs-head', null, sh);
  const title = el('h2', '', '', head);
  const x = btn('vs-x', '✕', head); x.setAttribute('aria-label', 'Close');
  const body = el('div', 'vs-body', null, sh);
  let busy = false;
  const close = () => { if (busy) return; ov.remove(); document.removeEventListener('keydown', esc); open = null; };
  const esc = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc);
  x.addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const setBusy = b => { busy = b; x.disabled = b; };

  function plans(note) {
    body.textContent = ''; title.textContent = '👑 Make this card Pro';
    if (note) el('p', 'vs-note up-msg', note, body);
    else if (why) el('p', 'vs-note', why, body);
    const fam = familyPack();
    if (fam && fam.left !== 0) {
      const f = btn('vs-tier gold', null, body);
      el('b', '', '👨‍👩‍👧 Use a Family Pack card', f);
      el('small', '', fam.left == null ? 'From the Family Pack on this phone' : `${fam.left} of ${PRICES.familyCards} left in your Family Pack`, f);
      el('span', 'vs-p', '✓', f);
      f.addEventListener('click', useFamily);
    }
    const pro = btn('vs-tier gold', null, body);
    el('b', '', '👑 Pro for this card', pro);
    el('small', '', 'HD 720p video · no watermark · 6 photos · voice message · your own song · re-download until 31 Jan', pro);
    el('span', 'vs-p', inr(PRICES.pro), pro).dataset.price = 'pro';
    const family = btn('vs-tier', null, body);
    el('b', '', `👨‍👩‍👧 Family Pack: ${PRICES.familyCards} cards`, family);
    el('small', '', `Pro for ${PRICES.familyCards} names (this card is the first) · a printable 5×7 QR card for each`, family);
    el('span', 'vs-p', inr(PRICES.family), family).dataset.price = 'family';
    pro.addEventListener('click', () => pay('pro'));
    family.addEventListener('click', () => pay('family'));
    const fine = el('p', 'vs-note up-fine', 'One-time payment, no subscription. Secure checkout by Razorpay (UPI, cards, net banking). ', body);
    applyPrices(body).then(p => {   // this visitor's prices (USD outside India), from the Worker
      if (p.currency === 'USD' && fine.isConnected) fine.firstChild.textContent = 'One-time payment in US dollars, no subscription. Secure checkout by Razorpay (cards). ';
    });
    [['Pricing', '/pricing/'], ['Refunds', '/refund/'], ['Terms', '/terms/']].forEach(([t, h], i) => {
      if (i) fine.append(' · ');
      const a = el('a', '', t, fine); a.href = h; a.target = '_blank'; a.rel = 'noopener';
    });
    const r = btn('linkish', 'Restore my purchase', body);
    r.addEventListener('click', restoreForm);
  }

  function wait(msg) { body.textContent = ''; el('p', 'vs-pct up-wait', msg, body); }

  async function pay(plan) {
    setBusy(true); wait('Opening secure checkout…');
    const r = await buy(plan, card, { onStage: s => { if (s === 'verifying') wait('Confirming your payment…'); if (s === 'checkout') wait('Complete the payment in the Razorpay window…'); } });
    setBusy(false);
    if (r.ok) { done(r.result); return; }
    if (r.reason === 'cancelled') plans('Payment cancelled. Nothing was charged, and nothing changed.');
    else if (r.reason === 'failed') plans(`The payment didn’t go through (${r.message}). Nothing was unlocked. If money left your account, Razorpay returns it automatically. You can try again.`);
    else if (r.reason === 'verify') fail('We couldn’t confirm your payment yet. If you were charged, tap “Restore my purchase” with your payment ID (pay_…), or email vibequizcards@gmail.com.');
    else plans(r.message || 'Something went wrong. Please try again.');
  }

  async function useFamily() {
    setBusy(true); wait('Adding this card to your Family Pack…');
    try { const d = await claimCard(card); setBusy(false); done({ plan: 'family-card', left: d.left }); }
    catch (e) { setBusy(false); plans(e instanceof PayError ? e.message : 'Something went wrong. Please try again.'); }
  }

  function done(res) {
    body.textContent = '';
    title.textContent = res.plan === 'family' ? '✓ Family Pack unlocked' : '✓ Pro unlocked for this card';
    const left = res.plan === 'family' ? res.left : res.plan === 'family-card' ? res.left : null;
    el('p', 'vs-note', 'HD 720p video, no watermark, up to 6 photos, a voice message and your own song are now on for this card.', body);
    if (left != null) el('p', 'vs-note', `Family Pack: ${left} of ${PRICES.familyCards} cards left. Each new card can use one. You also get a printable QR card for each.`, body);
    el('p', 'vs-note up-fine', 'Your purchase is saved on this phone. Keep your payment ID (pay_…) from the Razorpay receipt to restore it on another device.', body);
    const ok = btn('btn gold', 'Continue', body);
    ok.addEventListener('click', close);
    onUnlocked(res);
  }

  function fail(msg) {
    body.textContent = ''; title.textContent = 'Payment not confirmed';
    el('p', 'vs-note up-msg', msg, body);
    btn('btn gold', 'Restore my purchase', body).addEventListener('click', restoreForm);
    btn('btn', '← Back', body).addEventListener('click', () => plans());
  }

  function restoreForm() {
    body.textContent = ''; title.textContent = 'Restore my purchase';
    el('p', 'vs-note', 'Enter the payment ID from your Razorpay receipt or SMS / email. It starts with “pay_”.', body);
    const lab = el('label', 'up-field', null, body);
    const inp = el('input', '', null, lab); inp.placeholder = 'pay_…'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', 'Payment ID');
    const go = btn('btn gold', 'Restore', body), back = btn('btn', '← Back', body);
    const msg = el('p', 'vs-note up-msg', '', body);
    back.addEventListener('click', () => plans());
    const run = async () => {
      const v = inp.value.trim();
      if (!/^pay_[A-Za-z0-9]{6,30}$/.test(v)) { msg.textContent = 'That doesn’t look like a payment ID. It starts with “pay_”.'; return; }
      setBusy(true); go.disabled = true; msg.textContent = 'Looking it up…';
      try {
        const d = await restorePurchase(v);
        setBusy(false);
        body.textContent = ''; title.textContent = '✓ Purchase restored';
        el('p', 'vs-note', d.plan === 'pro' ? 'Your Pro card is back on this phone. It is now open in the editor.' : `Your Family Pack is back on this phone (${d.left} of ${PRICES.familyCards} cards left).`, body);
        btn('btn gold', 'Continue', body).addEventListener('click', close);
        onRestored(d);
      } catch (e) { setBusy(false); go.disabled = false; msg.textContent = e instanceof PayError ? e.message : 'Something went wrong.'; }
    };
    go.addEventListener('click', run);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    inp.focus();
  }

  plans();
  open = { close };
  return open;
}
