// rzp.mjs: shared helpers for the Razorpay TEST-mode browser tests (test_checkout.mjs, test_film_maker.mjs).
// A real checkout in a test browser (web security OFF, test only, so the script can operate Razorpay's frame),
// the test card 5267 3181 8797 5449 → "Pay on bank's page" → Razorpay's test bank → Success / Failure.

import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

let port = 9990 + (process.pid % 40) * 10;
export const BASE = process.env.BASE || 'http://localhost:8765';
// Razorpay refuses dummy numbers (9999999999, 9876543210); default: the merchant's own published contact number
export const CONTACT = process.env.TEST_CONTACT || '9863227018';
export const CARD = ['5267318187975449', '1230', '123'];   // Razorpay test Mastercard (Indian)
export const UNSAFE = '--disable-web-security --disable-site-isolation-trials --disable-features=IsolateOrigins,site-per-process';
export const FR = `document.querySelector('iframe.razorpay-checkout-frame').contentDocument`;

export async function browser({ tamper = false } = {}) {
  process.env.CHROME_ARGS = UNSAFE + ' ' + (process.env.EXTRA_CHROME_ARGS || '');
  const p = port++, b = await launch(p);
  b.port = p;
  await b.send('Page.enable'); await b.send('Runtime.enable');
  if (process.env.LIVE_API) {   // test the DEPLOYED Worker from the local pages (localhost-only switch in site.js)
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('vq-pay-api', 'live'); } catch (e) {}` });
  }
  if (tamper) {   // test-only: the browser sends /verify a FAKE signature after a real payment
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { let real; Object.defineProperty(window, 'Razorpay', { configurable: true, get() { return real; },
      set(v) { const W = function (o) { const h = o.handler; return new v({ ...o, handler: r => h({ ...r, razorpay_signature: '0'.repeat(64) }) }); }; Object.assign(W, v); W.prototype = v.prototype; real = W; } }); })();` });
  }
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 860, deviceScaleFactor: 1, mobile: true });
  return b;
}
export const frameText = b => b.eval(`(() => { try { return ${FR}.body.innerText; } catch (e) { return ''; } })()`);
export async function waitFrame(b, re, ms = 60000) { for (let t = 0; t < ms; t += 500) { if (new RegExp(re, 'i').test(await frameText(b) || '')) return true; await sleep(500); } return false; }
export const sheet = b => b.eval(`(document.querySelector('.vs-sheet') || {}).textContent || ''`);
export async function waitSheet(b, re, ms = 90000) { for (let t = 0; t < ms; t += 500) { const s = await sheet(b); if (new RegExp(re, 'i').test(s)) return s; await sleep(500); } return await sheet(b); }
export async function pos(b, js) { return JSON.parse(await b.eval(`(() => { const f = document.querySelector('iframe.razorpay-checkout-frame'), fr = f.getBoundingClientRect(), e = (${js})(f.contentDocument);
  if (!e) return 'null'; const r = e.getBoundingClientRect(); return JSON.stringify({ x: fr.left + r.left + r.width / 2, y: fr.top + r.top + r.height / 2 }); })()`)); }
export async function tap(b, p) { if (!p) return false; for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); return true; }
export const byText = re => `d => { const re = new RegExp(${JSON.stringify(re)}, 'i'); const els = [...d.querySelectorAll('button,[role=button],label,li,div,span,a')].filter(e => e.offsetParent !== null && re.test((e.innerText || e.getAttribute('aria-label') || '').trim())); els.sort((a, b) => (a.innerText || '').length - (b.innerText || '').length); return els[0]; }`;
export async function clickText(b, re) { return tap(b, await pos(b, byText(re))); }
export async function type(b, sel, text) {
  for (let i = 0; i < 60; i++) { if (await b.eval(`(() => { try { const e = ${FR}.querySelector(${JSON.stringify(sel)}); return !!(e && e.offsetParent); } catch (x) { return false; } })()`)) break; await sleep(250); }
  const digits = v => String(v || '').split('').filter(c => c >= '0' && c <= '9').join('');
  for (let attempt = 0; attempt < 3; attempt++) {   // a field that isn't ready yet drops the keys: check, clear, type again
    await tap(b, await pos(b, `d => d.querySelector(${JSON.stringify(sel)})`)); await sleep(300 + attempt * 400);
    const before = await b.eval(`(${FR}.querySelector(${JSON.stringify(sel)}) || {}).value || ''`);
    for (let k = 0; k < before.length; k++) { await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 }); }
    for (const ch of text) { await b.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }); await sleep(35); }
    await sleep(200);
    if (digits(await b.eval(`(${FR}.querySelector(${JSON.stringify(sel)}) || {}).value || ''`)) === digits(text)) return true;
  }
  return false;
}
/** the Razorpay test bank pop-up: press Success / Failure */
export async function bank(b, button) {
  let t = null;
  for (let i = 0; i < 120 && !t; i++) { t = (await (await fetch(`http://127.0.0.1:${b.port}/json/list`)).json()).find(x => x.type === 'page' && x.url.includes('mocksharp')); if (!t) await sleep(250); }
  if (process.env.DEBUG) console.log('      bank pop-up:', t ? t.url.slice(0, 70) : 'not found', '| pages:', (await (await fetch(`http://127.0.0.1:${b.port}/json/list`)).json()).filter(x => x.type === 'page').map(x => x.url.slice(0, 50)));
  if (!t) return false;
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r, { once: true }));
  const ev = expression => new Promise(r => { const id = Math.floor(Math.random() * 1e9); ws.addEventListener('message', function h(e) { const m = JSON.parse(e.data); if (m.id === id) { ws.removeEventListener('message', h); r(m.result && m.result.result && m.result.result.value); } }); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })); });
  for (let i = 0; i < 60 && !(await ev(`!![...document.querySelectorAll('button')].find(x => x.innerText.trim() === ${JSON.stringify(button)})`)); i++) await sleep(250);
  if (process.env.DEBUG) console.log('      bank page text:', await ev(`document.body ? document.body.innerText.slice(0, 120) : '(no body)'`));
  const ok = await ev(`(() => { const x = [...document.querySelectorAll('button')].find(x => x.innerText.trim() === ${JSON.stringify(button)}); if (!x) return false; x.click(); return true; })()`);
  ws.close(); return ok;
}

export async function openSender(b, url = `${BASE}/xmas/pro/make.html?to=Anna&from=Chris`) {
  for (let attempt = 0; attempt < 3; attempt++) {   // a fresh test browser sometimes doesn't start the first load: retry
    await b.goto(url);
    for (let i = 0; i < 120; i++) {
      if (await b.eval(`location.pathname.endsWith('make.html') && !!document.querySelector('#themes .th')`)) return true;
      await sleep(250);
    }
    if (process.env.DEBUG) console.log('      (sender page not ready after 30 s, loading again)');
  }
  throw new Error('the sender page did not load');
}
export async function openUpgrade(b) {
  await b.eval(`document.querySelector('#steps [data-step="4"]').click(); document.getElementById('voiceUp').click()`);
  for (let i = 0; i < 80; i++) { if (await b.eval(`!!document.querySelector('.vs-sheet .vs-tier')`)) return true; await sleep(250); }
  throw new Error('the upgrade sheet did not open');
}
/** plan tier → checkout → contact → card → bank page; returns once the bank pop-up is open (or false) */
export async function payToBank(b, tierRe) {
  let opened = false;
  for (let attempt = 0; attempt < 2 && !opened; attempt++) {   // on a slow connection checkout can take > 1 min the first time
    if (attempt && typeof tierRe === 'function') break;
    if (attempt) { await b.eval(`document.querySelector('.vs-x') && document.querySelector('.vs-x').click()`); await openUpgrade(b); }
    if (typeof tierRe === 'function') await tierRe(b);   // a page's own "pay" button (the Family Express maker)
    else await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-tier')].find(x => ${tierRe}.test(x.textContent)).click()`);
    opened = await waitFrame(b, 'Total Amount|Price Summary', 120000);
  }
  if (!opened) return 'checkout did not open; sheet: ' + (await sheet(b)).slice(0, 120) + ' | iframe: ' + (await b.eval(`!!document.querySelector('iframe.razorpay-checkout-frame')`)) + ' | frame text: ' + (await frameText(b) || '').slice(0, 80);
  await type(b, 'input[name=contact]', CONTACT);
  await clickText(b, '^Continue$');
  if (!(await waitFrame(b, 'Payment Options|Cards', 30000))) return 'no payment options';
  await clickText(b, '^Cards?$');
  await type(b, 'input[name="card.number"]', CARD[0]); await type(b, 'input[name="card.expiry"]', CARD[1]); await type(b, 'input[name="card.cvv"]', CARD[2]);
  const typed = await b.eval(`JSON.stringify(['card.number', 'card.expiry', 'card.cvv'].map(n => (${FR}.querySelector('input[name="' + n + '"]') || {}).value))`);
  if (process.env.DEBUG) console.log('      card fields:', typed);
  await clickText(b, '^Continue$');
  // Razorpay's screens vary (A/B builds): react to what shows until the test bank pop-up opens (max 2 min)
  for (let t = 0; t < 240; t++) {
    const txt = await frameText(b) || '';
    const popupOpen = (await (await fetch(`http://127.0.0.1:${b.port}/json/list`)).json()).some(x => x.type === 'page' && x.url.includes('mocksharp'));
    if (popupOpen) return true;
    if (/Pay on bank/i.test(txt)) { await clickText(b, '^Pay on bank'); await sleep(1500); continue; }
    if (/Maybe later/i.test(txt)) { await clickText(b, '^Maybe later$'); await sleep(1500); continue; }
    if (/Skip OTP/i.test(txt)) { await clickText(b, '^Skip OTP$'); await sleep(1500); continue; }
    if (/Save this card as per RBI/i.test(txt)) { await clickText(b, '^Continue$'); await sleep(1500); continue; }   // newer variant of "save card?
    await sleep(500);
  }
  return 'the test bank page never opened; checkout shows: ' + (await frameText(b)).split(String.fromCharCode(10)).filter(l => l.trim().length > 2).slice(-6).join(' | ');
}
/** close Razorpay Checkout completely: "Go back" until it closes (answers a "cancel?" question with yes) */
export async function closeCheckout(b) {
  for (let k = 0; k < 8; k++) {
    if (!(await b.eval(`(() => { const f = document.querySelector('iframe.razorpay-checkout-frame'); return !!(f && f.offsetParent !== null); })()`))) return true;
    if (/exit|cancel/i.test(await frameText(b) || '') && await clickText(b, '^(Yes, exit|Yes|Yes, cancel|Cancel payment)$')) { await sleep(1500); continue; }
    if (process.env.DEBUG) console.log('      close step', k, 'labels:', await b.eval(`JSON.stringify([...${FR}.querySelectorAll('[aria-label]')].filter(e => e.offsetParent).map(e => e.getAttribute('aria-label')).filter(Boolean))`));
    const p = await pos(b, `d => [...d.querySelectorAll('[aria-label="Close"],[aria-label="Go back"],[aria-label="Close Checkout"]')].find(e => e.offsetParent)`);
    if (p) { await tap(b, p); await sleep(1500); continue; }
    // no labelled control: Escape, then an unlabelled header button (the back arrow)
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await sleep(1500);
    if (!(await b.eval(`(() => { const f = document.querySelector('iframe.razorpay-checkout-frame'); return !!(f && f.offsetParent !== null); })()`))) return true;
    if (process.env.DEBUG) console.log('      unlabelled buttons:', await b.eval(`JSON.stringify([...${FR}.querySelectorAll('button,[role=button]')].filter(e => e.offsetParent && !(e.innerText || '').trim()).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }))`));
    const hb = await pos(b, `d => [...d.querySelectorAll('button,[role=button]')].filter(e => e.offsetParent && !(e.innerText || '').trim()).filter(e => e.getBoundingClientRect().top < 80).sort((x, y) => x.getBoundingClientRect().left - y.getBoundingClientRect().left)[0]`);
    if (!hb) break;
    await tap(b, hb); await sleep(1500);
  }
  return !(await b.eval(`(() => { const f = document.querySelector('iframe.razorpay-checkout-frame'); return !!(f && f.offsetParent !== null); })()`));
}
export const store = b => b.eval(`JSON.parse(localStorage.getItem('vq-pay') || 'null')`);
export const payload = t => JSON.parse(Buffer.from(String(t).split('.')[0], 'base64url').toString());
export const ui = b => b.eval(`JSON.stringify({ badge: !document.getElementById('proBadge').hidden && document.getElementById('proBadge').textContent, voice: !document.getElementById('voiceBox').hidden, qr: !document.getElementById('qrB').hidden, photos: document.getElementById('phMax').textContent })`).then(JSON.parse);
export const shot = async (b, dir, n) => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(dir, n), Buffer.from(r.data, 'base64')); };
