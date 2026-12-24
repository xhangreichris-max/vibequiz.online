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
import { encodeExpress, encodeExpressCompact } from '../public/js/core/payload.js';
import { PRESETS } from '../public/js/express/presets.js';
import { toneLines } from '../public/js/express/tones.js';

// headless Chrome on Windows can hang new AudioContext() with the out-of-process audio service
// no test browser may ever reach the ad network (never test ad fill): bauval.org resolves to this machine, and sandboxed
// frames stay in the page's process so the stand-in answers them too (a sandboxed frame's own process isn't intercepted)
process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess,IsolateSandboxedIframes --host-resolver-rules=MAP bauval.org 127.0.0.1,MAP www.bauval.org 127.0.0.1').trim();
const [BASE = 'http://127.0.0.1:8766', SHOTS = 'shots', PHOTOS = '.', PORT = '9361'] = process.argv.slice(2);
const REACT = 700, PIECE_READ = 1800;
mkdirSync(SHOTS, { recursive: true });
const results = []; let fails = 0, nextPort = +PORT;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

const ART_SCENE = { ticket: 1, piece1: 2, piece2: 2, piece3: 2, piece4: 2, polaroid: 2, paper: 7, seal: 7, 't-viaduct': 7, hero: 0, platform: 1, coach: 2, lamp: 2, loop: 2, valley: 3, dining: 4, cloche: 4, tunnel: 5, viaduct: 6, mailcar: 7, arrival: 8 };
// c.k (a preset id) = a compact #e2. link, as the maker makes today; without it an old #e1. link (must keep working)
const link = (c, preview) => `${BASE}/xmas/express/ride/${preview ? '?preview=1' : ''}#${c.k ? encodeExpressCompact(c, PRESETS) : encodeExpress(c)}`;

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
      const u = m.params.request.url;
      if (/^https?:\/\/(www\.)?bauval\.org\//.test(u)) {   // the ad host: a grey stand-in, nothing reaches Adsterra
        const js = `(function(){var o=window.atOptions||{};document.write('<div style="width:'+o.width+'px;height:'+o.height+'px;box-sizing:border-box;border:2px dashed #888;background:repeating-linear-gradient(45deg,#ddd,#ddd 8px,#eee 8px,#eee 16px);font:600 12px system-ui;color:#555;display:flex;align-items:center;justify-content:center">TEST · '+o.width+'×'+o.height+' banner (no ad)</div>')})();`;
        return b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/javascript' }], body: Buffer.from(js).toString('base64') });
      }
      if (!/res\.cloudinary\.com/.test(u)) return b.send('Fetch.continueRequest', { requestId: m.params.requestId });
      const n = /testph(\d)/.exec(m.params.request.url)?.[1] || '1';
      b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/jpeg' }],
        body: readFileSync(join(PHOTOS, `testph${n}.jpg`)).toString('base64') });
    }
  });
  for (const d of ['Runtime', 'Log', 'Network', 'Page']) await b.send(d + '.enable');
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*res.cloudinary.com*' }, { urlPattern: '*bauval.org*' }] });
  if (process.env.INJECT_CSS) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=${JSON.stringify(process.env.INJECT_CSS)};document.head.appendChild(s)})` });   // diagnosis only
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: +(process.env.DPR || (view[0] > 820 ? 1 : 2)), mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (slow) await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  if (process.env.INJECT) await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded',()=>document.head.insertAdjacentHTML('beforeend','<style>'+${JSON.stringify(process.env.INJECT)}+'</style>'))` });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lcp=0;new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});` });
  return { b, errors, bytes, reqs };
}
const shot = async (b, name) => { const r = await within(b.send('Page.captureScreenshot', { format: 'png' }), 20000, 'screenshot ' + name); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); };
// a tap = touchStart + touchEnd (Input.synthesizeTapGesture can hang in headless Chrome); every call has a timeout
function within(p, ms, what) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout: ' + what)), ms))]); }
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
  if (hint('h8').includes('card')) return { ...pick('tap', $('xc8')), scene };
  const t = [...s.querySelectorAll('.tgt.on,.env.on,.nextb.on')].find(e => e.onclick && vis(e));
  if (t) return { ...pick('tap', t), scene };
  return { kind: 'wait', scene };
})()`;

async function ride(name, view, c, { skipAtScene = null, url = null } = {}) {
  console.log(`\n== ${name} (${view.join('x')}, ${c.ph?.length || 0} photos, to "${c.to}")`);
  const { b, errors, bytes, reqs } = await open(view);
  await b.goto(url || link(c));
  await sleep(1500);
  await shot(b, `${name}-00-hero`);
  const shotScenes = new Set([0]); const shotMoments = new Set(); const chipSeen = new Set(), chipShots = new Set(), chipNear = []; let chipMin = 9999, chipInfo = null;
  let pieceN = 0, lastTrace = '', missTries = 0, t0 = 0, tEnd = 0, lastAct = Date.now(), unreach = [], pieceShot = false, chapShot = false, letterShot = false, skipped = false;
  for (;;) {
    const evS = Date.now();
    if (process.env.TRACE && !b.dbg) { b.dbg = true; await b.send('Debugger.enable'); b.on(m => { if (m.method === 'Debugger.paused') { console.log('   !! PAUSED: ' + m.params.reason + ' | ' + m.params.callFrames.slice(0, 12).map(f => `${f.functionName || '(anon)'} @ ${f.url.split('/').pop()}:${f.location.lineNumber + 1}:${f.location.columnNumber + 1}`).join(' <- ')); process.exit(3); } }); }
    const ev = b.eval(NEXT);
    if (process.env.TRACE) { const t = setTimeout(() => { console.log('   !! no answer in 15 s: pausing the page'); b.send('Debugger.pause').catch(e => console.log('   pause failed', e.message)); }, 15000); ev.finally(() => clearTimeout(t)); }
    const a = await within(ev, process.env.TRACE ? 90000 : 10000, 'eval');
    if (process.env.TRACE && Date.now() - evS > 2000) console.log(`   !! the page took ${((Date.now() - evS) / 1000).toFixed(1)} s to answer (${a.kind} ${a.id || ''} s${a.scene})`);
    if (process.env.TRACE) { const k = `${a.kind} ${a.id || ''} s${a.scene} ${a.chapter || ''}`; if (k !== lastTrace) { lastTrace = k; console.log(`   [${((Date.now() - (t0 || Date.now())) / 1000).toFixed(1)}s] ${k}`); } }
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
    { // the sponsored chip: never within 80 px of what the reader taps; a screenshot the first time it shows in each scene
      const c = await within(b.eval(`(()=>{const e=document.getElementById('adchip');if(!e||e.hidden)return null;const r=e.getBoundingClientRect();return {away:e.classList.contains('away'),l:r.left,t:r.top,r:r.right,b:r.bottom,h:r.height,href:e.href,rel:e.rel,target:e.target,text:e.textContent.trim()}})()`), 10000, 'chip');
      if (c && !c.away) {
        const dx = Math.max(a.l - c.r, c.l - (a.l + a.w), 0), dy = Math.max(a.t - c.b, c.t - (a.t + a.h), 0), d = Math.round(Math.hypot(dx, dy));
        chipSeen.add(a.scene); chipMin = Math.min(chipMin, d); chipInfo = c;
        if (d < 80) chipNear.push(`${a.id} in scene ${a.scene}: ${d} px`);
        if (!chipShots.has(a.scene)) { chipShots.add(a.scene); await shot(b, `${name}-chip-s${a.scene}`); }
      }
    }
    if (a.kind === 'piece') {
      await sleep(PIECE_READ);
      pieceN = (pieceN || 0) + 1; if (!pieceShot || process.env.VIEW) { pieceShot = true; await shot(b, `${name}-piece${process.env.VIEW ? pieceN : ''}`); }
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
      const moment = { punch: 'ticket', n7: 'card-sealed', xc8: 'card-closed' }[a.id];
      if (moment && !shotMoments.has(moment)) { shotMoments.add(moment); await sleep(a.id === 'punch' ? 900 : 300); await shot(b, `${name}-${moment}`); }
      await sleep(a.id === 'board' ? 300 : REACT);
      if (a.id === 'board') t0 = Date.now();
      await tapAt(b, a.x, a.y);
    }
    lastAct = Date.now();
    await sleep(350);
  }
  await sleep(4000);
  await shot(b, `${name}-${skipped ? 'skip-' : ''}arrival`);
  const ad = await b.eval(`(()=>{const s=document.getElementById('adEnd');if(!s)return null;const f=s.querySelector('iframe'),r=s.getBoundingClientRect(),c=document.getElementById('xc8').getBoundingClientRect(),re=document.getElementById('re').getBoundingClientRect();return {size:s.dataset.adSize||'',sandbox:f&&f.getAttribute('sandbox'),label:(s.querySelector('.ad-label')||{}).textContent,below:r.top>=re.bottom-1,top:Math.round(r.top),bottom:Math.round(r.bottom),onScreen:r.bottom<=innerHeight+1,cardBottom:Math.round(c.bottom)}})()`);
  if (!process.env.NO_ADS) {
    const adUrls = Object.values(reqs).filter(u => /^https?:\/\/(www\.)?bauval\.org\//.test(u));
    ok(adUrls.length > 0 && adUrls.every(u => /^https:\/\/bauval\.org\/22\/(602416db8b8c4e2d32b2ad749028909c|cd800b234dddc8d25ccc7de779bcf38d)$/.test(u)), `${name}: ★1 requests exactly https://bauval.org/22/<key> (got: ${adUrls.join(' , ') || 'none'})`);
    ok(!!ad && ad.sandbox === 'allow-scripts allow-popups allow-popups-to-escape-sandbox' && ['300x250', '320x50'].includes(ad.size) && ad.label === 'Advertisement' && ad.below && ad.onScreen,
      `${name}: ★1 banner below the open letter: ${ad && ad.size}, sandbox "${ad && ad.sandbox}", under "Ride again", on screen (${ad && ad.top}–${ad && ad.bottom} px)`);
    if (!skipped) ok(chipSeen.size >= 5 && !chipNear.length && chipInfo && /AD · Sponsored/.test(chipInfo.text) && chipInfo.rel === 'sponsored noopener' && chipInfo.target === '_blank' && chipInfo.h >= 44,
      `${name}: "AD · Sponsored" chip in ${chipSeen.size} chapters, never within 80 px of a tap (closest ${chipMin} px)${chipNear.length ? ': ' + chipNear.join(', ') : ''}`);
  }
  const end = await b.eval(`(()=>{const k=document.getElementById('kiosk'),bd=document.getElementById('bd'),
    cells=[...bd.querySelectorAll('.v')].map(v=>[...v.children].map(c=>c.textContent).join('').trimEnd()),
    bdR=bd.getBoundingClientRect(),over=[...bd.querySelectorAll('b')].some(c=>c.getBoundingClientRect().right>bdR.right+1),
    pol=[...document.querySelectorAll('.pola')].map(p=>!p.hidden),
    sheet=document.getElementById('sheet'),kr=k.getBoundingClientRect();
    return {kiosk:!k.hidden,href:k.href,rel:k.rel,target:k.target,kioskText:k.textContent,cells,over,pol,
      pieces:document.querySelectorAll('#pieces i.on').length,
      card:!!document.querySelector('#xc8 .xc.open'),cardLines:[...document.querySelectorAll('#xc8 .xc-in p')].map(p=>p.textContent),
      theme:(document.querySelector('#xc8 .xc')||{}).dataset?.theme,realism:['a1','a2','a7'].filter(c=>document.body.classList.contains(c)).join(',')}})()`);
  const secs = t0 && tEnd ? (tEnd - t0) / 1000 : null;
  console.log(`   run time (board tap → arrival letter): ${secs?.toFixed(1)} s`);
  if (url) { b.close(); results.push({ name, view, secs, per: {} }); return { secs }; }
  ok(!unreach.length, `${name}: every tap target on screen and hit-testable${unreach.length ? ': ' + unreach.join('; ') : ''}`);
  ok(end.pieces === 4, `${name}: 4 letter pieces in the HUD`);
  ok(end.cells[0] === c.to.toLocaleUpperCase() && end.cells[1] === c.from.toLocaleUpperCase(), `${name}: board shows ${end.cells.join(' / ')}`);
  ok(!end.over, `${name}: board cells fit on the station board`);
  const nph = c.ph?.length || 0, want = nph === 0 ? [false, false, false] : nph === 1 ? [true, false, true] : [true, true, true];
  ok(JSON.stringify(end.pol) === JSON.stringify(want), `${name}: polaroids ${JSON.stringify(end.pol)} (window, tunnel, arrival)`);
  ok(end.card && end.cardLines.length === 4 && end.cardLines.every((t, i) => t === c.l[i]), `${name}: ${skipped ? 'skip lands on' : 'the receiver opens'} the card with the whole letter inside`);
  ok(end.theme === { p: 'velvet', f: 'goldnight', m: 'kraft' }[c.tn], `${name}: card theme ${end.theme} for tone ${c.tn}`);
  ok(skipped || end.realism === 'a1,a2,a7', `${name}: realism images switched on (${end.realism})`);
  ok(end.kiosk && end.href.startsWith('https://asiafilm.org/') && end.rel === 'sponsored noopener' && end.target === '_blank' && /Sponsored link · opens in a new tab/.test(end.kioskText) && /AD/.test(end.kioskText) && !/deal/i.test(end.kioskText),
    `${name}: sponsored slot labelled, rel/target right`);
  ok(!errors.length, `${name}: no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  // bytes per chapter (art + photos)
  const per = {};
  for (const [u, n] of Object.entries(bytes)) {
    const m = /art\/express\/([a-z0-9-]+)\./.exec(u); const sc = m ? (ART_SCENE[m[1]] ?? (/^card-/.test(m[1]) ? 7 : m[1])) : /cloudinary/.test(u) ? 'photos' : 'page';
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
  const first = Object.entries(bytes).filter(([u]) => !/platform|ticket/.test(u)).reduce((s, [, n]) => s + n, 0);
  b.close();
  return { lcp: l, first, heroAt, list: Object.entries(bytes).map(([u, n]) => `${u.replace(BASE, '')} ${(n / 1024).toFixed(0)} KB`) };
}

const P = toneLines('p', 'Aanya');
const long = 'Alexandra-Maria', long16 = 'Christopher-John';   // 15 and 16 letters
const which = process.argv[6] || 'all';
// VIEW=1240x671 (any size): one ride at that size with a screenshot of every letter piece (the desktop layout check)
if (which === 'view') { const v = process.env.VIEW.split('x').map(Number); await ride(`view-${process.env.VIEW}`, v, { to: 'Aanya', from: 'Chris', tn: 'p', l: P, ph: ['testph1aaa', 'testph2aaa', 'testph3aaa'] }); }
if (which === 'demo') await ride('demo', [390, 800], {}, { url: process.argv[7] });
if (which === 'b390') await ride('390-0photos-longname-emoji', [390, 800], { to: long16, from: long, tn: 'f',
  l: toneLines('f', long16).map((x, i) => (i === 1 ? 'This year you made me laugh 😂🎄 on days I really needed it ❤️' : x)) });
if (which === 'all' || which === 'a') await ride('390-3photos', [390, 800], { to: 'Aanya', from: 'Chris', tn: 'p', l: P, ph: ['testph1aaa', 'testph2aaa', 'testph3aaa'] });
if (which === 'all' || which === 'b') await ride('360-0photos-longname-emoji', [360, 740], { to: long16, from: long, tn: 'f',
  l: toneLines('f', long16).map((x, i) => (i === 1 ? 'This year you made me laugh 😂🎄 on days I really needed it ❤️' : x)) });
if (which === 'all' || which === 'c') await ride('390-1photo-skip', [390, 800], { to: 'Meera', from: 'Dad', tn: 'm', k: 'm1', l: toneLines('m', 'Meera'), ph: ['testph1aaa'] }, { skipAtScene: 4 });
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
