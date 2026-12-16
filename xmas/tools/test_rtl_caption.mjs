// test_rtl_caption.mjs: an Arabic (right-to-left) memory caption through the real maker → the film.
// Adds 3 photos in /xmas/pro/make.html, captions photo 2 in Arabic, plays ▶ Preview film, checks the Noto Naskh Arabic
// face and the RTL flag, and saves the film frame where that caption shows (720×1280 PNG) + a close-up.
//   python -m http.server 8765 --directory dist
//   node xmas/tools/test_rtl_caption.mjs <photos dir> <out dir>
import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8765';
const PH = resolve(process.argv[2] || '.'), OUT = resolve(process.argv[3] || '.'); mkdirSync(OUT, { recursive: true });
const AR = 'أمسيتنا الثلجية الأولى';   // "our first snowy evening"
process.env.CHROME_ARGS = '--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required';
let fail = 0; const check = (ok, m) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); };
const b = await launch(9950 + (process.pid % 40)); await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('DOM.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 860, deviceScaleFactor: 1, mobile: true });
await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`);
for (let i = 0; i < 120 && !(await b.eval('!!window.__maker && !!document.querySelector("#themes .th")')); i++) await sleep(250);
await b.eval(`document.querySelector('#steps [data-step="3"]').click()`);
const r = await b.send('Runtime.evaluate', { expression: "document.getElementById('file')" });
await b.send('DOM.setFileInputFiles', { files: ['p1.jpg', 'p2.jpg', 'p3.jpg'].map(n => join(PH, n)), objectId: r.result.objectId });
for (let i = 0; i < 120 && (await b.eval('__maker.st.photos.length')) < 3; i++) await sleep(250);
await b.eval(`(() => { const x = document.querySelectorAll('#phs .fm-ph input')[1]; x.value = ${JSON.stringify(AR)}; x.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const dir = await b.eval(`getComputedStyle(document.querySelectorAll('#phs .fm-ph input')[1]).direction`);
check(dir === 'rtl', `the caption field types right-to-left for Arabic (dir=auto → ${dir})`);
await b.eval(`document.getElementById('playB').click()`);
for (let i = 0; i < 720 && !(await b.eval('!!(__maker.playing && __maker.film)')); i++) await sleep(250);
/* the Noto face comes from Google Fonts on demand; fontFor waits at most 2.5 s for its stylesheet, so on a cold cache it
   can still be arriving when the film starts: give it up to 6 s more before calling it missing */
const info = JSON.parse(await b.eval(`(async () => { const has = () => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Noto Naskh Arabic' && f.status === 'loaded');
  for (let i = 0; i < 30 && !has(); i++) { await document.fonts.load('500 30px "Noto Naskh Arabic"', ${JSON.stringify(AR)}).catch(() => {}); await new Promise(r => setTimeout(r, 200)); }
  const m = __maker.film.F.MEM[1]; return JSON.stringify({ rtl: m.f.rtl, fam: m.f.fam, text: m.text, face: has() }); })()`));
check(info.text === AR && info.rtl && info.face, `film caption 2: "${info.text}", font ${info.fam}, loaded ${info.face}, rtl ${info.rtl}`);
/* the frame in the middle of memory 2's close-up hold (Phase E: each photo is held, and its caption shows during the hold) */
const shot = JSON.parse(await b.eval(`(async () => { const film = __maker.film; film.stop(); const { memPlan } = await import('/xmas/js/film/timeline.js');
  const p = memPlan(film.F.style, film.F.PRINTS.length), t = 6.7 + 11.9 * (p.hs[1] + p.he[1]) / 2; film.frame(t); const cv = document.getElementById('cv');
  const k = document.createElement('canvas'); k.width = 720; k.height = 300; k.getContext('2d').drawImage(cv, 0, 940, 720, 300, 0, 0, 720, 300);
  return JSON.stringify({ t, full: cv.toDataURL('image/png'), crop: k.toDataURL('image/png') }); })()`));
writeFileSync(join(OUT, 'arabic-caption-film.png'), Buffer.from(shot.full.split(',')[1], 'base64'));
writeFileSync(join(OUT, 'arabic-caption-closeup.png'), Buffer.from(shot.crop.split(',')[1], 'base64'));
console.log(`      saved arabic-caption-film.png (t = ${shot.t.toFixed(2)} s) and arabic-caption-closeup.png in ${OUT}`);
b.close(); console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
