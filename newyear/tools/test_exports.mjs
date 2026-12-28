// test_exports.mjs: exports + ads on the built New Year pages (local server on dist/).
//   node newyear/tools/test_exports.mjs <out dir> [port]
// 1. makes every file in the page (Status video MP4, teaser MP4, PNG 9:16 + 4:5, GIF) → non-empty, saved to <out>
// 2. the Save & share screen (rendering + done) and every ad place, with ads ON (the ad host resolves to 127.0.0.1 in
//    the test browser: never a real ad) and OFF (ads.json served with master:false)
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const [OUT = 'ny-exports', PORT = '8790'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`;
const b = await launch(12200);
for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const errors = [], results = [];
let adsOff = false;
b.on(async m => {
  if (m.method === 'Runtime.consoleAPICalled' && String(m.params.args[0]?.value).startsWith('ADS')) results.push('(' + m.params.args.map(a => a.value).join(' ') + ')');
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Fetch.requestPaused') {
    const { requestId, request } = m.params;
    if (adsOff && /\/xmas\/ads\.json/.test(request.url)) {
      const body = Buffer.from(JSON.stringify({ master: false, slots: {} })).toString('base64');
      b.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body }).catch(() => {});
    } else b.send('Fetch.continueRequest', { requestId }).catch(() => {});
  }
});
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`);
const shot = async n => { const s = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, n + '.png'), Buffer.from(s.data, 'base64')); };
const ev = js => b.eval(js);
const waitFor = async (js, ms = 40000) => { for (let t = 0; t < ms; t += 500) { if (await ev(js)) return true; await sleep(500); } return false; };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
let nav = 0;
const rx = o => `${BASE}/newyear/c/?t=${++nav}#n1.${b64(o)}`;
const card = { c: '06-midnight-stars', w: 'one', to: 'Emma', fr: 'Jack', r: 'Friend', n: 'Different skies, same midnight. Wherever you are, I am wishing for you.', m: 'ribbon', mu: 'auld' };
async function drag() {
  const [cx, cy, w, h] = await ev(`(()=>{const r=document.getElementById('rxStage').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.height]})()`);
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 14; i++) { await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx + w * 0.02 * i, y: cy + h * 0.015 * i, button: 'left', buttons: 1 }); await sleep(16); }
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx + w * 0.28, y: cy + h * 0.21, button: 'left', buttons: 0, clickCount: 1 });
}

// ---------- 0. gallery in-feed ads (first: before the heavy export work) ----------
await b.goto(`${BASE}/newyear/`); await sleep(1200);
for (let i = 0; i < 25 && !(await ev(`document.querySelectorAll('.ad-cell').length>1`)); i++) await sleep(200);
results.push('(gallery switches: ' + (await ev(`(async()=>{try{const r=await fetch('/xmas/ads.json',{cache:'no-cache'});const j=await r.json();console.log('ADS', r.status, j.master, j.slots['ny-gallery']);const a=await import('/newyear/js/ads.js');return JSON.stringify({g:await a.isOn('ny-gallery'),tiles:document.querySelectorAll('#grid .tile').length,url:location.href})}catch(e){return 'ERR '+e}})()`)) + ')');
results.push('(gallery order: ' + (await ev(`[...document.querySelectorAll('#grid > *')].map(x=>x.classList.contains('ad-cell')?'AD':'c').join(' ')`)) + ')');
await ev(`document.querySelector('.ad-cell')&&document.querySelector('.ad-cell').scrollIntoView({block:'center'})`); await sleep(1200);
await shot('30-gallery-ad');
ok('gallery: native after card 6', await ev(`(()=>{const t=[...document.querySelectorAll('#grid > *')];const i=t.findIndex(x=>x.classList.contains('ad-cell'));return i===6&&!!t[i].querySelector('[data-ad-type="native"]')})()`));
ok('gallery: 300x250 after card 12', await ev(`(()=>{const t=[...document.querySelectorAll('#grid > *')];return !!t[13]&&t[13].classList.contains('ad-cell')&&!!t[13].querySelector('[data-ad-slot="ny-gallery-2"]')})()`));
// ---------- 1. every export, made in the page ----------
await b.goto(rx(card)); await sleep(1500);
const files = await ev(`(async()=>{
  const {loadCards}=await import('/newyear/js/cards.js'); const {prepare}=await import('/newyear/js/render.js'); const ex=await import('/newyear/js/export.js');
  const cs=await loadCards(); const c=cs.find(x=>x.id==='06-midnight-stars');
  const R=await prepare(c,{who:'one',to:'Emma',from:'Jack',note:${JSON.stringify(card.n)},mode:'ribbon',music:'auld'},'');
  const out={}; const t0=performance.now();
  const keep=async(k,f)=>{const b=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));out[k]={name:f.name,type:f.type,size:f.size,b64:btoa(s)}};
  await keep('png',await ex.makePNG(R,'9x16')); await keep('png45',await ex.makePNG(R,'4x5'));
  await keep('gif',await ex.makeGIF(R));
  try{await keep('video',await ex.makeVideo(R));}catch(e){out.video={err:String(e)}}
  try{await keep('teaser',await ex.makeVideo(R,{teaser:true}));}catch(e){out.teaser={err:String(e)}}
  out.ms=Math.round(performance.now()-t0); return out})()`);
for (const k of ['png', 'png45', 'gif', 'video', 'teaser']) {
  const f = files[k] || {};
  ok(`export ${k} non-empty`, f.size > 1000, f.err || `${f.name} ${f.type} ${Math.round((f.size || 0) / 1024)} KB`);
  if (f.b64) writeFileSync(join(OUT, f.name), Buffer.from(f.b64, 'base64'));
}
results.push(`(all exports in ${files.ms} ms)`);

// ---------- 1b. export loudness: the Status MP4 of a decorated card, a cloth bundle card and a scene card, decoded
// back from the file (AAC) and measured: about -16 LUFS integrated (±1), true peak ≤ -1.5 dBTP (audio.js loudnorm) ----------
const loud = await ev(`(async()=>{
  const {loadCards}=await import('/newyear/js/cards.js'); const {prepare}=await import('/newyear/js/render.js'); const ex=await import('/newyear/js/export.js');
  const {measureLoudness}=await import('/newyear/js/audio.js'); const cs=await loadCards(), ac=new AudioContext(), out=[];
  for (const [label,id,mode,extra] of [['decorated','06-midnight-stars','ribbon',{}],['bundle','01-black-gold-crystal','bundle',{fabric:'heritage'}],['scene','27-northern-lights','ribbon',{}]]){
    try{
      const R=await prepare(cs.find(x=>x.id===id),{who:'one',to:'Emma',from:'Jack',note:'Another year of terrible ideas and great memories.',mode,music:'auld',...extra},'');
      const f=await ex.makeVideo(R), buf=await ac.decodeAudioData(await f.arrayBuffer()), m=measureLoudness(buf);
      out.push({label,id,lufs:+m.lufs.toFixed(1),tp:+m.tp.toFixed(1),s:+buf.duration.toFixed(1)});
    }catch(e){out.push({label,id,err:String(e)})}
  }
  return out})()`);
for (const m of loud) ok(`export loudness (${m.label}: ${m.id}) about -16 LUFS, true peak ≤ -1.5 dBTP`, !m.err && m.lufs >= -17 && m.lufs <= -15 && m.tp <= -1.5, m.err || `${m.lufs} LUFS · ${m.tp} dBTP · ${m.s} s`);

// ---------- 2. ads ON: every place ----------
await b.goto(`${BASE}/newyear/make/?card=03-emerald-frost`); await sleep(1800);
await ev(`document.querySelector('[data-ad-slot="ny-maker"]').scrollIntoView({block:'center'})`); await sleep(1200);
await shot('31-maker-ad');
ok('maker: 320x50 under the buttons', await ev(`!!document.querySelector('[data-ad-slot="ny-maker"] iframe[src*="s=320x50"]')`));
ok('maker: gap from the buttons ≥ 14px', await ev(`document.querySelector('[data-ad-slot="ny-maker"]').getBoundingClientRect().top - document.querySelector('.nav').getBoundingClientRect().bottom >= 14`));
const chip = await ev(`(()=>{const a=document.querySelector('a[data-sl="ny-sl-maker"]');return a?{hidden:a.hidden,text:a.textContent.trim(),rel:a.rel,target:a.target,https:/^https:/.test(a.href)}:null})()`);
ok('smartlink chip labelled + rel', chip && !chip.hidden && chip.text === 'AD· Sponsored' && chip.rel === 'sponsored noopener' && chip.https, JSON.stringify(chip));
// to the share screen (no photo)
await ev(`document.getElementById('next').click()`); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
for (let i = 0; i < 3; i++) { await ev(`document.getElementById('next').click()`); await sleep(250); }
await ev(`document.getElementById('next').click()`); await sleep(1400);
await shot('32-making-ad');
ok('making: 300x250', await ev(`!!document.querySelector('[data-ad-slot="ny-making"] iframe[src*="s=300x250"]')`));
await sleep(3000);
await ev(`document.querySelector('[data-ad-slot="ny-share"]').scrollIntoView({block:'center'})`); await sleep(1200);
await shot('33-share-ad');
ok('share: 300x250 under the teaser', await ev(`!!document.querySelector('[data-ad-slot="ny-share"] iframe[src*="s=300x250"]')`));
// teaser export through the real sheet
await ev(`document.getElementById('teaserBtn').click()`); await sleep(900); await shot('34-save-teaser-rendering');
const teaserOk = await waitFor(`!!document.querySelector('.save [data-out] video')`); await sleep(800); await shot('35-save-teaser-done');
ok('save sheet: teaser file ready', teaserOk);
await ev(`document.querySelector('.save [data-x]').click()`); await sleep(400);
// receiver: sticky bar + after-reveal native + save screen
await b.goto(rx(card)); await sleep(1800);
const st = await ev(`(()=>{const s=document.getElementById('stick'),c=document.getElementById('rxStage').getBoundingClientRect(),r=s.getBoundingClientRect();return {hidden:s.hidden,away:s.classList.contains('away'),overlap:!s.hidden&&!s.classList.contains('away')&&r.top<c.bottom}})()`);
ok('receiver: sticky bar never over the card', !st.overlap, JSON.stringify(st));
ok('receiver: no after-reveal ad before the reveal', await ev(`!document.querySelector('[data-ad-slot="ny-rx-after"]').dataset.adMounted`));
await shot('36-rx-wrapped-sticky');
await drag(); await sleep(6200);
await ev(`document.getElementById('sendBack').scrollIntoView({block:'center'})`); await sleep(1000);
await shot('37-rx-after-ad');
ok('receiver: native after the reveal', await ev(`!!document.querySelector('[data-ad-slot="ny-rx-after"] .ad-native')`));
ok('receiver: sticky bar shows below the opened card', await ev(`!document.getElementById('stick').hidden`));
await ev(`document.getElementById('saveRx').click()`); await sleep(1200); await shot('38-save-video-rendering');
const videoOk = await waitFor(`!!document.querySelector('.save [data-out] video')`); await sleep(800); await shot('39-save-video-done');
ok('save sheet: video ready', videoOk);
await ev(`document.querySelector('.save [data-f="image"]').click()`); await sleep(2500); await shot('40-save-image');
await ev(`document.querySelector('.save [data-f="gif"]').click()`); await waitFor(`!!document.querySelector('.save [data-out] img[src^="blob:"]') && document.querySelector('.save [data-f="gif"]').classList.contains('on') && document.querySelector('.save [data-prog]').hidden`); await sleep(600); await shot('41-save-gif');
ok('save sheet: ny-save ad', await ev(`!!document.querySelector('.save [data-ad-slot="ny-save"] iframe')`));
// card page
await b.goto(`${BASE}/newyear/card/12-rose-romance/`); await sleep(1500); await shot('42-card-page');
ok('card page OG image', /og\/cards\/12-rose-romance\.jpg/.test(await ev(`document.querySelector('meta[property="og:image"]').content`)));

// ---------- 3. ads OFF (ads.json master:false) ----------
adsOff = true;
await b.send('Fetch.enable', { patterns: [{ urlPattern: '*ads.json*' }] });
await b.goto(`${BASE}/newyear/make/?card=03-emerald-frost&t=off`); await sleep(2000);
ok('ads off: no maker banner', await ev(`!document.querySelector('[data-ad-slot="ny-maker"] iframe')`));
ok('ads off: chip hidden', await ev(`document.querySelector('a[data-sl="ny-sl-maker"]').hidden`));
await b.goto(rx(card) .replace('?t=', '?off=1&t=')); await sleep(1800);
ok('ads off: no sticky bar', await ev(`document.getElementById('stick').hidden`));
await b.goto(`${BASE}/newyear/?off=1`); await sleep(1800);
ok('ads off: no gallery ad cells', await ev(`document.querySelectorAll('.ad-cell').length===0`));

writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nconsole errors:\n' + (errors.join('\n') || 'none') + '\n');
console.log(results.join('\n')); console.log('console errors:', errors.length ? errors : 'none');
b.close(); process.exit(0);
