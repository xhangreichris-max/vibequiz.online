// check_balance.mjs: renders exports + the live maker preview for the vertical-balance and watermark checks.
//   node newyear/tools/check_balance.mjs <out dir> [port]   (local server on dist/; never uploads: the maker photo is
//   only chosen, the sample is the labelled AI "Jack" from /xmas/art/family/s/)
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../', import.meta.url));   // the repo root, from this file

const [OUT = 'ny-balance', PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`;
const b = await launch(12240); for (const d of ['Runtime', 'Page', 'DOM']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const errs = []; b.on(m => { if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description); });
await b.goto(`${BASE}/newyear/c/`); await sleep(800);
const shots = await b.eval(`(async()=>{
  const {loadCards}=await import('/newyear/js/cards.js'); const {prepare,drawCard}=await import('/newyear/js/render.js'); const ex=await import('/newyear/js/export.js');
  const cs=await loadCards(); const out={};
  const enc=async f=>{const a=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return btoa(s)};
  const runs=[['short-photo','09-midnight-clock','Happy New Year! So proud of you.','/xmas/art/family/s/jack.webp'],
    ['long-photo','05-ivory-rose-gold','Thank you for every quiet sacrifice, Mom. May this year give back a little of all you give, and so much more.','/xmas/art/family/s/jack.webp'],
    ['no-photo','14-peacock-royal','Another year of terrible ideas and great memories. Let us make 2027 our best chapter yet.','']];
  for (const [k,id,note,ph] of runs){ const R=await prepare(cs.find(x=>x.id===id),{who:'one',to:'Emma',from:'Jack',note,mode:'ribbon',music:'none'},ph);
    out[k]=await enc(await ex.makePNG(R,'9x16')); if(k==='short-photo') out[k+'-post']=await enc(await ex.makePNG(R,'4x5'));
    if(k==='long-photo'){const c=document.createElement('canvas');c.width=720;c.height=1280;drawCard(c.getContext('2d'),720,1280,R,7.5,{video:true});out['video-frame']=c.toDataURL('image/png').split(',')[1];} }
  return out})()`);
for (const [k, v] of Object.entries(shots)) writeFileSync(join(OUT, k + '.png'), Buffer.from(v, 'base64'));
// live card: the maker preview with the sample photo chosen (no upload: that happens only on Create)
await b.goto(`${BASE}/newyear/make/?card=09-midnight-clock`); await sleep(1200);
await b.eval(`document.getElementById('next').click()`); await sleep(200);
await b.eval(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
await b.eval(`document.getElementById('next').click()`); await sleep(200);
await b.eval(`(()=>{const n=document.getElementById('note');n.value='Happy New Year! So proud of you.';n.dispatchEvent(new Event('input'))})()`);
await b.eval(`document.getElementById('next').click()`); await sleep(300);
const { root } = await b.send('DOM.getDocument', { depth: -1 }); const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
await b.send('DOM.setFileInputFiles', { nodeId, files: [join(REPO, 'dist/xmas/art/family/s/jack.webp')] }); await sleep(1500);
await b.eval(`scrollTo(0,0)`); await sleep(300);
const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, 'live-maker-short-photo.png'), Buffer.from(s.data, 'base64'));
await b.eval(`document.getElementById('back').click()`); await sleep(200);
await b.eval(`(()=>{const n=document.getElementById('note');n.value='Thank you for every quiet sacrifice, Mom. May this year give back a little of all you give, and so much more.';n.dispatchEvent(new Event('input'))})()`); await sleep(300);
await b.eval(`scrollTo(0,0)`); await sleep(300);
const s2 = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, 'live-maker-long-photo.png'), Buffer.from(s2.data, 'base64'));
console.log('errors:', errs.length ? errs : 'none'); b.close(); process.exit(0);
