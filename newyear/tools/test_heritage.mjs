// test_heritage.mjs: Raivat Heritage (the Cloth bundle only) and the "cloth unfold" reveal, on the built pages
// (node newyear/tools/serve.mjs 8790 dist).
//   node newyear/tools/test_heritage.mjs <out dir> [port]
// The bundle closed → knot untying → flaps peeling → almost open → open (frames seeked on the Web Animations timeline,
// which the WebGL cloth follows), motifs upright on all four flaps (no 90° turn), Sunrise still turned, the
// curtain cloth gone (old heritage-border links → Curtain + Ember), defaults on 01/04/08/10/13, the maker's bundle step
// (Raivat Heritage first, with its knot), the gallery filter with knot badges, tap-to-skip, haptics, the rustle,
// transform/opacity only, the reduced-motion fade, and the exports (MP4 + teaser carry the same unfold; the GIF is the
// open-card loop only). Runs either path: with WebGL (CHROME_ARGS="--enable-unsafe-swiftshader --use-angle=swiftshader"
// headless) the cloth mesh, without it the CSS strip fallback.
// Never uploads, never loads a real ad.
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [OUT = 'ny-heritage', PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, results = [], errs = [];
const ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const b = await launch(12297); for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
b.on(m => { if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const ev = js => b.eval(js), shot = async n => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n + '.png'), Buffer.from(s.data, 'base64')); };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let nav = 0; const rx = o => `${BASE}/newyear/c/?t=${++nav}#n1.${b64(o)}`;
const state = () => ev(`document.querySelector('#rxStage .card').className`);
const tap = async (x, y) => { await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }); await sleep(60); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 }); };
const knotXY = () => ev(`(()=>{const c=document.querySelector('#rxStage .card'),e=c.classList.contains('fb-heritage')?c.querySelector('.hk'):c.querySelector('.knot'),r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height*(c.classList.contains('fb-heritage')?0.23:0.5)]})()`);
const base = { w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'Another year of terrible ideas and great memories.', mu: 'none' };
// the unfold's own animations (not the CSS loops), paused at t seconds
const SCRIPT = `document.getAnimations().filter(a=>!(a instanceof CSSAnimation)&&!(a instanceof CSSTransition))`;
const seek = t => ev(`${SCRIPT}.forEach(a=>{a.pause();a.currentTime=${t * 1000}})`);
// no in-plane rotation anywhere in the cloth: each strip turns only about its hinge (rotateX / rotateY), faces never turn
const upright = () => ev(`(()=>{const c=document.querySelector('#rxStage .card');let bad=[];
  c.querySelectorAll('.bundle .sg').forEach((e,i)=>{const m=new DOMMatrix(getComputedStyle(e).transform);if(Math.abs(m.m12)>1e-4||Math.abs(m.m21)>1e-4)bad.push('sg'+i)});
  c.querySelectorAll('.bundle .fa').forEach((e,i)=>{const t=getComputedStyle(e).transform,bt=getComputedStyle(e,'::before');if(t!=='none'&&!/^matrix\\(1, 0, 0, 1/.test(t))bad.push('fa'+i);if(bt.content!=='none'&&bt.transform!=='none')bad.push('fa'+i+'::before '+bt.transform)});
  return bad})()`);

// slow the page's own timers (so the card stays mid-unfold while we seek and capture); the animations are seeked
const slow = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'const _st=window.setTimeout;window.setTimeout=(f,d,...a)=>_st(f,(d||0)*30,...a);window.__vib=[];navigator.vibrate=p=>{window.__vib.push(p);return true};' });

// ---------- the Raivat Heritage bundle: closed, then the unfold frame by frame ----------
// (the WebGL cloth reads its time from the unfold's own animation, so seeking the animations seeks the cloth too)
// the share of the card the WebGL cloth covers right now (read inside a frame, before the canvas is composited)
const glCover = () => ev(`new Promise(r=>requestAnimationFrame(()=>{const cv=document.querySelector('#rxStage .clothgl');if(!cv||getComputedStyle(cv).display==='none')return r(-1);
  const c=document.createElement('canvas');c.width=cv.width>>2;c.height=cv.height>>2;const x=c.getContext('2d');x.drawImage(cv,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>128)n++;r(+(n/(d.length/4)).toFixed(3))}))`);
await b.goto(rx({ ...base, c: '13-ruby-lantern', m: 'bundle', fb: 'heritage' })); await sleep(2200); await shot('h1-bundle-closed');
ok('bundle shows the Raivat Heritage cloth + the real knot in two halves (CSS knot hidden)', await ev(`(()=>{const c=document.querySelector('#rxStage .card'),s=e=>getComputedStyle(c.querySelector(e));
  return c.classList.contains('fb-heritage')&&s('.hk').display==='block'&&s('.kn').display==='none'&&/fabric-heritage\\.webp/.test(s('.ft .fa').backgroundImage)&&/knot\\.webp/.test(s('.hkl').backgroundImage)&&/knot\\.webp/.test(s('.hkr').backgroundImage)})()`));
ok('fallback flaps for no WebGL: 4 flaps × 3 hinged strips', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return ['ft','flr','fb','fll'].every(id=>{const f=c.querySelector('.bundle .'+id);return f.querySelectorAll('.sg').length===3&&!!f.querySelector(':scope>.sg>.sg>.sg')})})()`));
ok('closed: motifs upright on all four flaps (Raivat Heritage side flaps not turned 90°)', (await upright()).length === 0 && await ev(`(()=>{const c=document.querySelector('#rxStage .card');return [...c.querySelectorAll('.side .fa')].every(e=>/fabric-heritage\\.webp/.test(getComputedStyle(e).backgroundImage)&&getComputedStyle(e,'::before').content==='none')})()`));
ok('knot + tassel layers loaded', await ev(`Promise.all(['knot','knot-l','knot-r','knot-badge'].map(n=>fetch('/newyear/loom/'+n+'.webp').then(r=>r.ok))).then(a=>a.every(Boolean))`));
let k = await knotXY(); await tap(k[0], k[1]); await sleep(80);
await seek(0.1);                      // hold the timeline (the checks below take longer than the 2.7 s unfold)
const GL = /\bglcloth\b/.test(await state());
console.log(GL ? '(the cloth is a WebGL mesh in this browser)' : '(no WebGL here: the CSS strip fallback)');
ok('tap the knot: it starts to untie', /\bloose\b/.test(await state()));
ok('haptics: navigator.vibrate(15) on the first tap', (await ev(`JSON.stringify(window.__vib)`)) === '[15]');
if (GL) ok('WebGL: the cloth canvas draws the flaps (the CSS flaps hide under it)', (await glCover()) > 0.9 && await ev(`getComputedStyle(document.querySelector('#rxStage .bundle .ft')).visibility==='hidden'`));
const keys = await ev(`[...new Set(${SCRIPT}.flatMap(a=>a.effect.getKeyframes().flatMap(k=>Object.keys(k))))].filter(k=>!['offset','easing','composite','computedOffset'].includes(k)).sort().join(',')`);
ok('the DOM parts animate transform / opacity only (no layout, no filters)', keys === 'opacity,scale,transform', keys);
ok('the unfold lasts 2.6–2.8 s', await ev(`(()=>{const e=Math.max(...${SCRIPT}.map(a=>a.effect.getComputedTiming().endTime));return e>=2600&&e<=2800})()`));
const fr = {};
const TS = [0.3, 0.6, 1.25, 1.6, 2.2];
for (const t of TS) {
  await seek(t); await sleep(300);
  if ([0.3, 1.25, 2.2].includes(t)) await shot({ 0.3: 'h2-unfold-knot-untying', 1.25: 'h3-unfold-flaps-peeling', 2.2: 'h4-unfold-almost-open' }[t]);
  fr[t] = await ev(`(()=>{const c=document.querySelector('#rxStage .card'),q=s=>c.querySelector(s),o=s=>+getComputedStyle(q(s)).opacity,tx=s=>new DOMMatrix(getComputedStyle(q(s)).transform),ang=e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return Math.round(Math.atan2(m.m23||-m.m31||0,m.m33)*180/Math.PI)};
    return {knot:o('.hk'),l:Math.round(tx('.hkl').e),r:Math.round(tx('.hkr').e),drop:Math.round(tx('.ht.tl').f),ft:[...q('.ft').querySelectorAll('.sg')].map(ang),fll:[...q('.fll').querySelectorAll('.sg')].map(ang),under:+getComputedStyle(q('.bg')).scale,shadow:o('.clsh')}})()`);
  fr[t].cover = GL ? await glCover() : null; fr[t].bad = (await upright()).length;
}
ok('knot unties (0.3 s): its two ends pull apart sideways, the tassels drop, flaps still down', fr[0.3].l < -10 && fr[0.3].r > 10 && fr[0.3].drop > 5 && fr[0.3].knot > 0.5 && (GL ? fr[0.3].cover > 0.9 : fr[0.3].ft.every(a => a === 0)), JSON.stringify(fr[0.3]));
ok('then the knot lifts and fades (0.6 s → gone by 0.8 s)', fr[0.6].knot < fr[0.3].knot && fr[1.25].knot < 0.02, `${fr[0.6].knot} → ${fr[1.25].knot}`);
if (GL) {
  ok('peeling: begun at 1.25 s, the first flaps rolled back by 1.6 s, the rest still on the card', fr[1.25].cover < fr[0.3].cover && fr[1.6].cover < fr[0.3].cover - 0.15 && fr[1.6].cover > 0.3, JSON.stringify([fr[0.3].cover, fr[1.25].cover, fr[1.6].cover, fr[2.2].cover]));
  ok('almost open (2.2 s): only the last flap is left at its edge; the card under scales up from 0.97', fr[2.2].cover < 0.15 && fr[1.6].cover < fr[1.25].cover && fr[2.2].under > 0.97 && fr[2.2].under < 1.001, JSON.stringify({ cover: fr[2.2].cover, under: fr[2.2].under }));
} else {
  ok('fallback (1.25 s): the top flap curls, the left one still waits', fr[1.25].ft[0] > 20 && fr[1.25].fll.every(a => a === 0), JSON.stringify(fr[1.25].ft));
  ok('fallback almost open (2.2 s): the card under scales up from 0.97, its shadow lifting', fr[2.2].under > 0.97 && fr[2.2].under < 1.001 && fr[2.2].shadow < 1);
}
ok('Raivat Heritage: the WebGL cloth maps the upright cloth on all four flaps (never the 90° weave)', await ev(`(async()=>{const m=await import('/newyear/js/cloth.js');const R=m.clothRenderer(document.createElement('canvas'));return !R||R.modes(true).every(x=>x[1]==='upright')&&R.modes(false).filter(x=>x[1]==='turned').length===2})()`));
ok('motifs stay upright on the DOM parts in every frame (no in-plane turn)', TS.every(t => fr[t].bad === 0));
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: slow.identifier });

// ---------- real time: the card opens at 2.55 s, then the normal reveal; the rustle ----------
const spy = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__buf=[];const _cb=BaseAudioContext.prototype.createBuffer;BaseAudioContext.prototype.createBuffer=function(c,n,r){window.__buf.push(+(n/r).toFixed(2));return _cb.call(this,c,n,r)};` });
await b.goto(rx({ ...base, c: '13-ruby-lantern', m: 'bundle', fb: 'heritage' })); await sleep(2000);
k = await knotXY(); await tap(k[0], k[1]); const t0 = Date.now();
let tOpen = 0; for (let i = 0; i < 100 && !tOpen; i++) { await sleep(40); if (/\bopen\b/.test(await state())) tOpen = Date.now() - t0; }
ok('real time: the card opens ~2.55 s after the tap (unfold 2.6–2.8 s in all)', tOpen > 2200 && tOpen <= 2950, tOpen + ' ms');
const bufs = JSON.parse(await ev(`JSON.stringify(window.__buf)`));
ok('sound: a soft cloth rustle from our own synth (knot, tassels, one per flap; no sound files)', bufs.filter(d => d === 0.8).length === 4 && bufs.includes(0.5) && bufs.includes(0.3), JSON.stringify(bufs));
await sleep(5500); await shot('h5-bundle-open');
ok('open: the cloth is gone (bundle hidden), the words show', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('open')&&c.classList.contains('unf-done')&&getComputedStyle(c.querySelector('.bundle')).display==='none'&&+getComputedStyle(c.querySelector('.note')).opacity>0.9})()`));
// tap anywhere skips to the open state
await b.goto(rx({ ...base, c: '01-black-gold-crystal', m: 'bundle', fb: 'heritage' })); await sleep(2000);
k = await knotXY(); await tap(k[0], k[1]); await sleep(900); const t1 = Date.now(); await tap(195, 300);
let tSkip = 0; for (let i = 0; i < 40 && !tSkip; i++) { await sleep(25); if (/\bopen\b/.test(await state())) tSkip = Date.now() - t1; }
ok('tap anywhere during the unfold skips to the open card', tSkip > 0 && tSkip < 500 && /unf-done/.test(await state()) && !/glcloth/.test(await state()), tSkip + ' ms');
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: spy.identifier });

// ---------- Sunrise / Ember keep their weave turned on the side flaps ----------
await b.goto(rx({ ...base, c: '06-midnight-stars', m: 'bundle' })); await sleep(1600);
ok('Sunrise side flaps keep the weave turned 90° (only Raivat Heritage stays upright)', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('fb-sunrise')&&[...c.querySelectorAll('.side .fa')].every(e=>{const t=new DOMMatrix(getComputedStyle(e,'::before').transform);return Math.abs(t.b)>0.99})})()`));

// ---------- reduced motion: a simple 0.4 s fade-open ----------
await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
// every animate() call is recorded (the fade is short: it may be over before we look)
const rec = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__an=[];const _an=Element.prototype.animate;Element.prototype.animate=function(k,o){window.__an.push({el:String(this.className),d:o&&o.duration,keys:(Array.isArray(k)?k:[]).flatMap(f=>Object.keys(f)).filter(x=>x!=='offset').join(',')});return _an.call(this,k,o)};` });
await b.goto(rx({ ...base, c: '13-ruby-lantern', m: 'bundle', fb: 'heritage' })); await sleep(1600);
k = await knotXY(); await tap(k[0], k[1]); await sleep(300);
const rm = await ev(`(()=>{const a=window.__an;return {n:a.length,el:a.map(x=>x.el).join(','),d:a.map(x=>x.d).join(','),keys:a.map(x=>x.keys).join(','),gl:document.querySelector('#rxStage .card').classList.contains('glcloth')}})()`);
await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier });
ok('reduced motion: one 0.4 s opacity fade of the bundle (no cloth mesh, no flaps, no knot motion)', rm.n === 1 && /bundle/.test(rm.el) && rm.d === '400' && rm.keys === 'opacity,opacity' && !rm.gl, JSON.stringify(rm));
await sleep(700);
ok('reduced motion: the card is open after the fade', /\bopen\b/.test(await state()));
await b.send('Emulation.setEmulatedMedia', { features: [] });

// ---------- the curtain cloth is gone; old links ----------
const dec = async o => ev(`(async()=>{const p=await import('/newyear/js/payload.js');const r=p.decode('#n1.${b64(o)}');return r.mode+'/'+r.fabric})()`);
ok('old curtain link with heritage-border → Curtain + Ember', (await dec({ ...base, c: '04-burgundy-velvet', m: 'curtain', fb: 'heritage-border' })) === 'curtain/ember');
ok('any old heritage-border link → Curtain + Ember', (await dec({ ...base, c: '01-black-gold-crystal', m: 'bundle', fb: 'heritage-border' })) === 'curtain/ember');
ok('a curtain link can not carry Raivat Heritage (falls back to Ember)', (await dec({ ...base, c: '07-silver-snow', m: 'curtain', fb: 'heritage' })) === 'curtain/ember');
ok('old bundle links without fb still open in Sunrise', (await dec({ ...base, c: '06-midnight-stars', m: 'bundle' })) === 'bundle/sunrise');
ok('a heritage link round-trips', (await ev(`(async()=>{const p=await import('/newyear/js/payload.js');const s=p.encode({card:'01-black-gold-crystal',who:'one',to:'Emma',from:'Jack',note:'x',mode:'bundle',fabric:'heritage',music:'none'});return p.decode('#'+s).fabric})()`)) === 'heritage');
await b.goto(rx({ ...base, c: '04-burgundy-velvet', m: 'curtain', fb: 'heritage-border' })); await sleep(1500);
ok('old heritage-border link opens as an Ember curtain', /m-curtain/.test(await state()) && /fb-ember/.test(await state()) && !/heritage/.test(await state()));
ok('no Raivat Heritage curtain anywhere (data, CSS, cloth files)', await ev(`(async()=>{const d=await import('/newyear/js/data.js');const css=await fetch('/newyear/css/ny.css').then(r=>r.text());
  const f=await Promise.all(['fabric-heritage-border','heritage-border-sw'].map(n=>fetch('/newyear/loom/'+n+'.webp').then(r=>r.status)));
  return !('heritage-border' in d.FABRICS)&&d.FABRIC_FOR.curtain.join()==='sunrise,ember'&&!css.includes('heritage-border')&&f.every(s=>s===404)})()`));

// ---------- defaults + maker ----------
const HER = ['01-black-gold-crystal', '04-burgundy-velvet', '08-champagne-toast', '10-golden-fireworks', '13-ruby-lantern'];
for (const id of HER) {
  await b.goto(`${BASE}/newyear/make/?card=${id}&t=${++nav}`); await sleep(1100);
  ok(`maker default: ${id} → Cloth bundle in Raivat Heritage`, await ev(`(()=>{const c=document.querySelector('#prevStage .card');return c.classList.contains('m-bundle')&&c.classList.contains('fb-heritage')})()`));
}
ok('cards.json: exactly 01, 04, 08, 10, 13 default to the Raivat Heritage bundle', (await ev(`fetch('/newyear/cards/cards.json').then(r=>r.json()).then(m=>m.cards.filter(c=>c.wrap&&c.wrap.fabric==='heritage'&&c.wrap.reveal==='bundle').map(c=>c.id).sort().join(','))`)) === HER.join(','));
await b.goto(`${BASE}/newyear/make/?card=07-silver-snow&t=${++nav}`); await sleep(1300);
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
for (let i = 0; i < 3; i++) { await ev(`document.getElementById('next').click()`); await sleep(250); }
await sleep(600);
ok('maker: curtain fabrics Sunrise / Ember only', (await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>x.dataset.v).join('/')`)) === 'sunrise/ember');
await ev(`document.querySelector('#opts [data-m="bundle"]').click()`); await sleep(900);
const chips = await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>[x.dataset.v,x.textContent,x.classList.contains('on'),!!x.querySelector('img.cth')&&x.querySelector('img.cth').complete])`);
ok('maker: picking Cloth bundle selects Raivat Heritage first (knot thumbnail + subline), Sunrise and Ember after', chips.map(c => c[0]).join('/') === 'heritage/sunrise/ember' && chips[0][1] === 'Raivat Heritageinspired by the Tangkhul Raivat Kachon' && chips[0][2] && chips[0][3] && !chips[1][2], JSON.stringify(chips));
ok('maker: the preview shows the Raivat Heritage bundle', await ev(`(()=>{const c=document.querySelector('#prevStage .card');return c.classList.contains('m-bundle')&&c.classList.contains('fb-heritage')})()`));
await ev(`document.getElementById('subopts').scrollIntoView({block:'end'})`); await sleep(400); await shot('h6-maker-bundle-step');
await ev(`document.querySelector('#subopts [data-v="sunrise"]').click()`); await sleep(400);
ok('maker: Sunrise and Ember stay as options', await ev(`document.querySelector('#prevStage .card').classList.contains('fb-sunrise')`));

// ---------- gallery + card pages ----------
await b.goto(`${BASE}/newyear/?t=${++nav}`); await sleep(1500);
await ev(`document.querySelector('#fSty .chip[data-v="raivat-heritage"]').click()`); await sleep(700);
const her = await ev(`[...document.querySelectorAll('#grid .tile')].map(a=>a.dataset.id+(a.querySelector('img.kb')?'+kb':'')).sort().join(',')`);
ok('gallery: Raivat Heritage filter shows 01, 04, 08, 10, 13, each with a knot badge', her === HER.map(i => i + '+kb').join(','), her);
await ev(`document.querySelector('#fSty .chip[data-v="All"]').click()`); await sleep(400);
ok('gallery: knot badges only on Raivat Heritage tiles', (await ev(`[...document.querySelectorAll('#grid .tile img.kb')].map(i=>i.closest('.tile').dataset.id).sort().join(',')`)) === HER.join(','));
await ev(`document.querySelector('#fSty .chip[data-v="raivat-heritage"]').click()`); await sleep(1200);
await ev(`window.scrollTo(0,document.getElementById('grid').getBoundingClientRect().top+scrollY-60)`); await sleep(800); await shot('h7-gallery-knot-badges');
for (const id of ['01-black-gold-crystal', '04-burgundy-velvet']) {
  await b.goto(`${BASE}/newyear/card/${id}/`); await sleep(900);
  ok(`card page ${id}: Raivat Heritage line (cloth bundle) + swatch`, await ev(`(()=>{const p=document.querySelector('.her');return !!p&&p.textContent.includes('Raivat Heritage cloth, inspired by the Tangkhul Raivat Kachon')&&p.textContent.includes('tap the knot')&&/heritage-sw\\.webp/.test(p.querySelector('img').src)&&p.querySelector('img').complete})()`));
}

// ---------- exports: MP4, teaser and GIF carry the same unfold ----------
const vids = await ev(`(async()=>{try{const {loadCards}=await import('/newyear/js/cards.js');const {prepare,drawCard,drawTeaser,REVEAL,WRAP_EXTRA,TEASER_UNFOLD}=await import('/newyear/js/render.js');const ex=await import('/newyear/js/export.js');const {U}=await import('/newyear/js/unfold.js');
  const cs=await loadCards(),out={timing:WRAP_EXTRA.bundle===U.open-0.35,gl:!!(await import('/newyear/js/cloth.js')).sharedCloth()};
  const R=await prepare(cs.find(x=>x.id==='01-black-gold-crystal'),{who:'one',to:'Emma',from:'Jack',note:'Another year of terrible ideas and great memories.',mode:'bundle',fabric:'heritage',music:'auld'},'');
  const W=180,H=320,px=f=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});f(x);return x.getImageData(0,0,W,H).data},diff=(a,b)=>{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return s/(a.length/4)/765};
  const closed=px(x=>drawCard(x,W,H,R,0.5,{}));out.video=[0.3,1.25,1.8,U.total].map(s=>+diff(closed,px(x=>drawCard(x,W,H,R,REVEAL+s,{}))).toFixed(3));
  const tz=px(x=>drawTeaser(x,W,H,R,1));out.teaser=[1.25,U.total].map(s=>+diff(tz,px(x=>drawTeaser(x,W,H,R,TEASER_UNFOLD+s))).toFixed(3));
  const frames=[];for(const s of [0.3,0.78,1.32]){const c=document.createElement('canvas');c.width=540;c.height=960;drawCard(c.getContext('2d'),540,960,R,REVEAL+s,{video:true});frames.push(c.toDataURL('image/jpeg',.85).split(',')[1]);}out.frames=frames;
  const f=await ex.makeVideo(R);out.mp4=f.size;const t=await ex.makeVideo(R,{teaser:true});out.mp4t=t.size;
  const g=new Uint8Array(await (await ex.makeGIF(R)).arrayBuffer());let n=0;for(let i=0;i<g.length-2;i++)if(g[i]===0x21&&g[i+1]===0xF9&&g[i+2]===4)n++;out.gifFrames=n;out.gif=g.length;
  out.gifWant=42;
  return out}catch(e){return {err:String(e.stack)}}})()`);
if (vids.err) ok('exports', false, vids.err.slice(0, 300));
else {
  ok(`exports: same timeline as the live card (unfold.js), flaps drawn by ${vids.gl ? 'the same WebGL cloth' : 'the 2D strip fallback'}`, vids.timing);
  ok('MP4: the drawn unfold moves away from the closed bundle (0.3 → 1.25 → 1.8 s), gone by U.total', vids.video[0] > 0.005 && vids.video[1] > vids.video[0] && vids.video[2] > vids.video[1] && vids.video[3] > 0.15, JSON.stringify(vids.video));
  ok('teaser: the bundle unfolds onto the bare art', vids.teaser[1] > vids.teaser[0] && vids.teaser[0] > 0.02, JSON.stringify(vids.teaser));
  ok('GIF: the open-card loop only (no unfold: 42 frames, 3.5 s), small', vids.gifFrames === vids.gifWant && vids.gif < 2 * 1024 * 1024, `${vids.gifFrames} frames, ${Math.round(vids.gif / 1024)} KB`);
  ok('MP4 + teaser files made', vids.mp4 > 1000 && vids.mp4t > 1000, `${Math.round(vids.mp4 / 1024)} KB, teaser ${Math.round(vids.mp4t / 1024)} KB`);
  vids.frames.forEach((f, i) => writeFileSync(join(OUT, `h-export-unfold-${i}.jpg`), Buffer.from(f, 'base64')));
}
writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log(`${results.filter(r => r.startsWith('PASS')).length}/${results.length} passed`); console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
