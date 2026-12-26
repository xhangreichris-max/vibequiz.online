// test_flow.mjs: drives the built New Year pages (python -m http.server on dist/) at phone width and saves screenshots.
//   node newyear/tools/test_flow.mjs <out dir> [port]
// Maker (5 steps) → making → share → receiver (ribbon drag, gold foil scratch, midnight with a mocked clock: >24 h,
// <24 h, last 10 s auto-open, already 2027), Everyone mode, Send one back. Never uploads a photo, never loads ads
// (the test browser maps the ad host to 127.0.0.1).
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [OUT = 'ny-shots', PORT = '8790'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`;
const b = await launch(12180);
for (const d of ['Runtime', 'Page', 'Log']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const errors = [], results = [];
b.on(m => {
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
});
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' · ' + extra : ''}`); };
const shot = async name => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, name + '.png'), Buffer.from(s.data, 'base64')); };
const ev = js => b.eval(js);
const click = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;e.click();return true})()`);
const type = async (sel, text) => { await ev(`document.querySelector(${JSON.stringify(sel)}).focus()`); await b.send('Input.insertText', { text }); };
const center = sel => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.height]})()`);
async function drag(x0, y0, x1, y1, steps = 12) {
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= steps; i++) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps, button: 'left', buttons: 1 }); await sleep(16); }
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', buttons: 0, clickCount: 1 });
}
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let nav = 0;
const rxLink = (o, q = '') => `${BASE}/newyear/c/${q ? q + '&' : '?'}t=${++nav}#n1.${b64(o)}`;
const cardState = () => ev(`(()=>{const c=document.querySelector('#rxStage .card');return c?c.className:''})()`);

// ---------- gallery ----------
await b.goto(`${BASE}/newyear/`); await sleep(1800);
await shot('01-gallery');
const allTiles = await ev(`document.querySelectorAll('#grid .tile').length`);
ok('gallery shows cards', allTiles >= 6, allTiles + ' cards');
await click('#fRel .chip[data-v="Love"]'); await sleep(300);
ok('relation filter narrows', await ev(`document.querySelectorAll('#grid .tile').length`) < allTiles);
await click('#fRel .chip[data-v="All"]');

// ---------- maker ----------
await b.goto(`${BASE}/newyear/make/?card=04-burgundy-velvet&rel=Friend`); await sleep(1500);
await shot('02-maker-card');
await click('#next'); await sleep(300);
await type('#to', 'Emma'); await type('#from', 'Jack'); await sleep(400);
await shot('03-maker-who');
await click('#next'); await sleep(300); await shot('04-maker-message');
await click('#next'); await sleep(300); await shot('05-maker-photo');
await click('#next'); await sleep(900); await shot('06-maker-reveal');
ok('preview card wrapped on reveal step', (await ev(`document.querySelector('#prevStage .card').className`)).includes('wrapped'));
await click('#next'); await sleep(700); await shot('07-making');
await sleep(3200); await shot('08-share');
const link = await ev(`document.getElementById('openRx').href`);
ok('share link made', /\/newyear\/c\/#n1\./.test(link), link.slice(0, 80) + '…');
ok('WhatsApp text', decodeURIComponent(await ev(`document.getElementById('wa').href`)).includes('Jack sent you a New Year gift. Tap to open:'));

// ---------- receiver: ribbon ----------
await b.goto(link.replace('https://vibequiz.online', BASE)); await sleep(1500);
await shot('09-rx-ribbon-wrapped');
let [cx, cy, w, h] = await center('#rxStage');
await drag(cx, cy, cx + w * 0.25, cy + h * 0.18, 14); await sleep(1600);
await shot('10-rx-ribbon-opening');
await sleep(5000); await shot('11-rx-ribbon-open');
ok('ribbon drag opens', (await cardState()).includes('open'));
ok('after-reveal actions shown', await ev(`document.getElementById('after').classList.contains('on')`));
await click('#fortBtn'); await sleep(900);
await ev(`document.getElementById('after').scrollIntoView({block:'start'})`); await sleep(300); await shot('12-rx-after');
const back = await ev(`document.getElementById('sendBack').href`);
ok('send-one-back label', (await ev(`document.getElementById('sendBack').textContent`)) === 'Send one back to Jack');

// ---------- send one back ----------
await b.goto(back.replace('https://vibequiz.online', BASE)); await sleep(1500);
const names = await ev(`[document.getElementById('to').value,document.getElementById('from').value]`);
ok('send one back swaps names', names[0] === 'Jack' && names[1] === 'Emma', names.join(' / '));
await shot('13-sendback-maker');

// ---------- receiver: hold + tap twice ----------
const base = { c: '01-black-gold-crystal', w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'Another year of terrible ideas and great memories.', m: 'ribbon', mu: 'none' };
await b.goto(rxLink(base)); await sleep(1200); [cx, cy] = await center('#rxStage');
await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', buttons: 1, clickCount: 1 }); await sleep(800);
await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy, button: 'left', buttons: 0, clickCount: 1 }); await sleep(800);
ok('ribbon long-press opens', (await cardState()).includes('gone'));
await b.goto(rxLink(base)); await sleep(1200);
for (let i = 0; i < 2; i++) { await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy + 100, button: 'left', buttons: 1, clickCount: 1 }); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy + 100, button: 'left', buttons: 0, clickCount: 1 }); await sleep(250); }
await sleep(600);
ok('ribbon tap twice opens', (await cardState()).includes('gone'));

// ---------- receiver: gold foil ----------
await b.goto(rxLink({ ...base, c: '02-champagne-pearl', m: 'foil' })); await sleep(1400);
await shot('14-rx-foil-wrapped');
[cx, cy, w, h] = await center('#rxStage');
for (let row = 0; row < 9; row++) { const y = cy - h * 0.42 + row * h * 0.105; await drag(cx - w * 0.45, y, cx + w * 0.45, y, 10); if ((await cardState()).includes('open') || (await cardState()).includes('gone')) break; }
await sleep(900); await shot('15-rx-foil-scratched');
ok('foil scratch opens', /gone|open/.test(await cardState()));
await sleep(5200); await shot('16-rx-foil-open');

// ---------- receiver: midnight (mocked clock) ----------
const mid = { ...base, c: '09-midnight-clock', m: 'midnight' };
await b.goto(rxLink(mid, '?now=2026-12-26T12:00:00')); await sleep(1300);
await shot('17-rx-midnight-days');
ok('midnight >24h shows days', /DAYS/.test(await ev(`document.querySelector('.cd b').textContent`)), await ev(`document.querySelector('.cd b').textContent`));
ok('midnight >24h offers Open early', (await ev(`document.querySelector('.cdb').textContent`)) === 'Open early');
await b.goto(rxLink(mid, '?now=2026-12-31T20:00:00')); await sleep(1300);
await shot('18-rx-midnight-hours');
ok('midnight <24h shows clock', /^0?3:59:5\d$|^03:59:5\d$/.test(await ev(`document.querySelector('.cd b').textContent`)), await ev(`document.querySelector('.cd b').textContent`));
await b.goto(rxLink(mid, '?now=2026-12-31T23:59:53')); await sleep(1300);
await shot('19-rx-midnight-last10');
await sleep(7500);
ok('midnight auto-opens at 00:00', /gone|open/.test(await cardState()));
await sleep(3000); await shot('20-rx-midnight-opened');
await b.goto(rxLink(mid, '?now=2027-01-01T09:00:00')); await sleep(1300);
ok('after midnight opens normally (ribbon)', (await cardState()).includes('m-ribbon'));

// ---------- Everyone mode ----------
const all = { c: '03-emerald-frost', w: 'all', fr: 'Jack', n: 'Wishing all of you a year full of health, laughter and good news. Happy New Year!', m: 'ribbon', mu: 'none' };
await b.goto(rxLink(all)); await sleep(1200); [cx, cy, w, h] = await center('#rxStage');
await drag(cx, cy, cx - w * 0.3, cy - h * 0.2, 14); await sleep(6000);
await shot('21-rx-everyone-open');
ok('everyone: wishing you all', (await ev(`document.querySelector('.nm').textContent`)) === 'WISHING YOU ALL');
ok('everyone: make your own', (await ev(`document.getElementById('sendBack').textContent`)) === 'Make your own card');
await b.goto(`${BASE}/newyear/make/?card=03-emerald-frost&rel=Everyone`); await sleep(1400);
for (let i = 0; i < 4; i++) { await click('#next'); await sleep(200); }
await type('#from2', 'Jack'); await sleep(200);
for (let i = 0; i < 3; i++) { await click('#next'); await sleep(250); }
await sleep(500); await shot('22-maker-everyone-reveal');
ok('everyone: midnight disabled', await ev(`document.querySelector('#opts [data-m="midnight"]').disabled`));
await click('#next'); await sleep(4200); await shot('23-share-everyone');
ok('everyone: Status video is the main button', (await ev(`document.getElementById('dlFull').className`)).includes('pri'));

// ---------- bad link ----------
await b.goto(`${BASE}/newyear/c/#n1.broken`); await sleep(900);
ok('bad link message', await ev(`document.getElementById('vBad').classList.contains('on')`));

writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nconsole errors:\n' + (errors.join('\n') || 'none') + '\n');
console.log(results.join('\n')); console.log('console errors:', errors.length ? errors : 'none');
b.close(); process.exit(0);
