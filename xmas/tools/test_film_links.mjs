// test_film_links.mjs: Phase C acceptance: three real film links (1, 3 and 6 photos, mixed captions incl. Hindi and
// Arabic) opened in fresh browsers at phone size, plus an old p3 link.
//   python build.py && node xmas/tools/serve.mjs 8765 dist      (repo root, another terminal)
//   node xmas/tools/test_film_links.mjs <photos dir: p1..p6.jpg> <out dir>
// 6 test photos are uploaded to Cloudinary with the site's own upload code (unsigned preset) and deleted by id at the end.
// Per link: the poster (theme cover with the name, not black) · tap the poster / the button → the film · the photos come
// from Cloudinary, the captions arrive · the end: 🎁 Send <sender> a card back (biggest, on screen) · 💾 Save card (a
// real PNG) · 🎄 Make your own (/xmas/) · "Send back" opens the maker with the names swapped · no console errors.

import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const BASE = process.env.BASE || 'http://localhost:8765';
const PH = resolve(process.argv[2] || '.'), OUT = resolve(process.argv[3] || '.'); mkdirSync(OUT, { recursive: true });
const here = dirname(fileURLToPath(import.meta.url));
globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ||= s => Buffer.from(s, 'base64').toString('binary');
const { encodeFilm, encodePro } = await import(pathToFileURL(join(here, '..', 'public', 'js', 'core', 'payload.js')).href);
const W = 390, H = 844;   // a mid-size phone
const CAP = { en: 'Our first snowy evening together ❄️', hi: 'हमारी पहली बर्फ़ीली शाम', ar: 'أمسيتنا الثلجية الأولى', tk: 'Ringkapha Christmaas ngasarano', en2: 'That cosy night by the fire', hi2: 'दिसंबर की वो सैर' };
process.env.CHROME_ARGS = '--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required';
let fail = 0, port = 9600 + (process.pid % 150);
const check = (ok, m) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); };
async function browser() {
  const b = await launch(port++); b.errs = [];
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') b.errs.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') b.errs.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  });
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('Network.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
  return b;
}
const shot = async (b, n) => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n), Buffer.from(r.data, 'base64')); };

/* ---------- upload 6 test photos (the site's upload code, unsigned preset) ---------- */
const ids = [];
{
  const b = await browser(); await b.goto(`${BASE}/xmas/pro/make.html`);
  for (let i = 1; i <= 6; i++) {
    const b64 = readFileSync(join(PH, `p${i}.jpg`)).toString('base64');
    const id = await b.eval(`(async () => { const { upload } = await import('/xmas/js/pro/upload.js');   // a data: URL, as the maker sends photos
      const id = await upload('image', 'data:image/jpeg;base64,' + ${JSON.stringify(b64)}, 'photo.jpg', () => {});
      const { photoUrl } = await import('/xmas/js/core/site.js'); fetch(photoUrl(id), { mode: 'no-cors' }).catch(() => {}); return id; })()`);   // + the warm-up the maker does
    ids.push(id);
  }
  b.close();
  check(ids.length === 6 && ids.every(x => /^[a-z0-9]{6,32}$/.test(x)), `6 test photos uploaded to Cloudinary: ${ids.join(', ')}`);
}

const LINKS = [
  { name: '1 photo', tap: 'poster', c: { st: 'tree', t: 'velvet', to: 'Anna', from: 'Chris', msg: 'Merry Christmas, Anna! So glad you are in my life.', s: 101, ph: ids.slice(0, 1), cp: [CAP.en] } },
  { name: '3 photos', tap: 'button', c: { st: 'lanterns', t: 'goldnight', to: 'Meera', from: 'Arjun', s: 202, ph: ids.slice(0, 3), cp: [CAP.en, CAP.hi, CAP.ar] } },
  { name: '6 photos', tap: 'poster', c: { st: 'book', t: 'snowy', to: 'Priya', from: 'Rahul', msg: 'क्रिसमस की शुभकामनाएँ!', s: 303, ph: ids.slice(0, 6), cp: [CAP.en, CAP.hi, CAP.tk, CAP.ar, CAP.en2, CAP.hi2] } },
];
for (const L of LINKS) {
  const c = L.c, n = c.ph.length, b = await browser(), net = [];
  b.on(m => { if (m.method === 'Network.responseReceived' && /res\.cloudinary\.com\/b1zugz3r\/image/.test(m.params.response.url)) net.push(m.params.response.status); });
  const url = `${BASE}/xmas/pro/#${encodeFilm(c)}`;
  await b.goto(url);
  for (let i = 0; i < 120 && (await b.eval(`document.getElementById('openB').hidden`)); i++) await sleep(250);
  /* the poster: the theme cover (light, not a black screen), the name, the big button */
  const poster = JSON.parse(await b.eval(`(() => { const cv = document.getElementById('cv'), x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data; let s = 0, k = 0, lit = 0; for (let i = 0; i < d.length; i += 4 * 97) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; k++; if (v > 120) lit++; }
    const ob = document.getElementById('openB').getBoundingClientRect(); return JSON.stringify({ lum: s / k, lit: lit / k * 100, title: document.title, btn: document.getElementById('openB').textContent, btnH: Math.round(ob.height), btnW: Math.round(ob.width), loading: !document.getElementById('loading').hidden }); })()`));
  await shot(b, `links-${n}-poster.png`);
  check(poster.lum > 15 && poster.lit >= 2 && !poster.loading && poster.title.includes(c.to) && poster.btn === '▶ Tap to open' && poster.btnH >= 48, `${L.name}: poster = the ${c.t} cover (mean brightness ${poster.lum.toFixed(0)}, ${poster.lit.toFixed(0)} % bright pixels: not a black screen), "${poster.title}", big "${poster.btn}" (${poster.btnW}×${poster.btnH} px)`);
  /* start: a tap on the poster itself, or the button */
  if (L.tap === 'poster') {
    const r = JSON.parse(await b.eval(`JSON.stringify(document.getElementById('cv').getBoundingClientRect())`));
    for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: r.x + r.width / 2, y: r.y + r.height * .3, button: 'left', clickCount: 1 });
  } else await b.eval(`document.getElementById('openB').click()`);
  for (let i = 0; i < 480 && !(await b.eval(`!!(window.__filmRx && __filmRx.film && !document.getElementById('fv').hidden)`)); i++) await sleep(250);
  const st = JSON.parse(await b.eval(`JSON.stringify({ playing: __filmRx.film.time() >= 0, style: __filmRx.film.F.style, n: __filmRx.film.F.PRINTS.length, caps: __filmRx.film.F.MEM.map(m => m.text), rtl: __filmRx.film.F.MEM.map(m => m.f.rtl) })`));
  check(st.playing && st.style === c.st && st.n === n && JSON.stringify(st.caps) === JSON.stringify(c.cp) && net.filter(s => s === 200).length >= n,
    `${L.name}: ${L.tap === 'poster' ? 'a tap on the poster' : 'the button'} starts the ${st.style} film; ${st.n} photos (${net.filter(s => s === 200).length} from Cloudinary), captions ${JSON.stringify(st.caps.map(x => x.slice(0, 12)))}${st.rtl.some(Boolean) ? ', Arabic right-to-left' : ''}`);
  await sleep(4000); await shot(b, `links-${n}-playing.png`);
  /* the end */
  for (let i = 0; i < 200 && (await b.eval(`document.getElementById('ends').hidden`)); i++) await sleep(250);
  await sleep(600); await shot(b, `links-${n}-end.png`);
  const end = JSON.parse(await b.eval(`JSON.stringify(Object.fromEntries(['backB', 'saveB', 'makeB', 'replayB'].map(id => { const e = document.getElementById(id), r = e.getBoundingClientRect();
    return [id, { text: e.textContent, href: e.href || '', shown: !e.hidden && r.width > 0, area: Math.round(r.width * r.height), onScreen: r.bottom <= innerHeight && r.top >= 0 }]; })))`));
  const backQ = new URL(end.backB.href);
  const biggest = end.backB.area > end.saveB.area && end.backB.area > end.makeB.area;
  check(end.backB.shown && end.saveB.shown && end.makeB.shown && ['backB', 'saveB', 'makeB'].every(k => end[k].onScreen) && biggest,
    `${L.name}: end buttons on screen at ${W}×${H}: "${end.backB.text}" (biggest) · "${end.saveB.text}" · "${end.makeB.text}" · "${end.replayB.text}"`);
  check(backQ.pathname === '/xmas/pro/make.html' && backQ.searchParams.get('to') === c.from && backQ.searchParams.get('from') === c.to && new URL(end.makeB.href).pathname === '/xmas/',
    `${L.name}: Send back → ${backQ.pathname}?to=${backQ.searchParams.get('to')}&from=${backQ.searchParams.get('from')} (names swapped) · Make your own → /xmas/`);
  /* 💾 Save card */
  const dl = join(OUT, 'dl-' + n); rmSync(dl, { recursive: true, force: true }); mkdirSync(dl, { recursive: true });
  await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await b.eval(`document.getElementById('saveB').click()`);
  let f = null; for (let i = 0; i < 40 && !f; i++) { f = readdirSync(dl).find(x => x.endsWith('.png')); if (!f) await sleep(250); }
  const png = f && readFileSync(join(dl, f));
  check(png && png.readUInt32BE(16) === 720 && png.readUInt32BE(20) === 1280, `${L.name}: 💾 Save card → ${f} (720×1280, ${png && Math.round(png.length / 1024)} KB)`);
  const errsBefore = b.errs.slice();
  /* 🎁 Send back: the maker opens with the names swapped */
  await b.goto(end.backB.href);
  for (let i = 0; i < 120 && !(await b.eval(`!!window.__maker`)); i++) await sleep(250);
  const mk = JSON.parse(await b.eval(`JSON.stringify({ to: document.getElementById('to').value, from: document.getElementById('from').value })`));
  check(mk.to === c.from && mk.from === c.to, `${L.name}: the maker opens pre-filled: to "${mk.to}", from "${mk.from}"`);
  check(!errsBefore.length, `${L.name}: no console errors (${errsBefore.slice(0, 2).join(' | ') || 'none'})`);
  b.close();
}

/* ---------- an old p3 link still opens the 2D card ---------- */
{
  const b = await browser(); await b.goto(`${BASE}/xmas/pro/#${encodePro({ t: 'goldnight', to: 'Anna', from: 'Chris', m: 'silent', s: 42 })}`);
  for (let i = 0; i < 80 && !(await b.eval(`document.getElementById('loading').hidden`)); i++) await sleep(250);
  await sleep(1500); await shot(b, 'links-p3-old-card.png');
  const r = JSON.parse(await b.eval(`JSON.stringify({ seal: !!document.getElementById('sealB'), film: !document.getElementById('fv').hidden || !document.getElementById('openB').hidden, broken: !document.getElementById('broken').hidden, title: document.title })`));
  check(!r.film && !r.broken && /Anna/.test(r.title), `old #p3 link → the 2D card ("${r.title}"), not the film, no errors (${b.errs.length})`);
  b.close();
}

const r = spawnSync('python', ['-I', join(here, 'cloudinary_cleanup.py'), '--ids', ids.join(',')], { encoding: 'utf8' });
console.log('      cleanup:', (r.stdout || r.stderr).trim());
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
