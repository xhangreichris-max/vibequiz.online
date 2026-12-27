// check_layouts.mjs: the photo layouts (Full photo / Arch / Polaroid) in the live maker preview and in the exported
// card image, plus drag-to-move, the zoom slider, the "too soft for Full photo" rule and ?rel= links.
//   node newyear/tools/check_layouts.mjs <out dir> <big photo> <small photo> [port]
// Never uploads (the maker uploads only on "Create my card"). Sample photos: the labelled AI "Jack" (set A).
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [OUT = 'ny-layouts', BIG, SMALL, PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, results = [], errs = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`);
const b = await launch(12270); for (const d of ['Runtime', 'Page', 'DOM']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
b.on(m => { if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description); });
const ev = js => b.eval(js), shot = async n => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n + '.png'), Buffer.from(s.data, 'base64')); };
const setFile = async path => { const { root } = await b.send('DOM.getDocument', { depth: -1 }); const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' }); await b.send('DOM.setFileInputFiles', { nodeId, files: [path] }); await sleep(1500); };

// ?rel= (Pinterest links)
for (const [q, rel, who] of [['funny', 'Funny', 'one'], ['LOVE', 'Love', 'one'], ['everyone', 'Everyone', 'all'], ['mom', 'Mom', 'one']]) {
  await b.goto(`${BASE}/newyear/make/?rel=${q}&t=${q}`); await sleep(900);
  const st = await ev(`(()=>{document.getElementById('next').click();document.getElementById('next').click();return {rel:document.querySelector('#rel .chip.on')?.dataset.r||'',who:document.querySelector('#who .chip.on')?.dataset.w,note:document.getElementById('note').value}})()`);
  ok(`?rel=${q} picks ${rel}`, (who === 'all' ? st.who === 'all' : st.rel === rel), JSON.stringify(st).slice(0, 110));
}

// maker: the photo step with a sharp photo
await b.goto(`${BASE}/newyear/make/?card=09-midnight-clock&t=l`); await sleep(1200);
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
await ev(`document.getElementById('next').click()`); await sleep(200); await ev(`document.getElementById('next').click()`); await sleep(300);
await setFile(BIG);
ok('sharp photo → Full photo', await ev(`document.querySelector('#layout .chip.on')?.dataset.l==='full'&&document.querySelector('#prevStage .card').classList.contains('pl-full')`));
await ev(`scrollTo(0,0)`); await sleep(300); await shot('50-maker-full');
// drag inside the frame moves the photo (px/py change), the slider zooms
const pos0 = await ev(`(()=>{const i=document.querySelector('#prevStage .pfull img');return i.style.left+'|'+i.style.top})()`);
const [fx, fy] = await ev(`(()=>{const r=document.querySelector('#prevStage .pfull').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
await ev(`(()=>{const z=document.getElementById('zoom');z.value=1.6;z.dispatchEvent(new Event('input'))})()`); await sleep(200);
await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: fx, y: fy, button: 'left', buttons: 1, clickCount: 1 });
for (let i = 1; i <= 10; i++) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: fx + 4 * i, y: fy + 3 * i, button: 'left', buttons: 1 }); await sleep(16); }
await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: fx + 40, y: fy + 30, button: 'left', buttons: 0, clickCount: 1 }); await sleep(300);
const pos1 = await ev(`(()=>{const i=document.querySelector('#prevStage .pfull img');return i.style.left+'|'+i.style.top})()`);
ok('zoom + drag move the photo', pos0 !== pos1, `${pos0} → ${pos1}`);
await ev(`scrollTo(0,0)`); await sleep(200); await shot('51-maker-full-dragged');
await ev(`document.querySelector('#layout [data-l="arch"]').click()`); await sleep(500); await ev(`scrollTo(0,0)`); await sleep(200); await shot('52-maker-arch');
ok('arch layout', await ev(`document.querySelector('#prevStage .card').classList.contains('pl-arch')`));
await ev(`document.querySelector('#layout [data-l="polaroid"]').click()`); await sleep(300);
ok('caption field only for Polaroid', await ev(`!document.getElementById('capBox').hidden`));
await ev(`(()=>{const c=document.getElementById('cap');c.value='Summer 2026';c.dispatchEvent(new Event('input'))})()`); await sleep(500);
await ev(`scrollTo(0,0)`); await sleep(200); await shot('53-maker-polaroid');
ok('polaroid caption on the card', (await ev(`document.querySelector('#prevStage .pcap').textContent`)) === 'Summer 2026');
// a soft photo → Arch + note
await setFile(SMALL);
ok('soft photo → Arch + note', await ev(`document.querySelector('#layout .chip.on')?.dataset.l==='arch'&&!document.getElementById('sharpNote').hidden`));
await shot('54-maker-soft-photo-note');
// the link carries the layout
await setFile(BIG); await ev(`document.querySelector('#layout [data-l="polaroid"]').click()`); await ev(`(()=>{const c=document.getElementById('cap');c.value='Summer 2026';c.dispatchEvent(new Event('input'))})()`);
const enc = await ev(`(async()=>{const p=await import('/newyear/js/payload.js');const s=p.encode({card:'09-midnight-clock',who:'one',to:'Emma',from:'Jack',note:'x',photo:'abcdef123',layout:'polaroid',zoom:1.6,px:-0.4,py:0.2,caption:'Summer 2026'});const d=p.decode('#'+s);return JSON.stringify(d)})()`);
ok('payload round-trips layout/zoom/position/caption', /"layout":"polaroid".*"zoom":1.6.*"px":-0.4.*"py":0.2.*"caption":"Summer 2026"/.test(enc), enc.slice(0, 160));
const old = await ev(`(async()=>{const p=await import('/newyear/js/payload.js');return p.decode('#n1.'+btoa(JSON.stringify({c:'09-midnight-clock',w:'one',to:'Emma',fr:'Jack',n:'x',p:'abcdef123',m:'ribbon',mu:'none'})).replace(/=+$/,'')).layout})()`);
ok('old links (no layout) open as Full photo', old === 'full', old);

// exports: the card image in each layout
const shots = await ev(`(async()=>{try{const {loadCards}=await import('/newyear/js/cards.js');const {prepare}=await import('/newyear/js/render.js');const ex=await import('/newyear/js/export.js');
  const cs=await loadCards(),out={};const enc=async f=>{const a=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
  for (const [L,id,note,cap] of [['full','09-midnight-clock','Happy New Year! So proud of you.',''],['arch','05-ivory-rose-gold','Thank you for every quiet sacrifice, Mom. May this year give back a little of all you give.',''],['polaroid','14-peacock-royal','Another year of terrible ideas and great memories. Let us make 2027 our best chapter yet.','Summer 2026']]){
    const R=await prepare(cs.find(x=>x.id===id),{who:'one',to:'Emma',from:'Jack',note,mode:'ribbon',music:'none',layout:L,zoom:1.1,px:0,py:-0.2,caption:cap},'/xmas/art/family/s/jack.webp');
    out['export-'+L]=await enc(await ex.makePNG(R,'9x16')); if(L==='full') out['export-full-post']=await enc(await ex.makePNG(R,'4x5'));}
  return out}catch(e){return {err:String(e.stack)}}})()`);
if (shots.err) ok('exports', false, shots.err.slice(0, 200)); else { for (const [k, v] of Object.entries(shots)) writeFileSync(join(OUT, k + '.jpg'), Buffer.from(v, 'base64')); ok('exports in every layout', Object.keys(shots).length === 4); }
writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log(results.join('\n')); console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
