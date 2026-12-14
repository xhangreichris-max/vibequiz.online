// test_film_maker.mjs: Phase B, the film maker (/xmas/pro/make.html) end to end, with real Razorpay TEST payments.
//   python build.py && node xmas/tools/serve.mjs 8765 dist      (repo root, another terminal)
//   LIVE_API=1 node xmas/tools/test_film_maker.mjs <photos dir> <out dir>
// photos dir: p1..p6.jpg (mixed portrait / landscape / square) + broken.jpg (not an image).
// LIVE_API=1: the deployed vibequiz-pay Worker (TEST keys). Uploaded test photos are deleted at the end (by id).
//
// 1 free card: 10 style chips, Tree on, 9 locked (🔒 opens the upgrade sheet), no Dinner; previews load only
//   when the Style step opens · photos 1 → 3, the 4th refused (free 3), a broken file shows its own error,
//   orientation per photo, never cropped · captions EN / HI / Tangkhul, 300-character total cap + counter ·
//   reorder by dragging the handle and with the keyboard · ▶ Preview film plays · the link is #f1 (style, no photos)
// 2 Pro through Razorpay (test card → bank → Success), started from a locked style chip: that style is selected,
//   all 10 unlocked, 6 photos; captions in 4 languages incl. Arabic; film frames at each memory for a visual check
// 3 upload + link: ph (6 ids) + cp (6 captions) in the #f1 link, order kept · the printable QR card decodes
//   (OpenCV) for this link and for a long link (level L)
// 4 Family Pack through Razorpay: the Dinner Table chip appears, family name + members, fam in the link

import { sleep } from './cdp.mjs';
import { BASE, browser, waitSheet, bank, openSender, payToBank, store, shot as shotTo } from './rzp.mjs';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const PH = resolve(process.argv[2] || '.'), OUT = resolve(process.argv[3] || '.'); mkdirSync(OUT, { recursive: true });
process.env.EXTRA_CHROME_ARGS = '--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required';
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
const shot = (b, n) => shotTo(b, OUT, n);
const CAP = { en: 'Our first snowy evening together ❄️', hi: 'हमारी पहली बर्फ़ीली शाम', tk: 'Ringkapha Christmaas ngasarano', ar: 'أمسيتنا الثلجية الأولى' };
const MAKER = `${BASE}/xmas/pro/make.html?to=Anna&from=Chris`;
const uploadedIds = [];

const E = (b, js) => b.eval(`(async () => { ${js} })()`);
async function waitFor(b, js, ms = 30000) { for (let t = 0; t < ms; t += 250) { if (await b.eval(js)) return true; await sleep(250); } return false; }
async function setFiles(b, names) {
  await b.send('DOM.enable');
  const r = await b.send('Runtime.evaluate', { expression: "document.getElementById('file')" });
  await b.send('DOM.setFileInputFiles', { files: names.map(n => join(PH, n)), objectId: r.result.objectId });
}
const rows = b => b.eval(`JSON.stringify([...document.querySelectorAll('#phs .fm-ph')].map(r => (r.querySelector('small') || {}).textContent || ''))`).then(JSON.parse);
const ids = b => b.eval(`JSON.stringify(__maker.st.photos.map(p => p.id))`).then(JSON.parse);
const step = (b, k) => b.eval(`document.querySelector('#steps [data-step="${k}"]').click()`);
const chips = b => b.eval(`JSON.stringify([...document.querySelectorAll('#styles .fm-st')].map(x => ({ id: x.dataset.style, on: x.classList.contains('on'), locked: x.classList.contains('locked'), src: x.querySelector('img').getAttribute('src') || '', loaded: x.querySelector('img').naturalWidth })))`).then(JSON.parse);
const decoded = b => E(b, `const { decodeFilm } = await import('/xmas/js/core/payload.js'); return JSON.stringify(decodeFilm(__maker.link().split('#')[1]));`).then(JSON.parse);
async function setCaption(b, i, text) { await b.eval(`(() => { const x = document.querySelectorAll('#phs .fm-ph input')[${i}]; x.value = ${JSON.stringify(text)}; x.dispatchEvent(new Event('input', { bubbles: true })); })()`); }
async function dragHandle(b, from, to) {
  const p = JSON.parse(await b.eval(`JSON.stringify([...document.querySelectorAll('#phs .fm-ph[data-i]')].map(r => { const h = r.querySelector('.fm-h').getBoundingClientRect(), b = r.getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.top + h.height / 2, top: b.top, bot: b.bottom }; }))`));
  await b.eval(`document.querySelectorAll('#phs .fm-ph[data-i]')[${Math.min(from, to)}].scrollIntoView({ block: 'center' })`); await sleep(300);
  const q = JSON.parse(await b.eval(`JSON.stringify([...document.querySelectorAll('#phs .fm-ph[data-i]')].map(r => { const h = r.querySelector('.fm-h').getBoundingClientRect(), b = r.getBoundingClientRect(); return { x: h.left + h.width / 2, y: h.top + h.height / 2, top: b.top, bot: b.bottom }; }))`)); p.splice(0, p.length, ...q);
  const a = p[from], ty = to < from ? p[to].top + 4 : p[to].bot - 4;
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: a.x, y: a.y, button: 'left', clickCount: 1 });
  for (let k = 1; k <= 8; k++) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x, y: a.y + (ty - a.y) * k / 8, button: 'left', buttons: 1 }); await sleep(30); }
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: a.x, y: ty, button: 'left', clickCount: 1 });
  await sleep(300);
}
/** Film frames at each memory (where the caption shows), as one JPEG strip for a visual check. */
async function memoryFrames(b, name) {
  const png = await E(b, `
    const film = __maker.film; film.stop(); const { orbToT, puOf } = await import('/xmas/js/film/timeline.js');
    const n = film.F.PRINTS.length, st = film.F.style, cv = document.getElementById('cv'), W = 270, H = 480;
    const k = document.createElement('canvas'); k.width = W * n + 8 * (n - 1); k.height = H; const x = k.getContext('2d');
    for (let i = 0; i < n; i++) { film.frame(orbToT(puOf(st, i, n) - .005)); x.drawImage(cv, i * (W + 8), 0, W, H); }
    return k.toDataURL('image/jpeg', .85);`);
  writeFileSync(join(OUT, name), Buffer.from(png.split(',')[1], 'base64'));
}
async function previewPlays(b) {
  await b.eval(`document.getElementById('playB').click()`);
  const ok = await waitFor(b, `!!(window.__maker && __maker.playing && __maker.film)`, 180000);
  if (!ok) console.log('      preview did not start:', await b.eval(`JSON.stringify({ btn: document.getElementById('playB').textContent, disabled: document.getElementById('playB').disabled, loading: !document.getElementById('fmLoad').hidden, toast: document.getElementById('toast').textContent, ov: document.querySelectorAll('.vs-ov').length })`), '| errors:', b.errs.slice(-5).join(' || '));
  await sleep(2500); return ok;
}
async function payFrom(b, tierRe, chip) {
  await step(b, 1); await b.eval(`document.querySelector('#styles .fm-st[data-style="${chip}"]').click()`);
  if (!(await waitFor(b, `!!document.querySelector('.vs-sheet .vs-tier')`, 20000))) return 'no upgrade sheet';
  const r = await payToBank(b, tierRe); if (r !== true) return r;
  if (!(await bank(b, 'Success'))) return 'bank page: no Success button';
  const s = await waitSheet(b, 'unlocked|not confirmed|didn'); await shot(b, `film-paid-${chip}.png`);
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Continue')?.click()`); await sleep(600);
  return /unlocked/i.test(s) ? true : 'sheet: ' + s.slice(0, 100);
}
function decodeQr(pngPath) {
  const r = spawnSync('python', ['-I', '-c', 'import cv2,sys\nim=cv2.imread(sys.argv[1])\nt,_,_=cv2.QRCodeDetector().detectAndDecode(im)\nsys.stdout.write(t)', pngPath], { encoding: 'utf8' });
  return r.stdout;
}

const errsOf = b => { b.errs = []; b.on(m => { if (m.method === 'Runtime.exceptionThrown') b.errs.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') b.errs.push(m.params.args.map(a => a.value ?? a.description).join(' ')); }); return b; };
let b = { errs: [] };
if (!process.env.FAMILY_ONLY) {
/* ================= 1) free card ================= */
b = errsOf(await browser()); await openSender(b, MAKER);
await b.send('Network.enable');
let previewReq = 0; b.on(m => { if (m.method === 'Network.requestWillBeSent' && /art\/film\/previews\//.test(m.params.request.url)) previewReq++; });
check(previewReq === 0 && !(await b.eval(`[...document.querySelectorAll('#styles img')].some(i => i.getAttribute('src'))`)), 'style previews not loaded before the Style step opens');
await step(b, 1); const pvAll = await waitFor(b, `[...document.querySelectorAll('#styles img')].every(i => i.complete && i.naturalWidth > 0)`, 60000);
let c = await chips(b);
if (!pvAll) console.log('      previews not loaded:', JSON.stringify(c.filter(x => !x.loaded).map(x => [x.id, x.src.slice(-30)])), '| errors:', b.errs.slice(-5).join(' || '));
check(c.length === 10 && c.filter(x => x.locked).length === 9 && c.find(x => x.id === 'tree').on && !c.find(x => x.id === 'tree').locked && !c.some(x => x.id === 'dinner') && c.every(x => x.loaded > 0),
  `free: ${c.length} style chips, Tree on, ${c.filter(x => x.locked).length} locked, no Dinner, ${c.filter(x => x.loaded).length}/10 previews loaded (${previewReq} requests)`);
await shot(b, 'film-styles-free.png');
await b.eval(`document.querySelector('#styles .fm-st[data-style="globe"]').click()`);
const sheetOk = await waitFor(b, `!!document.querySelector('.vs-sheet .vs-tier')`, 20000);
const why = await b.eval(`(document.querySelector('.vs-sheet') || {}).textContent || ''`);
check(sheetOk && /Snow globe is a Pro film style/.test(why) && (await chips(b)).find(x => x.id === 'tree').on, `locked 🔒 Snow globe → upgrade sheet ("${(why.match(/Snow globe[^.]*\./) || [''])[0]}"), Tree stays selected`);
await b.eval(`document.querySelector('.vs-x').click()`); await sleep(400);

await step(b, 3);
await setFiles(b, ['p1.jpg']); await waitFor(b, `__maker.st.photos.length === 1`);
let r1 = await rows(b);
check(r1.length === 1 && /Ready · portrait/.test(r1[0]), `1 photo: "${r1[0]}"`);
await setFiles(b, ['p2.jpg', 'p3.jpg', 'p4.jpg']); await waitFor(b, `__maker.st.photos.length === 3`); await sleep(400);
r1 = await rows(b); const toast1 = await b.eval(`document.getElementById('toast').textContent`);
check(r1.length === 3 && /landscape/.test(r1[1]) && /portrait/.test(r1[2]) && /Up to 3 photos free/.test(toast1) && await b.eval(`document.getElementById('file').disabled`),
  `3 photos (free max): ${r1.map(x => x.replace('✓ Ready · ', '')).join(', ')} · 4th refused ("${toast1}") · picker off`);
const thumbs = JSON.parse(await b.eval(`JSON.stringify([...document.querySelectorAll('#phs canvas')].map(c => { const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data, corner = d[3], mid = d[(56 * 112 + 56) * 4 + 3]; return { corner, mid }; }))`));
check(thumbs.every(t => t.mid === 255) && thumbs.filter(t => t.corner === 0).length >= 2, `thumbnails show the whole photo (letterboxed, never cropped): ${thumbs.filter(t => t.corner === 0).length}/3 with empty margins`);
await b.eval(`document.querySelectorAll('#phs .fm-x')[2].click()`); await sleep(300);
await setFiles(b, ['broken.jpg']); await waitFor(b, `[...document.querySelectorAll('#phs small.bad')].length === 1`, 20000);
const bad = await b.eval(`(document.querySelector('#phs small.bad') || {}).textContent || ''`), stat = await b.eval(`document.getElementById('phStat').textContent`);
check(/Couldn't open “broken.jpg”/.test(bad) && /0 added, 1 couldn't be opened/.test(stat) && (await ids(b)).length === 2, `broken file: its own row "${bad}" · status "${stat}"`);
await b.eval(`document.querySelector('#phs small.bad').closest('.fm-ph').querySelector('.fm-x').click()`);
await setFiles(b, ['p4.jpg']); await waitFor(b, `__maker.st.photos.length === 3`);

await setCaption(b, 0, CAP.en); await setCaption(b, 1, CAP.hi); await setCaption(b, 2, CAP.tk);
const cnt = await b.eval(`document.getElementById('capCount').textContent`), total = CAP.en.length + CAP.hi.length + CAP.tk.length;
check(cnt === `${total} / 300`, `captions EN / HI / Tangkhul, counter "${cnt}"`);
await setCaption(b, 2, 'x'.repeat(400));
const capped = await b.eval(`JSON.stringify({ total: __maker.st.photos.reduce((a, p) => a + p.cap.length, 0), one: __maker.st.photos[2].cap.length, cls: document.getElementById('capCount').className })`).then(JSON.parse);
check(capped.one === 70 && capped.total <= 300, `a 400-character line is capped at 70 (one line max) · total ${capped.total} ≤ 300`);
await setCaption(b, 0, 'y'.repeat(70)); await setCaption(b, 1, 'z'.repeat(70)); await setCaption(b, 2, 'w'.repeat(70));
const cap3 = await b.eval(`document.getElementById('capCount').textContent`);
check(cap3 === '210 / 300', `three full lines: counter "${cap3}"`);
await setCaption(b, 0, CAP.en); await setCaption(b, 1, CAP.hi); await setCaption(b, 2, CAP.tk);

const before = await ids(b); await dragHandle(b, 2, 0); const afterDrag = await ids(b);
check(JSON.stringify(afterDrag) === JSON.stringify([before[2], before[0], before[1]]) && (await b.eval(`__maker.st.photos[0].cap`)) === CAP.tk,
  `drag the handle: photo 3 → first (${before.join(',')} → ${afterDrag.join(',')}), its caption moved with it`);
await b.eval(`document.querySelectorAll('#phs .fm-h')[0].focus()`); await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 }); await sleep(300);
const afterKey = await ids(b);
check(JSON.stringify(afterKey) === JSON.stringify([afterDrag[1], afterDrag[0], afterDrag[2]]), `keyboard: ↓ on the handle moves it down (${afterKey.join(',')})`);
await dragHandle(b, 2, 1);   // back to p1, p2, p4 for the frames below
await shot(b, 'film-photos-free.png');

const plays = await previewPlays(b);
const pst = await b.eval(`JSON.stringify({ style: __maker.film.F.style, n: __maker.film.F.PRINTS.length, caps: __maker.film.F.MEM.map(m => m.text), btn: document.getElementById('playB').textContent })`).then(JSON.parse);
check(plays && pst.style === 'tree' && pst.n === 3 && pst.caps.includes(CAP.hi) && pst.btn === '■ Stop', `▶ Preview film plays inline: ${pst.style}, ${pst.n} photos, captions in, button "${pst.btn}"`);
await memoryFrames(b, 'film-free-memories.jpg');
const face = fam => `[...document.fonts].some(f => f.family.replace(/"/g, '') === '${fam}' && f.status === 'loaded')`;
const fonts = await b.eval(`JSON.stringify({ hi: ${face('Noto Serif Devanagari')} })`).then(JSON.parse);
check(fonts.hi, 'Hindi caption: Noto Serif Devanagari loaded for it');
let d = await decoded(b);
check(d && d.v === 'f1' && d.st === 'tree' && d.to === 'Anna' && !d.ph.length && !d.cp.length, `link #f1 before uploads: style ${d && d.st}, no photos/captions yet`);

if (process.env.FREE_ONLY) { console.log('console errors:', [...new Set(b.errs)].slice(0, 8).join(' || ') || 'none'); b.close(); console.log(fail ? `${fail} failed` : 'free part passed'); process.exit(fail ? 1 : 0); }

/* ================= 2) Pro, started from a locked style ================= */
const pr = await payFrom(b, '/Pro for this card/', 'lanterns');
c = await chips(b);
check(pr === true && c.find(x => x.id === 'lanterns').on && !c.some(x => x.locked) && !c.some(x => x.id === 'dinner') && /up to 6/.test(await b.eval(`document.getElementById('phMax').textContent`)),
  `Pro (Razorpay test → Success) from 🔒 Wish lanterns: lanterns selected, ${c.filter(x => !x.locked).length}/10 unlocked, no Dinner (not a Family Pack), 6 photos (${pr})`);
await step(b, 3);
await setFiles(b, ['p3.jpg', 'p5.jpg', 'p6.jpg']); await waitFor(b, `__maker.st.photos.length === 6`);
for (let i = 0; i < 6; i++) await setCaption(b, i, String.fromCharCode(97 + i).repeat(70));
const tot = await b.eval(`JSON.stringify({ c: document.getElementById('capCount').textContent, lens: __maker.st.photos.map(p => p.cap.length), over: document.getElementById('capCount').classList.contains('over') })`).then(JSON.parse);
check(tot.c === '300 / 300' && tot.lens.join(',') === '70,70,70,70,20,0' && tot.over, `6 full lines typed: total capped at 300 (counter "${tot.c}", line lengths ${tot.lens.join(',')})`);
for (let i = 5; i >= 0; i--) await setCaption(b, i, '');
await setCaption(b, 0, CAP.en); await setCaption(b, 1, CAP.hi); await setCaption(b, 2, CAP.tk);
await setCaption(b, 3, CAP.ar); await setCaption(b, 4, 'Merry Christmas from all of us'); await setCaption(b, 5, CAP.hi);
r1 = await rows(b);
check(r1.length === 6 && r1.filter(x => /portrait/.test(x)).length === 3 && r1.filter(x => /landscape/.test(x)).length === 2 && r1.filter(x => /square/.test(x)).length === 1, `6 photos: ${r1.map(x => x.replace('✓ Ready · ', '')).join(', ')}`);
await previewPlays(b);
await memoryFrames(b, 'film-pro-memories.jpg');
const fonts2 = await b.eval(`JSON.stringify({ ar: ${face('Noto Naskh Arabic')}, rtl: __maker.film.F.MEM[3].f.rtl })`).then(JSON.parse);
check(fonts2.ar && fonts2.rtl, 'Arabic caption: Noto Naskh Arabic loaded, right-to-left');
await shot(b, 'film-pro-photos.png');

/* ================= 3) upload + link + QR ================= */
await b.eval(`document.getElementById('copyB').click()`);
await waitSheet(b, 'in the link', 20000);
await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => /Upload & make the link/.test(x.textContent)).click()`);
const up = await waitSheet(b, 'Everything is in the link|did not work', 180000);
d = await decoded(b);
(d && d.ph || []).forEach(x => uploadedIds.push(x));
const capsOrder = await b.eval(`JSON.stringify(__maker.st.photos.map(p => p.cap))`).then(JSON.parse);
check(/Everything is in the link/.test(up) && d.ph.length === 6 && JSON.stringify(d.cp) === JSON.stringify(capsOrder) && d.st === 'lanterns',
  `uploaded: #f1 link has ph ×${d.ph.length} + cp ×${d.cp.length} in photo order, style ${d.st}`);
const theLink = await b.eval(`__maker.link()`);
/* tidy up right away (the link stays valid for the QR checks below) */
if (uploadedIds.length) { const r = spawnSync('python', ['-I', join(import.meta.dirname, 'cloudinary_cleanup.py'), '--ids', uploadedIds.splice(0).join(',')], { encoding: 'utf8' }); console.log('      cleanup:', (r.stdout || r.stderr).trim()); }
await b.eval(`document.querySelector('.vs-x') && document.querySelector('.vs-x').click()`);
for (const [name, lk] of [['qr-real.png', theLink], ['qr-long.png', 'https://vibequiz.online/xmas/pro/#f1.' + 'A'.repeat(1200)]]) {
  const png = await E(b, `const m = await import('/xmas/js/pro/qrcard.js'); const blob = await m.qrCardBlob({ to: 'Anna', from: 'Chris', link: ${JSON.stringify(lk)} }); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });`);
  writeFileSync(join(OUT, name), Buffer.from(png.split(',')[1], 'base64'));
  const { qrMatrix } = await import('../public/js/sender/qr.js'); const mm = qrMatrix(lk);
  check(decodeQr(join(OUT, name)) === lk, `QR card (${name}): ${Buffer.byteLength(lk)} bytes → version ${mm.version} ECC ${mm.ecl}, decodes to the exact link (OpenCV)`);
}
b.close();

}

/* ================= 4) Family Pack ================= */
const f = errsOf(await browser()); await openSender(f, MAKER);
const fr = await payFrom(f, '/Family Pack: 10 cards/', 'book');
let c = await chips(f);
check(fr === true && c.some(x => x.id === 'dinner') && c.find(x => x.id === 'book').on && !c.some(x => x.locked), `Family Pack (Razorpay test → Success): Dinner Table chip shown, book selected, all unlocked (${fr})`);
await f.eval(`document.querySelector('#styles .fm-st[data-style="dinner"]').click()`); await sleep(300);
const famShown = await f.eval(`!document.getElementById('famBox').hidden`);
await f.eval(`(() => { const s = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }; s(document.getElementById('famName'), 'Shangrei'); const add = document.getElementById('famAdd'); for (let i = 0; i < 9; i++) add.click(); const ins = document.querySelectorAll('#famMembers input'); ['Mom', 'Dad', 'Didi', 'Rahul', 'Grandma', 'Uncle', 'Aunty', 'Tom', 'Mary', 'Ben'].forEach((n, i) => ins[i] && s(ins[i], n)); })()`);
const nIn = await f.eval(`document.querySelectorAll('#famMembers input').length`), addHidden = await f.eval(`document.getElementById('famAdd').hidden`);
let d = await decoded(f);
check(famShown && nIn === 10 && addHidden && d.st === 'dinner' && d.fam && d.fam.n === 'Shangrei' && d.fam.m.length === 10, `Dinner Table: family name + ${nIn} member fields (➕ hidden at 10), link fam = ${JSON.stringify(d.fam)}`);
const fp = await previewPlays(f);
const din = await f.eval(`JSON.stringify({ st: __maker.film.F.style, m: __maker.film.F.state.fam.members.length })`).then(JSON.parse);
check(fp && din.st === 'dinner' && din.m === 10, `Dinner Table film previews with the family (${din.m} members)`);
await f.eval(`(() => { const film = __maker.film; film.stop(); film.frame(27.9); })()`);
const keep = await f.eval(`document.getElementById('cv').toDataURL('image/jpeg', .85)`); writeFileSync(join(OUT, 'film-dinner-keepsake.jpg'), Buffer.from(keep.split(',')[1], 'base64'));
f.close();

/* tidy up: the test photos uploaded in 3) */
if (uploadedIds.length) {
  const r = spawnSync('python', ['-I', join(import.meta.dirname, 'cloudinary_cleanup.py'), '--ids', uploadedIds.join(',')], { encoding: 'utf8' });
  console.log('      cleanup:', (r.stdout || r.stderr).trim());
}
console.log('console errors:', [...new Set([...(b.errs || []), ...(f.errs || [])])].slice(0, 8).join(' || ') || 'none');
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
