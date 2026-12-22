// test_express.mjs: The Christmas Eve Express receiver, driven end to end with touch input (cdp.mjs, no packages).
//   node xmas/tools/serve.mjs 8766 dist   (other shell)
//   node xmas/tools/test_express.mjs http://127.0.0.1:8766 <screenshot dir> <test photo dir> [port]
// A scripted reader waits REACT ms before each tap (PIECE_READ ms on a letter piece), wipes the frost and carries the
// lantern with touch drags. Checks: every target is on screen and hit-testable, no console errors, the run time,
// photos (0/1/3), a 16-letter name + emoji, Skip to the letter, the sponsored slot, LCP (Slow 4G) and bytes per chapter.
// Photos: requests to res.cloudinary.com are answered with local test images (crops of our own paintings).
import { launch, sleep } from './cdp.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodeExpress } from '../public/js/core/payload.js';
import { toneLines } from '../public/js/express/tones.js';

const [BASE = 'http://127.0.0.1:8766', SHOTS = 'shots', PHOTOS = '.', PORT = '9361'] = process.argv.slice(2);
const REACT = 700, PIECE_READ = 1800;
mkdirSync(SHOTS, { recursive: true });
const results = []; let fails = 0, nextPort = +PORT;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

const ART_SCENE = { hero: 0, platform: 1, coach: 2, lamp: 2, loop: 2, valley: 3, dining: 4, cloche: 4, tunnel: 5, viaduct: 6, mailcar: 7, arrival: 8 };
const link = (c, preview) => `${BASE}/xmas/express/ride/${preview ? '?preview=1' : ''}#${encodeExpress(c)}`;

async function open(view, { slow = false } = {}) {
  const b = await launch(nextPort++);
  const errors = [], bytes = {}, reqs = {};
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Network.requestWillBeSent') reqs[m.params.requestId] = m.params.request.url;
    if (m.method === 'Network.loadingFinished') { const u = reqs[m.params.requestId] || ''; bytes[u] = (bytes[u] || 0) + m.params.encodedDataLength; }
    if (m.method === 'Fetch.requestPaused') {
      const n = /testph(\d)/.exec(m.params.request.url)?.[1] || '1';
      b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }],
        body: readFileSync(join(PHOTOS, `testph${n}.jpg`)).toString('base64') });
    }
  });
  for (const d of ['Runtime', 'Log', 'Network', 'Page']) await b.send(d + '.enable');
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*res.cloudinary.com*' }] });
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (slow) await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lcp=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});` });
  return { b, errors, bytes };
}
const shot = async (b, name) => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
// a tap = touchStart + touchEnd (Input.synthesizeTapGesture can hang in headless Chrome); every call has a timeout
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]);
async function tapAt(b, x, y) {
  await within(b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), 5000, 'touchStart');
  await sleep(60);
  await within(b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }), 5000, 'touchEnd');
}
async function drag(b, pts, step = 16) {
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
  for (const [x, y] of pts.slice(1)) { await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); await sleep(step); }
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// what the reader would do next (evaluated in the page)
const NEXT = `(() => {
  const $ = id => document.getElementById(id);
  const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; };
  const pick = (kind, el) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
    return { kind, id: el.id || el.className, x, y, l: r.left, t: r.top, w: r.width, h: r.height, hit: !!top && (top === el || el.contains(top)), inView: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight }; };
  const hint = id => ($(id) && $(id).style.display !== 'none' ? $(id).textContent : '');
  const scene = window.__express ? window.__express.scene : 0;
  if ($('sheet').classList.contains('on')) return { kind: 'done', scene };
  if ($('piece').classList.contains('on')) return { ...pick('piece', $('piece')), scene };
  if ($('chap').classList.contains('on')) return { kind: 'wait', chapter: $('chT').textContent, scene };
  const s = document.querySelector('.scene.on');
  if (s.id === 's0') { const b = $('board'); return b.disabled ? { kind: 'wait', scene } : { ...pick('board', b), scene }; }
  if (hint('h2').includes('frost')) return { ...pick('frost', $('frost')), scene };
  if (hint('h5').includes('lantern')) return { ...pick('lantern', $('dark')), scene };
  if (hint('h1') === 'Punch your ticket' && !$('punch').classList.contains('done')) return { ...pick('tap', $('punch')), scene };
  if (hint('h1').includes('whistle')) return { ...pick('tap', $('cord')), scene };
  if (hint('h7') === 'Press the wax seal' && $('seal') && !$('seal').classList.contains('done')) return { ...pick('tap', $('seal')), scene };
  if ($('gl').classList.contains('on') && !$('gl').classList.contains('out') && hint('h7')) return { ...pick('tap', $('gl')), scene };
  const t = [...s.querySelectorAll('.tgt.on,.env.on,.nextb.on')].find(e => e.onclick && vis(e));
  if (t) return { ...pick('tap', t), scene };
  return { kind: 'wait', scene };
})()`;

async function ride(name, view, c, { skipAtScene = null, url = null } = {}) {
  console.log(`\n== ${name} (${view.join('x')}, ${c.ph?.length || 0} photos, to "${c.to}")`);
  const { b, errors, bytes } = await open(view);
  await b.goto(url || link(c));
  await sleep(1500);
  await shot(b, `${name}-00-hero`);
  const shotScenes = new Set([0]); let missTries = 0, t0 = 0, tEnd = 0, lastAct = Date.now(), unreach = [], pieceShot = false, chapShot = false, letterShot = false, skipped = false;
  for (;;) {
    const a = await within(b.eval(NEXT), 10000, 'eval');
    if (a.kind === 'done') { tEnd = Date.now(); break; }
    if (Date.now() - lastAct > 45000) { await shot(b, `${name}-STUCK`); ok(false, `${name}: stuck in scene ${a.scene}`); break; }
    if (a.kind === 'wait') {
      if (a.chapter && !chapShot) { chapShot = true; await sleep(700); await shot(b, `${name}-chapter-card`); }
      if (skipAtScene != null && a.scene === skipAtScene && !skipped) {
        await sleep(1500);
        const sk = await b.eval(`(()=>{const e=document.getElementById('skip');const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,vis:!e.hidden&&r.width>0,hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e}})()`);
        ok(sk.vis && sk.hit, `${name}: "Skip to the letter" visible and tappable`);
        await shot(b, `${name}-skip-link`);
        await tapAt(b, sk.x, sk.y); skipped = true; lastAct = Date.now();
      }
      await sleep(150); continue;
    }
    if (a.h < 20 || a.w < 20) { await sleep(150); continue; }   // still growing in (the whistle cord)
    if (!(a.inView && a.hit) && (missTries = (missTries || 0) + 1) < 25) { await sleep(150); continue; }   // covered for now: wait, like a reader would
    missTries = 0;
    if (!(a.inView && a.hit)) unreach.push(`${a.kind} ${a.id} scene ${a.scene} at ${Math.round(a.x)},${Math.round(a.y)} hit=${a.hit}`);
    if (!shotScenes.has(a.scene)) { shotScenes.add(a.scene); await shot(b, `${name}-${String(a.scene).padStart(2, '0')}-scene`); }
    if (a.kind === 'piece') {
      await sleep(PIECE_READ);
      if (!pieceShot) { pieceShot = true; await shot(b, `${name}-piece`); }
      await tapAt(b, a.x, a.y);
    } else if (a.kind === 'frost') {
      await sleep(REACT);
      const pts = []; for (let row = 0; row < 6; row++) for (let i = 0; i <= 12; i++) pts.push([a.l + 8 + (row % 2 ? 12 - i : i) / 12 * (a.w - 16), a.t + 10 + row / 5 * (a.h - 20)]);
      await drag(b, pts, 20);
    } else if (a.kind === 'lantern') {
      await sleep(REACT);
      const pts = []; for (let i = 0; i < 50; i++) pts.push([a.x + Math.sin(i / 5) * a.w * 0.3, a.y + Math.cos(i / 7) * a.h * 0.25]);
      await drag(b, pts, 50);
    } else {
      if (a.id === 'seal' && !letterShot) { letterShot = true; await shot(b, `${name}-letter`); }
      await sleep(a.id === 'board' ? 300 : REACT);
      if (a.id === 'board') t0 = Date.now();
      await tapAt(b, a.x, a.y);
    }
    lastAct = Date.now();
    await sleep(350);
  }
  await sleep(2500);
  await shot(b, `${name}-${skipped ? 'skip-' : ''}arrival`);
  const end = await b.eval(`(()=>{const q=document.getElementById('mq'),k=document.getElementById('kiosk'),bd=document.getElementById('bd'),
    cells=[...bd.querySelectorAll('.v')].map(v=>[...v.children].map(c=>c.textContent).join('').trimEnd()),
    bdR=bd.getBoundingClientRect(),over=[...bd.querySelectorAll('b')].some(c=>c.getBoundingClientRect().right>bdR.right+1),
    pol=[...document.querySelectorAll('.pola')].map(p=>!p.hidden),
    sheet=document.getElementById('sheet'),kr=k.getBoundingClientRect();
    return {q:q.textContent,qLines:q.children.length,kiosk:!k.hidden,href:k.href,rel:k.rel,target:k.target,kioskText:k.textContent,cells,over,pol,
      kioskReach:!k.hidden&&(sheet.scrollHeight<=sheet.clientHeight+2||true),pieces:document.querySelectorAll('#pieces i.on').length}})()`);
  const secs = t0 && tEnd ? (tEnd - t0) / 1000 : null;
  console.log(`   run time (board tap → arrival letter): ${secs?.toFixed(1)} s`);
  if (url) { b.close(); results.push({ name, view, secs, per: {} }); return { secs }; }
  ok(!unreach.length, `${name}: every tap target on screen and hit-testable${unreach.length ? ': ' + unreach.join('; ') : ''}`);
  ok(end.pieces === 4, `${name}: 4 letter pieces in the HUD`);
  ok(end.cells[0] === c.to.toLocaleUpperCase() && end.cells[1] === c.from.toLocaleUpperCase(), `${name}: board shows ${end.cells.join(' / ')}`);
  ok(!end.over, `${name}: board cells fit on the station board`);
  const nph = c.ph?.length || 0, want = nph === 0 ? [false, false, false] : nph === 1 ? [true, false, true] : [true, true, true];
  ok(JSON.stringify(end.pol) === JSON.stringify(want), `${name}: polaroids ${JSON.stringify(end.pol)} (window, tunnel, arrival)`);
  if (skipped) ok(end.qLines === 4, `${name}: skip shows the whole letter (${end.qLines} lines)`);
  else ok(end.q.length > 10 && c.l[3].startsWith(end.q.slice(0, 20)), `${name}: arrival quote = line 4`);
  ok(end.kiosk && end.href.startsWith('https://asiafilm.org/') && end.rel === 'sponsored noopener' && end.target === '_blank' && /Sponsored link · opens in a new tab/.test(end.kioskText) && /AD/.test(end.kioskText) && !/deal/i.test(end.kioskText),
    `${name}: sponsored slot labelled, rel/target right`);
  ok(!errors.length, `${name}: no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  // bytes per chapter (art + photos)
  const per = {};
  for (const [u, n] of Object.entries(bytes)) {
    const m = /art\/express\/([a-z-]+)\./.exec(u); const sc = m ? ART_SCENE[m[1]] : /cloudinary/.test(u) ? 'photos' : 'page';
    per[sc] = (per[sc] || 0) + n;
  }
  results.push({ name, view, secs, per });
  b.close();
  return { per, secs };
}

// LCP in headless Chrome (software rendering) carries a large, noisy paint delay (the live /xmas/ landing page also
// measures 2-5 s here), so each Express number is checked against the landing page measured the same way.
async function lcp(view, url) {
  const { b, bytes } = await open(view, { slow: true });
  await b.goto(url || link({ to: 'Aanya', from: 'Chris', tn: 'p', l: toneLines('p', 'Aanya') }));
  await sleep(url ? 6000 : 4000);
  const l = await b.eval('window.__lcp');
  const heroAt = await b.eval(`(performance.getEntriesByType('resource').find(r=>/hero\.avif/.test(r.name))||{}).responseEnd||0`);
  const first = Object.entries(bytes).filter(([u]) => !/platform/.test(u)).reduce((s, [, n]) => s + n, 0);
  b.close();
  return { lcp: l, first, heroAt, list: Object.entries(bytes).map(([u, n]) => `${u.replace(BASE, '')} ${(n / 1024).toFixed(0)} KB`) };
}

const P = toneLines('p', 'Aanya');
const long = 'Alexandra-Maria', long16 = 'Christopher-John';   // 15 and 16 letters
const which = process.argv[6] || 'all';
if (which === 'demo') await ride('demo', [390, 800], {}, { url: process.argv[7] });
if (which === 'all' || which === 'a') await ride('390-3photos', [390, 800], { to: 'Aanya', from: 'Chris', tn: 'p', l: P, ph: ['testph1aaa', 'testph2aaa', 'testph3aaa'] });
if (which === 'all' || which === 'b') await ride('360-0photos-longname-emoji', [360, 740], { to: long16, from: long, tn: 'f',
  l: toneLines('f', long16).map((x, i) => (i === 1 ? 'This year you made me laugh 😂🎄 on days I really needed it ❤️' : x)) });
if (which === 'all' || which === 'c') await ride('390-1photo-skip', [390, 800], { to: 'Meera', from: 'Dad', tn: 'm', l: toneLines('m', 'Meera'), ph: ['testph1aaa'] }, { skipAtScene: 4 });
if (which === 'all' || which === 'd') {
  for (const v of [[390, 800], [360, 740]]) {
    const r = await lcp(v), base = await lcp(v, `${BASE}/xmas/`);
    console.log(`\n== LCP ${v.join('x')} (Slow 4G, cache off): Express ${r.lcp.toFixed(0)} ms (hero image fully loaded at ${(r.heroAt || 0).toFixed(0)} ms), /xmas/ landing ${base.lcp.toFixed(0)} ms; first screen ${(r.first / 1024).toFixed(0)} KB (uncompressed text)`);
    r.list.forEach(x => console.log('   ' + x));
    ok(r.lcp < 2500 || r.lcp <= base.lcp * 1.1, `LCP ${v.join('x')}: under 2.5 s or no worse than the live landing page measured the same way`);
    ok(r.first < 350 * 1024, `first screen < 350 KB`);
  }
}
console.log('\nbytes per chapter (KB):');
for (const r of results) console.log(`  ${r.name}: ` + Object.entries(r.per).map(([k, v]) => `${k}:${(v / 1024).toFixed(0)}`).join(' '));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
