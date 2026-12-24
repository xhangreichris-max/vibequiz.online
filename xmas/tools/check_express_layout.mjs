// check_express_layout.mjs: the Christmas Eve Express letter pieces and the dining-car card at phone, tablet and desktop
// sizes (cdp.mjs). Puts each piece on screen the way the ride does (#piece overlay with the real piece art) and the
// dining car with its place card, then measures and screenshots them.
//   node xmas/tools/serve.mjs 8770 dist      (other shell)
//   node xmas/tools/check_express_layout.mjs <shots dir> [sizes, default: all]
// Checks: the paper keeps its image's aspect ratio (no stretch), the text box is at least 220 px wide (or the whole
// paper on a very small phone), the paper fits on screen, and the place card's text is not one letter per line.
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { encodeExpress } from '../public/js/core/payload.js';
import { toneLines } from '../public/js/express/tones.js';

process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.env.BASE || 'http://localhost:8770';
const SHOTS = resolve(process.argv[2] || 'express-layout'); mkdirSync(SHOTS, { recursive: true });
const SIZES = (process.argv[3] || '1240x671,1366x768,1920x1080,768x1024,390x844,360x740').split(',').map(s => s.split('x').map(Number));
let fails = 0, port = 11000;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const L = toneLines('p', 'Aanya');
const link = `${BASE}/xmas/express/ride/#${encodeExpress({ to: 'Aanya', from: 'Chris', tn: 'p', l: L })}`;

for (const [w, h] of SIZES) {
  const tag = `${w}x${h}`;
  const b = await launch(port++); await b.send('Page.enable'); await b.send('Runtime.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  await b.goto(link); await sleep(1500);
  // the piece art (body.a2) loads with the dining chapter: load it now
  await b.eval(`document.body.classList.add('a2')`); await sleep(1200);
  const shot = async n => { const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(SHOTS, `${n}-${tag}.jpg`), Buffer.from(r.data, 'base64')); };
  for (let n = 1; n <= 4; n++) {
    await b.eval(`(()=>{const pp=document.querySelector('#piece .pp');pp.dataset.n=${n};document.getElementById('pn').textContent='PIECE ${n} OF 4';const pt=document.getElementById('pt');pt.style.fontSize='';pt.textContent=${JSON.stringify(L[n - 1])};let fs=parseFloat(getComputedStyle(pt).fontSize)||21;while(pp.scrollHeight>pp.clientHeight+1&&fs>13){fs-=1;pt.style.fontSize=fs+'px'}document.getElementById('piece').classList.add('on')})()`);   // as ride.js fitPiece()
    await sleep(1200);   // the paper grows in (.7 s)
    const m = await b.eval(`(()=>{const pp=document.querySelector('#piece .pp'),pt=document.getElementById('pt'),r=pp.getBoundingClientRect(),t=pt.getBoundingClientRect(),cs=getComputedStyle(pt),lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.4;
      const im={1:.911,2:1.073,3:.841,4:1.173}[pp.dataset.n],inside=pp.scrollHeight<=pp.clientHeight+1;return {inside,fs:parseFloat(getComputedStyle(pt).fontSize),im,w:Math.round(r.width),h:Math.round(r.height),tw:Math.round(t.width),lines:Math.round(t.height/lh),chars:pt.textContent.length,fits:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,ratio:(r.width/r.height).toFixed(3)}})()`);
    ok(m.tw >= 220 && m.fits && m.inside && Math.abs(m.ratio - m.im) < 0.02, `${tag} piece ${n}: paper ${m.w}×${m.h} (w/h ${m.ratio}, image ${m.im}), text box ${m.tw} px at ${m.fs} px, ${m.lines} lines for ${m.chars} chars, inside the paper: ${m.inside}, on screen: ${m.fits}`);
    await shot(`piece${n}`);
    await b.eval(`document.getElementById('piece').classList.remove('on')`); await sleep(400);
  }
  // the dining car: the place card on the table and the note under the napkin
  await b.eval(`(()=>{document.querySelectorAll('.scene').forEach(s=>s.classList.remove('on'));const s=document.getElementById('s4');s.classList.add('on','open','lit');s.querySelectorAll('img[data-img]').forEach(i=>{if(!i.src)i.src='../../art/express/'+i.dataset.img+'.webp'});document.getElementById('e2').classList.add('on')})()`);
  await sleep(2200);
  const c = await b.eval(`(()=>{const c=document.getElementById('card').getBoundingClientRect(),t=document.querySelector('#card div'),e=document.getElementById('e2').getBoundingClientRect();return {cw:Math.round(c.width),ch:Math.round(c.height),tl:Math.round(t.getBoundingClientRect().height/parseFloat(getComputedStyle(t).lineHeight||'30')),ew:Math.round(e.width),eh:Math.round(e.height)}})()`);
  ok(c.cw >= 120 && c.tl <= 2, `${tag} dining car: place card ${c.cw}×${c.ch} (name in ${c.tl} line(s)), the note under the napkin ${c.ew}×${c.eh}`);
  await shot('dining');
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
