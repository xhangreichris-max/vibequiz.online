// test_loom.mjs: Festive Loom (woven ribbon, cloth bundle, curtain) on the built pages (node tools/serve.mjs on dist/).
//   node newyear/tools/test_loom.mjs <out dir> [port]
// Every gesture + fallback per wrapping, Midnight + bundle / curtain (mocked clock), the maker's reveal step, the
// teaser, the gallery filter and a Status video per new wrapping. The cloth unfold itself (timeline, Raivat Heritage,
// skip, reduced motion, exports) is covered by test_heritage.mjs. Never uploads, never loads a real ad.
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [OUT = 'ny-loom', PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, results = [], errs = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`);
const b = await launch(12280); for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
b.on(m => { if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const ev = js => b.eval(js), shot = async n => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n + '.png'), Buffer.from(s.data, 'base64')); };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let nav = 0; const rx = (o, q = '') => `${BASE}/newyear/c/${q ? q + '&' : '?'}t=${++nav}#n1.${b64(o)}`;
const state = () => ev(`document.querySelector('#rxStage .card').className`);
const box = () => ev(`(()=>{const r=document.getElementById('rxStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`);
const press = async (x, y) => b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
const move = async (x, y) => b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
const release = async (x, y) => b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
async function drag(x0, y0, x1, y1, n = 12, keep = false) { await press(x0, y0); for (let i = 1; i <= n; i++) { await move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await sleep(16); } if (!keep) await release(x1, y1); }
const tap = async (x, y) => { await press(x, y); await sleep(60); await release(x, y); };
const base = { w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'Another year of terrible ideas and great memories.', mu: 'none' };
const opened = async () => /\b(gone|loose)\b/.test(await state());   // the bundle loosens its knot first, then unfolds

// ---------- woven ribbon ----------
const loom = { ...base, c: '01-black-gold-crystal', m: 'ribbon', rs: 'loom' };
await b.goto(rx(loom)); await sleep(1800); await shot('60-loom-closed');
ok('loom ribbon shows (no satin SVG)', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('rs-loom')&&getComputedStyle(c.querySelector('.loomrib')).display==='block'&&getComputedStyle(c.querySelector('svg.rib')).display==='none'})()`));
ok('loom bow + tag + twinkles', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.querySelector('.lbow img').complete&&c.querySelector('.loomrib .ltag b').textContent==='Emma'&&c.querySelectorAll('.lbow .tw').length>0})()`));
let [x, y, w, h] = await box();
await drag(x + w / 2, y + h / 2, x + w * 0.62, y + h * 0.58, 8, true); await sleep(150);
// mid-gesture: check before the screenshot. KNOWN FLAKY under software WebGL (CHROME_ARGS with swiftshader): the drag
// frames come too slowly there and the squash is sometimes already gone; reported as KNOWN-FLAKY, not FAIL (28 Dec).
{ const sq = /scale/.test(await ev(`document.querySelector('#rxStage .lbow').style.transform`));
  if (!sq && /swiftshader/.test(process.env.CHROME_ARGS || '')) { const l = 'KNOWN-FLAKY loom bow squashes while pulled (software WebGL)'; results.push(l); console.log(l); }
  else ok('loom bow squashes while pulled', sq); }
await shot('61-loom-pulling');
await move(x + w * 0.78, y + h * 0.7); await release(x + w * 0.78, y + h * 0.7); await sleep(400);
ok('loom: drag opens', await opened());
await sleep(5600); await shot('62-loom-open');
await b.goto(rx(loom)); await sleep(1300); [x, y, w, h] = await box(); await press(x + w / 2, y + h / 2); await sleep(800); await release(x + w / 2, y + h / 2); await sleep(300);
ok('loom: hold opens', await opened());
await b.goto(rx(loom)); await sleep(1300); [x, y, w, h] = await box(); await tap(x + w * 0.3, y + h * 0.3); await sleep(200); await tap(x + w * 0.3, y + h * 0.3); await sleep(300);
ok('loom: tap twice opens', await opened());

// ---------- cloth bundle ----------
const bun = { ...base, c: '06-midnight-stars', m: 'bundle' };
await b.goto(rx(bun)); await sleep(1800); await shot('63-bundle-closed');
ok('bundle shows with Sunrise fabric', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('m-bundle')&&c.classList.contains('fb-sunrise')&&getComputedStyle(c.querySelector('.bundle')).display==='block'})()`));
ok('bundle hint "Tap the knot"', (await ev(`document.querySelector('#rxStage .hint span').textContent`)) === 'TAP THE KNOT');
const knot = await ev(`(()=>{const r=document.querySelector('#rxStage .knot').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
await tap(knot[0], knot[1]); await sleep(950); await shot('64-bundle-unfolding');
ok('bundle: tap the knot opens (knot loosens, flaps unfold)', /\bloose\b/.test(await state()) && await opened());
await sleep(1200); await shot('65-bundle-unfolded'); await sleep(5200); await shot('66-bundle-open');
ok('bundle: card opens after the flaps', (await state()).includes('open'));
ok('bundle: the cloth is put away once open (Sunrise unfold)', /unf-done/.test(await state()) && await ev(`getComputedStyle(document.querySelector('#rxStage .bundle')).display==='none'`));
await b.goto(rx(bun)); await sleep(1300); [x, y, w, h] = await box(); await drag(x + w * 0.5, y + h * 0.2, x + w * 0.5, y - 10, 10);  await sleep(300);
ok('bundle: drag a flap outward opens', await opened());
await b.goto(rx(bun)); await sleep(1300); [x, y, w, h] = await box(); await press(x + w * 0.2, y + h * 0.7); await sleep(800); await release(x + w * 0.2, y + h * 0.7); await sleep(300);
ok('bundle: hold opens', await opened());
await b.goto(rx(bun)); await sleep(1300); [x, y, w, h] = await box(); await tap(x + w * 0.2, y + h * 0.8); await sleep(200); await tap(x + w * 0.2, y + h * 0.8); await sleep(300);
ok('bundle: tap twice anywhere opens', await opened());

// ---------- curtain ----------
const cur = { ...base, c: '07-silver-snow', m: 'curtain' };
await b.goto(rx(cur)); await sleep(1800); await shot('67-curtain-closed');
ok('curtain shows with Ember fabric (its default)', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('m-curtain')&&c.classList.contains('fb-ember')})()`));
[x, y, w, h] = await box(); await drag(x + w * 0.45, y + h * 0.5, x + w * 0.85, y + h * 0.5, 10); await sleep(550); await shot('68-curtain-opening');
ok('curtain: swipe right opens', await opened());
await sleep(5600); await shot('69-curtain-open');
await b.goto(rx(cur)); await sleep(1300); [x, y, w, h] = await box(); await drag(x + w * 0.6, y + h * 0.5, x + w * 0.15, y + h * 0.5, 10); await sleep(300);
ok('curtain: swipe left opens', await opened());
await b.goto(rx(cur)); await sleep(1300); [x, y, w, h] = await box(); await tap(x + w * 0.3, y + h * 0.4); await sleep(300);
ok('curtain: tap opens', await opened());
await b.goto(rx(cur)); await sleep(1300); [x, y, w, h] = await box(); await press(x + w * 0.7, y + h * 0.3); await sleep(800); await release(x + w * 0.7, y + h * 0.3); await sleep(300);
ok('curtain: hold opens', await opened());

// ---------- midnight + bundle / curtain ----------
await b.goto(rx({ ...bun, mn: 1 }, '?now=2026-12-31T23:59:53')); await sleep(1300);
// checks first, screenshot after: the last-10-s window is only 7 s of the mocked clock, and a full-page screenshot
// under software WebGL (swiftshader) can take seconds, so shooting first let midnight pass before the checks ran.
const cdAt = async () => ev(`document.querySelector('#rxStage .card .cd')?.textContent.match(/\\d\\d:\\d\\d:\\d\\d/)?.[0]||''`);
ok('midnight + bundle: countdown over the closed bundle', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('locked')&&c.classList.contains('m-bundle')&&getComputedStyle(c.querySelector('.cd')).display==='block'})()`), await cdAt());
[x, y, w, h] = await box(); await tap(x + w * 0.2, y + h * 0.8); await sleep(150); await tap(x + w * 0.2, y + h * 0.8); await sleep(200);
ok('midnight + bundle: locked until 00:00 (taps do nothing)', !(await opened()), await cdAt());
await shot('70-midnight-bundle-last10');
await sleep(7600);
ok('midnight + bundle: opens at 00:00 with the bundle animation', await opened() && (await state()).includes('m-bundle'));
await b.goto(rx({ ...cur, mn: 1 }, '?now=2026-12-27T10:00:00')); await sleep(1300); await shot('71-midnight-curtain-days');
ok('midnight + curtain: days + Open early', /DAYS/.test(await ev(`document.querySelector('.cd b').textContent`)) && (await ev(`document.querySelector('.cdb').textContent`)) === 'Open early');
await ev(`document.querySelector('.cdb').click()`); await sleep(400);
ok('midnight + curtain: Open early opens the curtain', await opened() && (await state()).includes('m-curtain'));
await b.goto(rx({ ...cur, mn: 1 }, '?now=2027-01-01T09:00:00')); await sleep(1300);
ok('after midnight: curtain opens normally', !(await state()).includes('locked'));

// ---------- maker: reveal step + teaser ----------
await b.goto(`${BASE}/newyear/make/?card=03-emerald-frost&t=m`); await sleep(1500);
ok('maker: the card default wrapping (Emerald Frost → Cloth bundle)', await ev(`document.querySelector('#prevStage .card').classList.contains('m-bundle')`));
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
for (let i = 0; i < 3; i++) { await ev(`document.getElementById('next').click()`); await sleep(250); }
await sleep(800); await shot('72-maker-reveal-bundle');
ok('maker: 5 choices', (await ev(`[...document.querySelectorAll('#opts button b')].map(x=>x.textContent).join(' · ')`)) === 'Ribbon · Cloth bundle · Curtain · Gold foil · Midnight');
ok('maker: fabric sub-choice for the bundle (Raivat Heritage listed first; the card default Sunrise stays picked)', (await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>x.dataset.v+(x.classList.contains('on')?'*':'')).join('/')`)) === 'heritage/sunrise*/ember');
await ev(`document.querySelector('#opts [data-m="ribbon"]').click()`); await sleep(300);
ok('maker: ribbon sub-choice Satin / Festive Loom', (await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>x.textContent).join('/')`)) === 'Satin/Festive Loom');
await ev(`document.querySelector('#subopts [data-v="loom"]').click()`); await sleep(900); await shot('73-maker-reveal-loom');
ok('maker: Festive Loom ribbon on the preview', await ev(`document.querySelector('#prevStage .card').classList.contains('rs-loom')`));
await ev(`document.querySelector('#opts [data-m="midnight"]').click()`); await sleep(500); await shot('74-maker-midnight-over-loom');
ok('maker: Midnight locks the chosen wrapping', await ev(`(()=>{const c=document.querySelector('#prevStage .card');return c.classList.contains('locked')&&c.classList.contains('rs-loom')})()`));
await ev(`document.querySelector('#opts [data-m="midnight"]').click()`); await ev(`document.querySelector('#opts [data-m="curtain"]').click()`); await sleep(300);
ok('maker: curtain fabrics Sunrise / Ember (no Raivat Heritage curtain)', (await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>x.dataset.v).join('/')`)) === 'sunrise/ember');
await ev(`document.getElementById('next').click()`); await sleep(4500); await shot('75-share-teaser-curtain');
ok('teaser: the closed curtain, never the card', await ev(`(()=>{const c=document.querySelector('#teaserStage .card');return c.classList.contains('m-curtain')&&c.classList.contains('wrapped')&&!c.classList.contains('open')})()`));
const link = await ev(`document.getElementById('openRx').href`);
ok('link carries the curtain', /#n1\./.test(link) && JSON.parse(Buffer.from(link.split('#n1.')[1], 'base64url').toString()).m === 'curtain');

// ---------- gallery ----------
await b.goto(`${BASE}/newyear/?t=g`); await sleep(1500);
await ev(`document.querySelector('#fSty .chip[data-v="festive-loom"]').click()`); await sleep(500);
const loomIds = await ev(`[...document.querySelectorAll('#grid .tile')].map(a=>a.dataset.id)`);
const loomWant = await ev(`fetch('/newyear/cards/cards.json').then(r=>r.json()).then(m=>m.cards.filter(c=>c.wrap&&(c.wrap.ribbon==='loom'||c.wrap.reveal==='bundle'||c.wrap.reveal==='curtain')).length)`);
ok('gallery: Festive Loom filter (every card whose default wrapping is woven)', loomIds.length === loomWant && loomWant >= 13, loomIds.length + ' cards');
await ev(`document.getElementById('fSty').scrollIntoView({block:'start'})`); await sleep(300); await shot('76-gallery-festive-loom');

// ---------- exports with the new wrappings ----------
const vids = await ev(`(async()=>{try{const {loadCards}=await import('/newyear/js/cards.js');const {prepare,drawCard}=await import('/newyear/js/render.js');const ex=await import('/newyear/js/export.js');
  const cs=await loadCards(),out={};
  for (const [k,id,m,extra] of [['loom','01-black-gold-crystal','ribbon',{ribbon:'loom'}],['bundle','06-midnight-stars','bundle',{fabric:'sunrise'}],['curtain','07-silver-snow','curtain',{fabric:'ember'}]]){
    const R=await prepare(cs.find(x=>x.id===id),{who:'one',to:'Emma',from:'Jack',note:'Another year of terrible ideas and great memories.',mode:m,music:'auld',...extra},'');
    const f=await ex.makeVideo(R); out[k]={size:f.size,type:f.type};
    const frames=[]; for (const t of [0.5,1.4,2.0,3.2]){const c=document.createElement('canvas');c.width=360;c.height=640;drawCard(c.getContext('2d'),360,640,R,t,{video:true});frames.push(c.toDataURL('image/jpeg',.8).split(',')[1]);}
    out[k].frames=frames; const t=await ex.makeVideo(R,{teaser:true}); out[k].teaser=t.size; }
  return out}catch(e){return {err:String(e.stack)}}})()`);
if (vids.err) ok('exports', false, vids.err.slice(0, 200));
else for (const [k, v] of Object.entries(vids)) { ok(`export video + teaser (${k})`, v.size > 1000 && v.teaser > 1000, `${Math.round(v.size / 1024)} KB + teaser ${Math.round(v.teaser / 1024)} KB`); v.frames.forEach((f, i) => writeFileSync(join(OUT, `80-video-${k}-${i}.jpg`), Buffer.from(f, 'base64'))); }

writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log(results.join('\n')); console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
