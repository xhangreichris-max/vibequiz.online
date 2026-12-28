// test_scenes.mjs: the realistic scene cards (kind "scene", js/scene.js) and the mixed gallery on the built pages.
//   node newyear/tools/test_scenes.mjs <out dir> [port]      (serve dist first: node newyear/tools/serve.mjs 8790 dist)
// The photo of a receiver link is served from the labelled AI sample photo instead of Cloudinary (nothing is uploaded);
// ad networks stay blocked (cdp.mjs). Checks: every scene's config, the living parts move (canvas changes, Ken Burns zoom),
// the Scene photo layout, fireworks in the scene's corner, reduced motion = still, hidden tab = paused, ~60 fps,
// exports draw the scene, the gallery order / filter / ads. Screenshots for the report.
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../', import.meta.url));   // the repo root, from this file

const [OUT = 'ny-scenes', PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, results = [], errs = [];
const ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const PHOTO = readFileSync(join(REPO, 'xmas/public/art/family/s/emma.webp')).toString('base64');   // labelled AI sample person
const b = await launch(12304); for (const d of ['Runtime', 'Page', 'DOM']) await b.send(d + '.enable');
await b.send('Fetch.enable', { patterns: [{ urlPattern: '*res.cloudinary.com*' }] });
b.on(m => {
  if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Fetch.requestPaused') b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/webp' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: PHOTO }).catch(() => {});
});
const phone = (w = 390, h = 844) => b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
await phone();
const ev = js => b.eval(js), shot = async n => { const s = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); writeFileSync(join(OUT, n + '.jpg'), Buffer.from(s.data, 'base64')); };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let nav = 0; const rx = o => `${BASE}/newyear/c/?t=${++nav}#n1.${b64(o)}`;
const go = async u => { await b.goto('about:blank'); await b.goto(u); };
const base = { w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'May your year be as warm as this little corner of the world.', mu: 'none' };
const tap = async (x, y) => { await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }); await sleep(60); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }); };
const hold = async () => { const [x, y, w, h] = await stage(); await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x + w / 2, y: y + h / 2, button: 'left', buttons: 1, clickCount: 1 }); await sleep(900); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + w / 2, y: y + h / 2, button: 'left', buttons: 0, clickCount: 1 }); };
const stage = () => ev(`(()=>{const r=document.getElementById('rxStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`);

// ---------- the manifest ----------
await go(`${BASE}/newyear/`); await sleep(800);
const man = await ev(`fetch('/newyear/cards/cards.json').then(r=>r.json())`);
const scenes = man.cards.filter(c => c.kind === 'scene');
ok('30 cards, 11 realistic scenes (20-30), 17-19 decorated', man.cards.length === 30 && scenes.length === 11 && scenes.every(c => +c.id.slice(0, 2) >= 20) && ['17', '18', '19'].every(n => man.cards.some(c => c.id.startsWith(n) && !c.kind)));
const bad = scenes.filter(c => { const s = c.scene, [l, t, w] = s.photo; return !(l >= 0 && l + w <= 1 && t >= 0 && t + w * 1.25 * 9 / 16 <= s.ty + 0.02 && s.ty > 0.3 && s.ty < 0.5 && s.fw && s.glow && s.glow.length && c.tags.style.includes('realistic')); });
ok('every scene: photo spot above the words, text band, glows, fireworks corner, style "realistic"', !bad.length, bad.map(c => c.id).join(', '));
const extras = Object.fromEntries(['steam', 'fog', 'snow', 'aurora', 'falls', 'water', 'flies', 'sun', 'bubbles'].map(k => [k, scenes.filter(c => c.scene[k]).map(c => c.id.slice(0, 2)).join(' ')]));
ok('scene extras where the image has them', extras.aurora === '27' && extras.falls === '29' && extras.sun === '28' && extras.steam.split(' ').length >= 6, JSON.stringify(extras));

// ---------- 3 scene cards opened (receiver, with the sample photo in the Scene photo layout) ----------
for (const id of ['20-mountain-balcony', '27-northern-lights', '30-starry-meadow']) {
  await go(rx({ ...base, c: id, m: 'ribbon', p: 'sample01', pl: 'scene' })); await sleep(2500); await hold();
  await sleep(7500);
  const st = await ev(`(()=>{const c=document.querySelector('#rxStage .card'),f=c.querySelector('.pfull'),bg=c.querySelector('.bg'),r=f.getBoundingClientRect(),cr=c.getBoundingClientRect();
    return {cls:c.className,open:c.classList.contains('open'),scene:c.classList.contains('k-scene')&&c.classList.contains('pl-scene'),mask:getComputedStyle(f).maskImage||getComputedStyle(f).webkitMaskImage,
      top:(r.top-cr.top)/cr.height,w:r.width/cr.width,img:f.querySelector('img').naturalWidth,z:bg.style.transform}})()`);
  ok(`${id}: opens with the Scene photo (feathered, ${Math.round(st.w * 100)}% wide, top ${Math.round(st.top * 100)}%) and the slow zoom`, st.open && st.scene && /radial-gradient/.test(st.mask) && st.img > 0 && /scale\(1\.0/.test(st.z), st.z);
  await shot(`s-open-${id.slice(0, 2)}`);
}
// the living parts move: two frames of the fx canvas differ; the Ken Burns zoom grows
const moves = await ev(`(async()=>{const cv=document.querySelector('#rxStage canvas.fx'),bg=document.querySelector('#rxStage .bg');const a=cv.toDataURL(),z1=bg.style.transform;await new Promise(r=>setTimeout(r,700));return [a!==cv.toDataURL(),z1,bg.style.transform]})()`);
ok('scene fx move (canvas changes) and the zoom changes', moves[0] && moves[1] !== moves[2], moves.slice(1).join(' → '));
const fps = await ev(`new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<2000)requestAnimationFrame(f);else r(Math.round(n/2))};requestAnimationFrame(f)})`);
ok(`frame rate on an open scene card: ${fps} fps`, fps >= 50);
const cost = await ev(`(async()=>{const {drawScene}=await import('/newyear/js/scene.js');const m=await fetch('/newyear/cards/cards.json').then(r=>r.json());const S=m.cards.find(c=>c.id==='24-snowy-street').scene;
  const c=document.createElement('canvas');c.width=780;c.height=1388;const x=c.getContext('2d');const t0=performance.now();for(let i=0;i<120;i++)drawScene(x,780,1388,S,i/60,1);return (performance.now()-t0)/120})()`);
ok(`scene fx cost per frame (busiest scene, 2x phone canvas): ${cost.toFixed(2)} ms`, cost < 6);

// fireworks burst in the scene's own corner
await go(rx({ ...base, c: '22-lakeside-pier', m: 'ribbon' })); await sleep(2000);
const fw = await ev(`(async()=>{const c=document.querySelector('#rxStage .card');const m=await fetch('/newyear/cards/cards.json').then(r=>r.json());const S=m.cards.find(x=>x.id==='22-lakeside-pier').scene;return S.fw})()`);
await hold();
await sleep(3200);
const lit = await ev(`(()=>{const cv=document.querySelector('#rxStage canvas.fx'),x=cv.getContext('2d'),W=cv.width,H=cv.height,S=${JSON.stringify(fw)};
  const sum=(x0,x1,y0,y1)=>{const d=x.getImageData(Math.floor(x0*W),Math.floor(y0*H),Math.max(1,Math.floor((x1-x0)*W)),Math.max(1,Math.floor((y1-y0)*H))).data;let s=0;for(let i=3;i<d.length;i+=4)s+=d[i];return s/(d.length/4)};
  return [sum(S[0],S[1],S[2],S[3]), sum(0.02,0.2,0.02,0.15)]})()`);
ok('fireworks burst in the sky corner, not over the photo spot', lit[0] > lit[1], `corner ${lit[0].toFixed(1)} vs top-left ${lit[1].toFixed(1)}`);

// ---------- one scene with a Festive Loom bundle ----------
await go(rx({ ...base, c: '30-starry-meadow', m: 'bundle', p: 'sample01', pl: 'scene' })); await sleep(2500); await shot('s-loom-bundle-closed');
ok('30 Starry Meadow: Festive Loom bundle (Sunrise) over the living scene', /m-bundle/.test(await ev(`document.querySelector('#rxStage .card').className`)) && /fb-sunrise/.test(await ev(`document.querySelector('#rxStage .card').className`)));
const kn = await ev(`(()=>{const r=document.querySelector('#rxStage .knot').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
await tap(kn[0], kn[1]); await sleep(8000); await shot('s-loom-bundle-open');
ok('the bundle opens on the scene', (await ev(`document.querySelector('#rxStage .card').className`)).includes('open'));

// ---------- reduced motion: still; hidden tab: paused ----------
await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await go(rx({ ...base, c: '23-frosty-window', m: 'foil' })); await sleep(2500);
const rm = await ev(`(async()=>{const cv=document.querySelector('#rxStage canvas.fx'),bg=document.querySelector('#rxStage .bg');const a=cv.toDataURL();await new Promise(r=>setTimeout(r,800));
  const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=40)n+=d[i]>0;return [a===cv.toDataURL(),bg.style.transform,n]})()`);
ok('reduced motion: the scene is drawn once, still (no zoom)', rm[0] && !/scale\(1\.0[1-9]/.test(rm[1]) && rm[2] > 0, `still ${rm[0]}, zoom "${rm[1]}", lit px ${rm[2]}`);
await b.send('Emulation.setEmulatedMedia', { features: [] });
await go(rx({ ...base, c: '23-frosty-window', m: 'foil' })); await sleep(2000);
const hid = await ev(`(async()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});const cv=document.querySelector('#rxStage canvas.fx');await new Promise(r=>setTimeout(r,200));const a=cv.toDataURL();await new Promise(r=>setTimeout(r,600));return a===cv.toDataURL()})()`);
ok('hidden tab: the scene pauses', hid);

// ---------- maker: Scene photo is the default only on scene cards ----------
await go(`${BASE}/newyear/make/?card=26-lantern-hills&t=m`); await sleep(1300);
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
await ev(`document.getElementById('next').click()`); await sleep(200); await ev(`document.getElementById('next').click()`); await sleep(300);
const { root } = await b.send('DOM.getDocument', { depth: -1 }); const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
await b.send('DOM.setFileInputFiles', { nodeId, files: [join(REPO, 'xmas/public/art/family/s/emma.webp')] }); await sleep(2500);
const mk = await ev(`[[...document.querySelectorAll('#layout .chip')].filter(c=>!c.hidden).map(c=>c.dataset.l).join('/'),document.querySelector('#layout .chip.on').dataset.l,document.querySelector('#prevStage .card').classList.contains('pl-scene')]`);
ok('maker: a scene card offers Scene photo / Full photo / Arch / Polaroid, Scene photo first and chosen', mk[0] === 'scene/full/arch/polaroid' && mk[1] === 'scene' && mk[2], mk.join(' · '));
await ev(`document.querySelector('#layout [data-l="full"]').click()`); await sleep(300);
await ev(`document.querySelector('#thumbs [data-id="27-northern-lights"]').click()`); await sleep(500);
ok('maker: a chosen Full photo stays when the sender moves to another scene', (await ev(`document.querySelector('#layout .chip.on').dataset.l`)) === 'full');
await ev(`document.querySelector('#thumbs [data-id="05-ivory-rose-gold"]').click()`); await sleep(500);
await ev(`document.querySelector('#layout [data-l="scene"]')?.click()`);
ok('maker: a decorated card hides Scene photo', await ev(`document.querySelector('#layout [data-l="scene"]').hidden`));

// ---------- exports draw the scene ----------
const ex = await ev(`(async()=>{try{const {loadCards}=await import('/newyear/js/cards.js');const {prepare,drawCard,drawOpen}=await import('/newyear/js/render.js');const E=await import('/newyear/js/export.js');
  const cs=await loadCards(),out={};
  const R=await prepare(cs.find(x=>x.id==='20-mountain-balcony'),{who:'one',to:'Emma',from:'Jack',note:'May your year be as warm as this little corner of the world.',mode:'ribbon',ribbon:'loom',music:'auld',layout:'scene'},'/xmas/art/family/s/emma.webp');
  const fr=[];for(const t of [0.4,2.4,4.0,6.5]){const c=document.createElement('canvas');c.width=540;c.height=960;drawCard(c.getContext('2d'),540,960,R,t,{video:true});fr.push(c.toDataURL('image/jpeg',.85).split(',')[1])}
  const a=document.createElement('canvas');a.width=a.height=0;const c1=document.createElement('canvas');c1.width=540;c1.height=960;const c2=document.createElement('canvas');c2.width=540;c2.height=960;
  drawOpen(c1.getContext('2d'),540,960,R,1);drawOpen(c2.getContext('2d'),540,960,R,1.6);
  const v=await E.makeVideo(R),tz=await E.makeVideo(R,{teaser:true}),png=await E.makePNG(R,'9x16'),gif=await E.makeGIF(R);
  const enc=async f=>{const u=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  return {fr,moves:c1.toDataURL()!==c2.toDataURL(),v:v.size,tz:tz.size,png:await enc(png),gif:gif.size,scene:!!R.scene}}catch(e){return {err:String(e.stack)}}})()`);
if (ex.err) ok('exports', false, ex.err.slice(0, 300));
else {
  ok(`exports: video ${Math.round(ex.v / 1024)} KB, teaser ${Math.round(ex.tz / 1024)} KB, GIF ${Math.round(ex.gif / 1024)} KB, image; the scene moves between GIF frames`, ex.scene && ex.v > 1000 && ex.tz > 1000 && ex.gif > 1000 && ex.moves);
  ex.fr.forEach((f, i) => writeFileSync(join(OUT, `s-export-frame-${i}.jpg`), Buffer.from(f, 'base64'))); writeFileSync(join(OUT, 's-export-image.jpg'), Buffer.from(ex.png, 'base64'));
}

// ---------- gallery ----------
await go(`${BASE}/newyear/?t=g`); await sleep(2500);
const order = await ev(`(async()=>{const m=await fetch('/newyear/cards/cards.json').then(r=>r.json());const k={};m.cards.forEach(c=>k[c.id]=c.kind==='scene'?'r':c.tags.style.includes('light')?'l':'d');return [...document.querySelectorAll('#grid .tile')].map(a=>k[a.dataset.id]).join('')})()`);
ok('gallery: never 3 of the same kind in a row', order.length === 30 && !/(.)\1\1/.test(order), order);
ok('gallery: 2-3 realistic scenes in the first 6', [2, 3].includes(order.slice(0, 6).split('r').length - 1), order.slice(0, 6));
const ads = await ev(`[...document.querySelectorAll('#grid > *')].map((e,i)=>e.classList.contains('ad-cell')?(e.classList.contains('nat')?'N':'B'):'.').join('')`);
const cells = await ev(`[...document.querySelectorAll('#grid .ad-cell')].map(e=>{const s=getComputedStyle(e);return [e.querySelector('[data-ad-slot]').dataset.adSlot,s.gridColumnStart+'/'+s.gridColumnEnd,parseInt(s.minHeight)]})`);
ok('gallery ads: native after card 6, a 300×250 after every further 6, full-width rows with their height kept', ads.replace(/\./g, '') .length >= 1 && /^\.{6}N/.test(ads) && cells.every(([s, col, mh]) => col === '1/-1' && mh >= 250), ads + ' ' + JSON.stringify(cells));
ok('gallery ads wait until they come near (lazy)', await ev(`[...document.querySelectorAll('#grid .ad-cell')].slice(1).every(e=>!e.querySelector('iframe,script'))`));
await shot('s-gallery-1'); await ev(`scrollTo(0, innerHeight * 0.92)`); await sleep(1500); await shot('s-gallery-2');
await ev(`scrollTo(0,0)`); await ev(`document.querySelector('#fSty .chip[data-v="realistic"]').click()`); await sleep(600);
const real = await ev(`[...document.querySelectorAll('#grid .tile')].map(a=>a.dataset.id.slice(0,2)).join(' ')`);
ok('gallery: "Realistic scenes" filter chip shows the 11 scenes', real.split(' ').length === 11 && real.split(' ').every(n => +n >= 20), real);
ok('gallery filter chip label', (await ev(`document.querySelector('#fSty .chip[data-v="realistic"]').textContent`)) === 'Realistic scenes');
await ev(`document.getElementById('fSty').scrollIntoView({block:'start'})`); await sleep(500); await shot('s-gallery-realistic');

// ---------- card pages ----------
for (const id of ['17-ruby-velvet-gifts', '20-mountain-balcony', '30-starry-meadow']) {
  const r = await fetch(`${BASE}/newyear/card/${id}/`); ok(`card page /newyear/card/${id}/`, r.status === 200 && (await r.text()).includes('<title>'));
}
writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
