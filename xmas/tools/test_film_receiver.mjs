// test_film_receiver.mjs: Phase C, the receiver of a film link (/xmas/pro/#f1.…), in fresh browsers.
//   python build.py && node xmas/tools/serve.mjs 8765 dist      (repo root, another terminal)
//   node xmas/tools/test_film_receiver.mjs <out dir>
// Links are built here (no uploads): photos from Cloudinary + voice / song are covered by test_photo_links.mjs and
// test_pro_audio.mjs. Checks: cover + "▶ Tap to open" → the film → the keepsake with 🔁 Replay · 💾 Save card (a real
// 720×1280 PNG download) · 🎄 Make your own (→ /xmas/) · deleted photo ids → church paintings, captions kept (EN +
// Tangkhul) · empty message → the default one · Dinner Table family · no WebGL → the static keepsake · a broken link ·
// an old p3 link still opens the 2D card · noindex.

import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = process.env.BASE || 'http://localhost:8765';
const OUT = resolve(process.argv[2] || '.'); mkdirSync(OUT, { recursive: true });
const here = dirname(fileURLToPath(import.meta.url));
globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ||= s => Buffer.from(s, 'base64').toString('binary');
const { encodeFilm, encodePro } = await import(pathToFileURL(join(here, '..', 'public', 'js', 'core', 'payload.js')).href);
const TK = 'Ringkapha Christmaas ngasarano';
const GL = '--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required';
let fail = 0, port = 9400 + (process.pid % 200);
const check = (ok, m) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); };

async function open(url, { args = GL } = {}) {
  process.env.CHROME_ARGS = args; const b = await launch(port++); b.errs = [];
  b.on(m => { if (m.method === 'Runtime.exceptionThrown') b.errs.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text); });
  await b.send('Page.enable'); await b.send('Runtime.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 780, deviceScaleFactor: 1, mobile: true });
  await b.goto(url);
  for (let i = 0; i < 120 && !(await b.eval(`!document.getElementById('openB').hidden || !document.getElementById('broken').hidden || !document.getElementById('sealB').hidden || document.getElementById('loading').hidden`)); i++) await sleep(250);
  return b;
}
const shot = async (b, n) => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n), Buffer.from(r.data, 'base64')); };
const filmUrl = c => `${BASE}/xmas/pro/#${encodeFilm({ t: 'velvet', to: 'Anna', from: 'Chris', s: 4242, ...c })}`;
async function tapAndWait(b) {
  await b.eval(`document.getElementById('openB').click()`);
  for (let i = 0; i < 480 && !(await b.eval(`!!(window.__filmRx && __filmRx.film && !document.getElementById('fv').hidden)`)); i++) await sleep(250);
}

/* 1) no photos: cover → tap → film → keepsake + buttons; Save card */
{
  const b = await open(filmUrl({ st: 'tree', msg: '' }));
  const idle = JSON.parse(await b.eval(`JSON.stringify({ open: !document.getElementById('openB').hidden, text: document.getElementById('openB').textContent, loading: !document.getElementById('loading').hidden, title: document.title, noindex: !!document.querySelector('meta[name=robots][content*=noindex]'), film: !!(window.__filmRx && __filmRx.film) })`));
  await shot(b, 'rx-1-cover.png');
  check(idle.open && idle.text === '▶ Tap to open' && !idle.loading && /Anna/.test(idle.title) && idle.noindex, `idle: theme cover + "${idle.text}", title "${idle.title}", noindex`);
  await tapAndWait(b);
  const st = JSON.parse(await b.eval(`JSON.stringify({ playing: __filmRx.film.time() >= 0, style: __filmRx.film.F.style, n: __filmRx.film.F.PRINTS.length, msg: __filmRx.film.F.state.msg, caps: __filmRx.film.F.MEM.filter(m => m.text).length })`));
  check(st.playing && st.style === 'tree' && st.n === 3 && /^Dear Anna/.test(st.msg) && st.caps === 0, `tap → the film plays: ${st.style}, ${st.n} church paintings, no captions, empty message → default ("${st.msg.slice(0, 32)}…")`);
  await sleep(3000); await shot(b, 'rx-2-playing.png');
  for (let i = 0; i < 180 && (await b.eval(`document.getElementById('ends').hidden`)); i++) await sleep(250);
  const end = JSON.parse(await b.eval(`JSON.stringify({ ends: !document.getElementById('ends').hidden, save: !document.getElementById('saveB').hidden, make: document.getElementById('makeB').textContent, href: new URL(document.getElementById('makeB').href).pathname, replay: !!document.getElementById('replayB') })`));
  await shot(b, 'rx-3-keepsake.png');
  check(end.ends && end.save && end.make === '🎄 Make your own' && end.href === '/xmas/' && end.replay, `end (30 s): keepsake + 🔁 Replay · 💾 Save card · "${end.make}" → ${end.href}`);
  const dl = join(OUT, 'dl'); rmSync(dl, { recursive: true, force: true }); mkdirSync(dl, { recursive: true });
  await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await b.eval(`document.getElementById('saveB').click()`);
  let f = null; for (let i = 0; i < 40 && !f; i++) { f = readdirSync(dl).find(x => x.endsWith('.png')); if (!f) await sleep(250); }
  const png = f && readFileSync(join(dl, f)), w = png && png.readUInt32BE(16), h = png && png.readUInt32BE(20);
  check(f === 'christmas-card-anna.png' && w === 720 && h === 1280 && png.length > 100000, `💾 Save card: downloads ${f} (${w}×${h}, ${png && Math.round(png.length / 1024)} KB)`);
  await b.eval(`document.getElementById('replayB').click()`);
  let rp = null; for (let i = 0; i < 40; i++) { rp = JSON.parse(await b.eval(`JSON.stringify({ t: __filmRx.film.time(), ends: !document.getElementById('ends').hidden })`)); if (rp.t >= 0 && rp.t < 8 && !rp.ends) break; await sleep(250); }
  check(rp.t >= 0 && rp.t < 8 && !rp.ends, `🔁 Replay plays the film again from the start (t = ${rp.t.toFixed(1)} s, end buttons hidden)`);
  check(!b.errs.length, `no errors (${b.errs.slice(0, 2).join(' | ') || 'none'})`);
  b.close();
}

/* 2) deleted photo ids → church paintings for those slots; captions kept (English + Tangkhul) */
{
  const b = await open(filmUrl({ st: 'globe', ph: ['deleted00000001', 'deleted00000002'], cp: ['Our first snowy evening together', TK], msg: 'Merry Christmas!' }));
  await tapAndWait(b);
  const r = JSON.parse(await b.eval(`JSON.stringify({ n: __filmRx.film.F.PRINTS.length, caps: __filmRx.film.F.MEM.map(m => m.text), latin: __filmRx.film.F.MEM.map(m => m.f.latin) })`));
  check(r.n === 2 && r.caps[0] === 'Our first snowy evening together' && r.caps[1] === TK && r.latin.every(Boolean), `deleted photos → 2 church paintings, captions kept: ${JSON.stringify(r.caps)} (Tangkhul in the Latin face)`);
  const png = await b.eval(`(async () => { const f = __filmRx.film; f.stop(); const { orbToT, puOf } = await import('/xmas/js/film/timeline.js'); f.frame(orbToT(puOf('globe', 1, 2) - .005)); return document.getElementById('fv').toDataURL('image/png'); })()`);
  writeFileSync(join(OUT, 'rx-4-tangkhul-caption.png'), Buffer.from(png.split(',')[1], 'base64'));
  b.close();
}

/* 3) Dinner Table: the family travels in the link */
{
  const b = await open(filmUrl({ st: 'dinner', fam: { n: 'Shangrei', m: ['Mom', 'Dad', 'Didi'] } }));
  await tapAndWait(b);
  const r = JSON.parse(await b.eval(`JSON.stringify({ st: __filmRx.film.F.style, fam: __filmRx.film.F.state.fam })`));
  check(r.st === 'dinner' && r.fam.name === 'Shangrei' && r.fam.members.join(',') === 'Mom,Dad,Didi', `Dinner Table link: ${JSON.stringify(r.fam)}`);
  b.close();
}

/* 4) no WebGL → the static keepsake (photo, name, message, signature) + the buttons */
{
  const b = await open(filmUrl({ st: 'tree' }), { args: '--disable-webgl --disable-3d-apis --autoplay-policy=no-user-gesture-required' });
  await b.eval(`document.getElementById('openB').click()`);
  for (let i = 0; i < 240 && (await b.eval(`document.getElementById('ends').hidden`)); i++) await sleep(250);
  const r = JSON.parse(await b.eval(`JSON.stringify({ ok: __filmRx.film && __filmRx.film.ok, ends: !document.getElementById('ends').hidden, save: !document.getElementById('saveB').hidden })`));
  await shot(b, 'rx-5-no-webgl.png');
  check(r.ok === false && r.ends && r.save, `no WebGL: the keepsake card right away, with the buttons (film.ok ${r.ok})`);
  b.close();
}

/* 5) a broken film link; an old p3 link still opens the 2D card */
{
  const b = await open(`${BASE}/xmas/pro/#f1.thisisnotavalidlink`);
  check(await b.eval(`!document.getElementById('broken').hidden && document.getElementById('openB').hidden`), 'broken #f1 link → "This card link looks incomplete"');
  b.close();
  const o = await open(`${BASE}/xmas/pro/#${encodePro({ t: 'goldnight', to: 'Anna', from: 'Chris', m: 'silent', s: 42 })}`);
  for (let i = 0; i < 80 && !(await o.eval(`document.getElementById('loading').hidden`)); i++) await sleep(250);
  check(await o.eval(`document.getElementById('loading').hidden && document.getElementById('openB').hidden && document.getElementById('fv').hidden && document.getElementById('broken').hidden`), 'old #p3 link → the 2D card (envelope), not the film');
  o.close();
}
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
