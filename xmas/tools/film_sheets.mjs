// film_sheets.mjs: Phase A check of the 3D film port against the approved reference.
// For every style: renders t = 1.6, 2.9, 4.1, 8.2, 9.6, 19.2, 28.2 in the reference (xmas/_ref/film-reference/index.html)
// and in the port (xmas/public/lab/film.html), saves a side-by-side contact sheet (reference | port) per style to
// xmas/_ref/sheets/ (git-ignored), computes a pixel difference per frame, and collects console errors.
// Then sweeps every style 0..30 s (and every theme) in the port and reports any error.
//
//   python -m http.server 8766        (from the repo root, in another terminal)
//   node xmas/tools/film_sheets.mjs [only=tree,globe] [sweep=0]
// The fonts differ on purpose (self-hosted faces + system UI instead of Google Fonts), so text never matches
// pixel for pixel: the diff uses a tolerance and the sheets are for a visual check.

import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'xmas', '_ref', 'sheets'); mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:8766';
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const STYLES = (arg('only') || 'garland,tree,polaroid,carousel,stars,advent,globe,train,lanterns,book,dinner').split(',');
const TIMES = [1.6, 2.9, 4.1, 8.2, 9.6, 19.2, 28.2];
const TOL = 6;          // % mean absolute difference allowed per frame (fonts and anti-aliasing differ)
process.env.CHROME_ARGS = (process.env.CHROME_ARGS || '') + ' --use-angle=swiftshader --enable-unsafe-swiftshader --window-size=800,1400';

async function open(port, url) {
  const b = await launch(port); const errors = [];
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  });
  await b.send('Runtime.enable'); await b.send('Page.enable'); await b.goto(url);
  for (let i = 0; i < 600 && !(await b.eval('!!window.__ready')); i++) await sleep(200);
  if (!(await b.eval('!!window.__ready'))) throw new Error('not ready: ' + url + '\n' + errors.join('\n'));
  return { b, errors };
}
const grab = "document.querySelector('#cv').toDataURL('image/jpeg', .86)";

const PORT0 = 9400 + (process.pid % 250) * 2;   // fresh debugging ports per run (a dying Chrome from the last run can still hold the old ones)
const ref = await open(PORT0, `${BASE}/xmas/_ref/film-reference/index.html`);
const port = await open(PORT0 + 1, `${BASE}/xmas/public/lab/film.html`);
console.log('both pages ready');

/* comparison + sheet drawing run inside the port's browser (no npm image libraries) */
await port.b.eval(`window.__cmp = async (a, b) => {
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; });
  const [A, B] = await Promise.all([load(a), load(b)]); const w = 90, h = 160, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true });
  x.drawImage(A, 0, 0, w, h); const da = x.getImageData(0, 0, w, h).data; x.drawImage(B, 0, 0, w, h); const db = x.getImageData(0, 0, w, h).data;
  let s = 0, big = 0; for (let i = 0; i < da.length; i += 4) { const d = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3; s += d; if (d > 48) big++; }
  return { mean: +(s / (w * h) / 255 * 100).toFixed(2), big: +(big / (w * h) * 100).toFixed(1) };
};
window.__sheet = async (title, pairs) => {
  const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = s; });
  const cw = 240, ch = 427, gap = 6, pw = cw * 2 + gap, cols = 4, rows = Math.ceil(pairs.length / cols), pad = 16, head = 56, lab = 30;
  const c = document.createElement('canvas'); c.width = pad * 2 + cols * pw + (cols - 1) * 24; c.height = head + rows * (ch + lab + 18) + pad; const x = c.getContext('2d');
  x.fillStyle = '#1d1f26'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#f3ead8'; x.font = '800 24px system-ui'; x.fillText(title, pad, 36);
  x.font = '600 14px system-ui'; x.fillStyle = '#9aa3b4'; x.fillText('left: reference · right: port', c.width - 230, 36);
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i], X = pad + (i % cols) * (pw + 24), Y = head + Math.floor(i / cols) * (ch + lab + 18);
    const [A, B] = await Promise.all([load(p.ref), load(p.port)]); x.drawImage(A, X, Y + lab, cw, ch); x.drawImage(B, X + cw + gap, Y + lab, cw, ch);
    x.fillStyle = p.ok ? '#8fd18f' : '#ff8a80'; x.font = '700 15px system-ui'; x.fillText('t = ' + p.t + ' s   diff ' + p.mean + ' %  (' + p.big + ' % px)', X, Y + 20);
  }
  return c.toDataURL('image/png');
};`);

const summary = [];
const REF_URL = `${BASE}/xmas/_ref/film-reference/index.html`;
for (const st of STYLES) {
  /* a fresh reference page per style = exactly the approved "open, then Play" state (the reference's buildSpace adds
     the heart dust again on every prep, so a page reused across styles drifts brighter) */
  await ref.b.goto(REF_URL); for (let i = 0; i < 600 && !(await ref.b.eval('!!window.__ready')); i++) await sleep(200);
  await ref.b.eval(`(async () => { window.__style(${JSON.stringify(st)}); await window.__prep(); return 1; })()`);
  await port.b.eval(`window.__style(${JSON.stringify(st)})`);
  const pairs = [];
  for (const t of TIMES) {
    const r = await ref.b.eval(`(async () => { await window.__shot(${t}); return ${grab}; })()`);
    const p = await port.b.eval(`(() => { window.__shot(${t}); return ${grab}; })()`);
    const d = await port.b.eval(`window.__cmp(${JSON.stringify(r)}, ${JSON.stringify(p)})`);
    pairs.push({ t, ref: r, port: p, ...d, ok: d.mean <= TOL });
  }
  const png = await port.b.eval(`window.__sheet(${JSON.stringify(st)}, ${JSON.stringify(pairs)})`);
  writeFileSync(join(OUT, `${st}.png`), Buffer.from(png.split(',')[1], 'base64'));
  const worst = Math.max(...pairs.map(p => p.mean)), avg = pairs.reduce((a, p) => a + p.mean, 0) / pairs.length;
  summary.push({ st, avg: +avg.toFixed(2), worst, fails: pairs.filter(p => !p.ok).map(p => `${p.t}s:${p.mean}%`) });
  console.log(`${pairs.every(p => p.ok) ? 'PASS' : 'FAIL'}  ${st.padEnd(9)} avg ${avg.toFixed(2)} %  worst ${worst} %  ${pairs.map(p => p.t + 's ' + p.mean).join(' · ')}`);
}

/* the keepsake at 28.2 s in every style (port), side by side: the message and the signature must be readable */
if (arg('keep') !== '0') {
  const shots = [];
  for (const st of ['garland', 'tree', 'polaroid', 'carousel', 'stars', 'advent', 'globe', 'train', 'lanterns', 'book']) { await port.b.eval(`window.__style(${JSON.stringify(st)})`); shots.push({ st, src: await port.b.eval(`(() => { window.__shot(28.2); return ${grab}; })()`) }); }
  const png = await port.b.eval(`(async s => { const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; }); const cw = 360, ch = 640, c = document.createElement('canvas'); c.width = cw * 5 + 60; c.height = ch * 2 + 90; const x = c.getContext('2d'); x.fillStyle = '#1d1f26'; x.fillRect(0, 0, c.width, c.height); x.font = '700 18px system-ui';
    for (let i = 0; i < s.length; i++) { const X = 10 + (i % 5) * (cw + 10), Y = 34 + Math.floor(i / 5) * (ch + 44); x.fillStyle = '#f3ead8'; x.fillText(s[i].st + ' · t = 28.2 s (port)', X, Y - 8); x.drawImage(await load(s[i].src), X, Y, cw, ch); } return c.toDataURL('image/png'); })(${JSON.stringify(shots)})`);
  writeFileSync(join(OUT, 'keepsake-28.2.png'), Buffer.from(png.split(',')[1], 'base64')); console.log('keepsake strip: keepsake-28.2.png');
}

/* every style 0..30 s and every theme in the port: no console errors */
if (arg('sweep') !== '0') {
  const before = port.errors.length;
  for (const st of [...STYLES, 'naughty']) {
    await port.b.eval(`window.__style(${JSON.stringify(st)})`);
    await port.b.eval(`(() => { for (let t = 0; t <= 30.001; t += 0.5) window.__shot(+t.toFixed(2)); return 1; })()`);
  }
  for (const th of ['velvet', 'goldnight', 'snowy', 'kraft', 'nativity']) for (const st of STYLES) {
    await port.b.eval(`window.__style(${JSON.stringify(st)}, { theme: ${JSON.stringify(th)} })`);
    await port.b.eval(`(() => { for (const t of [.5, 4, 10, 20, 23, 28.5]) window.__shot(t); return 1; })()`);
  }
  const errs = port.errors.slice(before);
  console.log(errs.length ? `FAIL  sweep: ${errs.length} console error(s)\n  ` + [...new Set(errs)].slice(0, 10).join('\n  ') : `PASS  sweep: ${STYLES.length + 1} styles × 61 frames + 5 themes × ${STYLES.length} styles × 6 frames, no console errors`);
}
console.log(port.errors.length ? 'port errors:\n  ' + [...new Set(port.errors)].slice(0, 10).join('\n  ') : 'port: no console errors');
console.log(ref.errors.length ? 'reference errors (for info):\n  ' + [...new Set(ref.errors)].slice(0, 5).join('\n  ') : 'reference: no console errors');
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));
ref.b.close(); port.b.close();
console.log(`sheets: ${OUT}`);
process.exit(0);
