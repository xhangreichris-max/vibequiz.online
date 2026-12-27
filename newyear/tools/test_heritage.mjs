// test_heritage.mjs: the Raivat Heritage fabrics (Festive Loom) on the built pages (node tools/serve.mjs on dist/).
//   node newyear/tools/test_heritage.mjs <out dir> [port]
// Bundle with the real knot (closed → knot tapped → unfolding → open), curtain with the bordered cloth (closed → open),
// the maker's fabric choice with its subline, card defaults (01, 13 bundle; 04 curtain), the gallery filter, the card
// pages, old links, and the exported frames. Never uploads, never loads a real ad.
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';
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
const base = { w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'Another year of terrible ideas and great memories.', mu: 'none' };

// ---------- bundle: the real knot ----------
// screenshots only: a CDP capture takes ~0.5 s, so this one page runs 4x slower (CSS animations and the page's timers)
const slow = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'const _st=window.setTimeout;window.setTimeout=(f,d,...a)=>_st(f,(d||0)*4,...a);' });
await b.goto(rx({ ...base, c: '13-ruby-lantern', m: 'bundle', fb: 'heritage' })); await sleep(2200); await shot('h1-bundle-closed');
ok('bundle shows the Raivat Heritage cloth + the real knot (CSS knot hidden)', await ev(`(()=>{const c=document.querySelector('#rxStage .card'),s=e=>getComputedStyle(c.querySelector(e));
  return c.classList.contains('fb-heritage')&&s('.hk').display==='block'&&s('.knot').display==='none'&&s('.tas').display==='none'&&/fabric-heritage\\.webp/.test(s('.fl i').backgroundImage)&&/knot\\.webp/.test(s('.hk').backgroundImage)})()`));
ok('knot + tassel layers loaded', await ev(`Promise.all(['knot','knot-l','knot-r'].map(n=>fetch('/newyear/loom/'+n+'.webp').then(r=>r.ok))).then(a=>a.every(Boolean))`));
ok('tassels sway while tied', await ev(`getComputedStyle(document.querySelector('#rxStage .ht.tl')).animationName==='htl'`));
const k = await ev(`(()=>{const r=document.querySelector('#rxStage .hk').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height*0.23]})()`);
await b.send('Animation.enable'); await b.send('Animation.setPlaybackRate', { playbackRate: 0.25 });   // screenshots only: a CDP capture takes ~0.5 s
await tap(k[0], k[1]); await sleep(150); await shot('h2-bundle-knot-tapped');
ok('tap the knot: tassels swing (knot loosens)', /\bloose\b/.test(await state()) && await ev(`getComputedStyle(document.querySelector('#rxStage .ht.tl')).animationName==='hts'`));
await sleep(1900); await shot('h3-bundle-unfolding'); await b.send('Animation.setPlaybackRate', { playbackRate: 1 }); await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: slow.identifier });
ok('then the flaps unfold', /\bgone\b/.test(await state()));
await sleep(9000); await shot('h4-bundle-open');
ok('bundle: card opens after the flaps', (await state()).includes('open'));

// ---------- curtain: the bordered cloth ----------
await b.goto(rx({ ...base, c: '04-burgundy-velvet', m: 'curtain', fb: 'heritage-border' })); await sleep(2200); await shot('h5-curtain-closed');
ok('curtain shows the Raivat Heritage bordered cloth', await ev(`(()=>{const c=document.querySelector('#rxStage .card');return c.classList.contains('fb-heritage-border')&&/fabric-heritage-border\\.webp/.test(getComputedStyle(c.querySelector('.ch')).backgroundImage)&&getComputedStyle(c.querySelector('.hk')).display==='none'})()`));
const [x, y, w, h] = await ev(`(()=>{const r=document.getElementById('rxStage').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()`);
await tap(x + w / 2, y + h / 2); await sleep(6000); await shot('h6-curtain-open');
ok('curtain opens', (await state()).includes('open'));

// ---------- links ----------
const dec = async o => ev(`(async()=>{const p=await import('/newyear/js/payload.js');return p.decode('#n1.${b64(o)}').fabric})()`);
ok('a bundle link can not carry the curtain cloth (falls back to Sunrise)', (await dec({ ...base, c: '01-black-gold-crystal', m: 'bundle', fb: 'heritage-border' })) === 'sunrise');
ok('a curtain link can not carry the bundle cloth (falls back to Ember)', (await dec({ ...base, c: '04-burgundy-velvet', m: 'curtain', fb: 'heritage' })) === 'ember');
ok('old links without fb still open in Sunrise', (await dec({ ...base, c: '06-midnight-stars', m: 'bundle' })) === 'sunrise');
const enc = await ev(`(async()=>{const p=await import('/newyear/js/payload.js');const s=p.encode({card:'01-black-gold-crystal',who:'one',to:'Emma',from:'Jack',note:'x',mode:'bundle',fabric:'heritage',music:'none'});return p.decode('#'+s).fabric})()`);
ok('a heritage link round-trips', enc === 'heritage');

// ---------- maker ----------
for (const [id, m, fb] of [['01-black-gold-crystal', 'bundle', 'heritage'], ['13-ruby-lantern', 'bundle', 'heritage'], ['04-burgundy-velvet', 'curtain', 'heritage-border']]) {
  await b.goto(`${BASE}/newyear/make/?card=${id}&t=${++nav}`); await sleep(1300);
  ok(`maker default: ${id} → ${m} in Raivat Heritage`, await ev(`(()=>{const c=document.querySelector('#prevStage .card');return c.classList.contains('m-${m}')&&c.classList.contains('fb-${fb}')})()`));
}
await b.goto(`${BASE}/newyear/make/?card=01-black-gold-crystal&t=${++nav}`); await sleep(1500);
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
for (let i = 0; i < 3; i++) { await ev(`document.getElementById('next').click()`); await sleep(250); }
await sleep(900);
const chips = await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>[x.dataset.v,x.textContent,x.classList.contains('on')])`);
ok('maker: bundle fabrics Sunrise / Ember / Raivat Heritage, with the subline', chips.map(c => c[0]).join('/') === 'sunrise/ember/heritage' && chips[2][1] === 'Raivat Heritageinspired by the Tangkhul Raivat Kachon' && chips[2][2], JSON.stringify(chips));
await ev(`document.getElementById('subopts').scrollIntoView({block:'center'})`); await sleep(400); await shot('h7-maker-fabric-choice');
await ev(`document.querySelector('#opts [data-m="curtain"]').click()`); await sleep(300);
ok('maker: curtain fabrics Sunrise / Ember / Raivat Heritage (bordered)', (await ev(`[...document.querySelectorAll('#subopts .chip')].map(x=>x.dataset.v).join('/')`)) === 'sunrise/ember/heritage-border');
await ev(`document.querySelector('#subopts [data-v="heritage-border"]').click()`); await sleep(900);
await ev(`document.getElementById('subopts').scrollIntoView({block:'center'})`); await sleep(300); await shot('h8-maker-curtain-heritage');
ok('maker: preview switches to the bordered cloth', await ev(`document.querySelector('#prevStage .card').classList.contains('fb-heritage-border')`));
ok('maker: no stray class left from the old fabric', await ev(`!/(^|\\s)-border\\b/.test(document.querySelector('#prevStage .card').className)`));

// ---------- gallery + card pages ----------
await b.goto(`${BASE}/newyear/?t=${++nav}`); await sleep(1500);
await ev(`document.querySelector('#fSty .chip[data-v="raivat-heritage"]').click()`); await sleep(500);
const her = await ev(`[...document.querySelectorAll('#grid .tile')].map(a=>a.dataset.id).sort().join(',')`);
ok('gallery: Raivat Heritage filter chip shows 01, 04, 13', her === '01-black-gold-crystal,04-burgundy-velvet,13-ruby-lantern', her);
await ev(`document.getElementById('fSty').scrollIntoView({block:'start'})`); await sleep(400); await shot('h9-gallery-filter');
for (const id of ['01-black-gold-crystal', '04-burgundy-velvet']) {
  await b.goto(`${BASE}/newyear/card/${id}/`); await sleep(900);
  ok(`card page ${id}: Raivat Heritage line + swatch alt`, await ev(`(()=>{const p=document.querySelector('.her');return !!p&&p.textContent.includes('Raivat Heritage cloth, inspired by the Tangkhul Raivat Kachon')&&p.querySelector('img').alt==='Raivat Heritage cloth, inspired by the Tangkhul Raivat Kachon'&&p.querySelector('img').complete})()`));
}
await ev(`document.querySelector('.her').scrollIntoView({block:'center'})`); await sleep(300); await shot('h10-card-page');

// ---------- exports ----------
const vids = await ev(`(async()=>{try{const {loadCards}=await import('/newyear/js/cards.js');const {prepare,drawCard}=await import('/newyear/js/render.js');const ex=await import('/newyear/js/export.js');
  const cs=await loadCards(),out={};
  for (const [k,id,m,fab] of [['bundle','01-black-gold-crystal','bundle','heritage'],['curtain','04-burgundy-velvet','curtain','heritage-border']]){
    const R=await prepare(cs.find(x=>x.id===id),{who:'one',to:'Emma',from:'Jack',note:'Another year of terrible ideas and great memories.',mode:m,fabric:fab,music:'auld'},'');
    const f=await ex.makeVideo(R); out[k]={size:f.size,knot:!!R.knot};
    const frames=[]; for (const t of [0.3,0.9,1.4,2.0,3.2]){const c=document.createElement('canvas');c.width=540;c.height=960;drawCard(c.getContext('2d'),540,960,R,t,{video:true});frames.push(c.toDataURL('image/jpeg',.85).split(',')[1]);}
    out[k].frames=frames; const t=await ex.makeVideo(R,{teaser:true}); out[k].teaser=t.size; const g=await ex.makeGIF(R); out[k].gif=g.size; }
  return out}catch(e){return {err:String(e.stack)}}})()`);
if (vids.err) ok('exports', false, vids.err.slice(0, 300));
else for (const [k, v] of Object.entries(vids)) {
  ok(`export ${k}: video + teaser + GIF${k === 'bundle' ? ', knot layers drawn' : ''}`, v.size > 1000 && v.teaser > 1000 && v.gif > 1000 && (k !== 'bundle' || v.knot), `${Math.round(v.size / 1024)} KB, teaser ${Math.round(v.teaser / 1024)} KB, GIF ${Math.round(v.gif / 1024)} KB`);
  v.frames.forEach((f, i) => writeFileSync(join(OUT, `h-export-${k}-${i}.jpg`), Buffer.from(f, 'base64')));
}
writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
