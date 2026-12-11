// test_checkout.mjs: Razorpay TEST-mode payments end to end (real checkout, real test payments, no money).
//   RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/dev.mjs 8787       (TEST keys from .env)
//   python -m http.server 8765 --directory dist
//   node xmas/tools/test_checkout.mjs [out dir]
// Scenarios: Pro paid · cancelled · failed · fake signature · Family Pack (+ a 2nd card) · restore on a "new phone".
// Payments: test card 5267 3181 8797 5449 → "Pay on bank's page" → Razorpay's test bank → Success / Failure.
// The test browser runs with web security OFF (test only) so the script can operate Razorpay's checkout frame.

import { sleep } from './cdp.mjs';
import { BASE, browser, waitFrame, sheet, waitSheet, clickText, bank, openSender, openUpgrade, payToBank, closeCheckout, store, payload, ui, shot as shotTo, frameText } from './rzp.mjs';

const OUT = process.argv[2] || '.';
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
const shot = (b, n) => shotTo(b, OUT, n);

let proPid = process.env.PRO_PID || null, proCard = process.env.PRO_CARD || null;
const ONLY = process.env.ONLY || '';   // e.g. ONLY=1,6 runs scenarios 1 (+2) and 6
const run = n => !ONLY || ONLY.split(',').includes(String(n));

// 1) Pro: paid (Success)
if (run(1)) {
  const b = await browser(); await openSender(b); await openUpgrade(b);
  const r = await payToBank(b, '/Pro for this card/');
  check(r === true && await bank(b, 'Success'), `Pro: checkout ₹49 → test card → bank page → Success (${r})`);
  const s = await waitSheet(b, 'unlocked|not confirmed|didn');
  const st = await store(b), tok = st && Object.values(st.cards || {})[0], p = tok && payload(tok);
  proPid = p && p.pid; proCard = p && p.card;
  await shot(b, 'pay-pro-unlocked.png');
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Continue')?.click()`); await sleep(500);
  const u = await ui(b);
  check(/Pro unlocked for this card/.test(s) && p && p.t === 'card' && /^pay_/.test(p.pid) && u.badge && u.voice && /up to 6/.test(u.photos),
    `Pro unlocked: token for card ${p && p.card} (payment ${p && p.pid}), badge "${u.badge}", voice on, ${u.photos}`);
  // 2) cancel: a new card, open checkout, close it with "Go back"
  await openSender(b); await openUpgrade(b);
  await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-tier')].find(x => /Pro for this card/.test(x.textContent)).click()`);
  await waitFrame(b, 'Total Amount|Price Summary');
  await sleep(1500);
  await closeCheckout(b);
  const c = await waitSheet(b, 'cancelled|unlocked', 20000);
  const u2 = await ui(b);
  check(/Payment cancelled\. Nothing was charged/.test(c) && !u2.badge, `cancel: "${(c.match(/Payment cancelled[^.]*\./) || [''])[0]}", this card stays free`);
  b.close();
}

// 3) failed (Failure on the test bank page), then close checkout
if (run(3)) {
  const b = await browser(); await openSender(b); await openUpgrade(b);
  const r = await payToBank(b, '/Pro for this card/');
  check(r === true && await bank(b, 'Failure'), `failed: … → bank page → Failure (${r})`);
  const dbg = async n => { if (!process.env.DEBUG) return; console.log(`      [${n}] sheet: ${(await sheet(b)).slice(0, 90)} | frame: ${(await frameText(b) || '').split(String.fromCharCode(10)).filter(l => l.trim().length > 2).slice(-5).join(' | ')} | iframe shown: ${await b.eval(`(() => { const f = document.querySelector('iframe.razorpay-checkout-frame'); return !!(f && f.offsetParent !== null); })()`)}`); await shot(b, `dbg-fail-${n}.png`); };
  await dbg('after Failure');
  await waitFrame(b, 'Payment failed|could not be completed', 30000);
  await dbg('failed shown');
  await closeCheckout(b);
  await dbg('after closing');
  const s = await waitSheet(b, 'didn|cancelled', 20000);
  await shot(b, 'pay-failed.png');
  check(/didn’t go through/.test(s) && !(await ui(b)).badge && !(await store(b)), `failed: "${s.slice(s.indexOf('The payment'), s.indexOf('Nothing was unlocked') + 20)}", nothing stored`);
  b.close();
}

// 4) a real payment, but the browser sends a FAKE signature → the Worker refuses, nothing unlocked
if (run(4)) {
  const b = await browser({ tamper: true }); await openSender(b); await openUpgrade(b);
  const r = await payToBank(b, '/Pro for this card/');
  check(r === true && await bank(b, 'Success'), `fake signature: real test payment → Success (${r})`);
  const s = await waitSheet(b, 'not confirmed|unlocked');
  check(/Payment not confirmed/.test(s) && !(await store(b)) && !(await ui(b)).badge, 'fake signature → "Payment not confirmed", no token, card stays free');
  b.close();
}

// 5) Family Pack, then a 2nd card from the pack
if (run(5)) {
  const b = await browser(); await openSender(b); await openUpgrade(b);
  const r = await payToBank(b, '/Family Pack: 10 cards/');
  check(r === true && await bank(b, 'Success'), `Family Pack: checkout ₹99 → … → Success (${r})`);
  const s = await waitSheet(b, 'unlocked|not confirmed');
  check(/Family Pack unlocked/.test(s) && /9 of 10 cards left/.test(s), `Family Pack unlocked: "${(s.match(/Family Pack: \d+ of 10 cards left/) || [''])[0]}" (this card is the first)`);
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Continue')?.click()`); await sleep(500);
  const u1 = await ui(b);
  check(u1.badge === '👑 Pro card · Family Pack' && u1.qr, `card 1: "${u1.badge}", printable QR card button shown`);
  await openSender(b, `${BASE}/xmas/pro/make.html?to=Grandma&from=Chris`); await openUpgrade(b);
  const offer = await sheet(b);
  await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-tier')].find(x => /Use a Family Pack card/.test(x.textContent)).click()`);
  const s2 = await waitSheet(b, 'unlocked|used|went wrong', 30000);
  await shot(b, 'pay-family-2nd.png');
  check(/9 of 10 left/.test(offer) && /Pro unlocked/.test(s2) && /8 of 10 cards left/.test(s2), `card 2 from the pack: offered "9 of 10 left" → unlocked, "${(s2.match(/\d+ of 10 cards left/) || [''])[0]}"`);
  b.close();
}

// 6) restore on a "new phone" (fresh browser) with the Pro payment id
if (run(6)) {
  const b = await browser(); await openSender(b); await openUpgrade(b);
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => /Restore my purchase/.test(x.textContent)).click()`); await sleep(300);
  await b.eval(`(() => { const i = document.querySelector('.up-field input'); i.value = ${JSON.stringify(proPid || 'pay_none')}; [...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Restore').click(); })()`);
  const s = await waitSheet(b, 'restored|no purchase|went wrong', 30000);
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Continue')?.click()`); await sleep(800);
  const u = await ui(b), seed = await b.eval(`(JSON.parse(localStorage.getItem('vq-pay')) || { cards: {} }).cards`);
  check(/Purchase restored/.test(s) && u.badge && seed && Object.keys(seed).includes(String(proCard)), `restore with ${proPid}: "${s.match(/✓ Purchase restored/)?.[0]}", card ${proCard} is Pro again (badge "${u.badge}")`);
  b.close();
}

console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
