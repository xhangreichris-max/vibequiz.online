// test_boards.mjs: /newyear/wallpapers/ and /newyear/vision-board/ in headless Chrome at 360 and 390 px.
//   node newyear/tools/test_boards.mjs <out dir> [port]      (serve dist first: node newyear/tools/serve.mjs 8790 dist)
// Checks: no sideways scroll, the 13 Pinterest pin anchors land on their design, every Download / PDF link answers,
// Save as image and the word tool give the right sizes, ad bands keep 72 px from anything tappable and never sit next
// to a Download, load time on a throttled phone profile. Ad networks never load here (bauval.org → 127.0.0.1).
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [OUT = 'ny-boards', PORT = '8790'] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, results = [], errs = [];
const ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const b = await launch(12296); for (const d of ['Runtime', 'Page', 'Network']) await b.send(d + '.enable');
b.on(m => { if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const ev = js => b.eval(js);
const phone = w => b.send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 2, mobile: true });
const WP = '/newyear/wallpapers/', VB = '/newyear/vision-board/';
const PINS = [[WP, '01-black-gold-crystal', 'Black Gold Crystal'], [VB, 'words', 'Words to cut out'], [WP, '02-champagne-pearl', 'Champagne Pearl'], [VB, 'quotes', 'quotes'],
  [WP, '07-silver-snow', 'Silver Snow'], [VB, 'printable', 'PDF'], [VB, 'party', 'vision board night'], [WP, '06-midnight-stars', 'Midnight Stars'], [VB, 'festive-loom', 'Festive Loom'],
  [VB, 'your-word', 'own word'], [VB, 'funny', 'Honest goals'], [WP, 'plain-dark', 'Plain Dark Velvet'], [WP, 'festive-loom', 'Raivat Heritage']];
const scrollAll = async () => { await ev(`(async()=>{for(let y=0;y<document.body.scrollHeight;y+=500){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}scrollTo(0,0)})()`); await sleep(600); };

for (const w of [360, 390]) {
  await phone(w);
  for (const p of [WP, VB]) {
    await b.goto(BASE + p); await sleep(1200); await scrollAll();
    const sw = await ev(`[document.documentElement.scrollWidth, innerWidth]`);
    ok(`${w}px ${p} no sideways scroll`, sw[0] <= sw[1], sw.join(' ≤ '));
    // ad bands: 72 px clear of tappables, never next to a Download, height kept
    const ad = await ev(`(()=>{const out=[];const taps=[...document.querySelectorAll('a,button,input')].filter(e=>!e.closest('.adband')&&e.offsetParent).map(e=>[e,e.getBoundingClientRect()]);
      for(const band of document.querySelectorAll('.adband')){const r=band.getBoundingClientRect();let near=1e9,who='';for(const [e,q] of taps){const d=q.bottom<=r.top?r.top-q.bottom:q.top>=r.bottom?q.top-r.bottom:0;if(d<near){near=d;who=(e.textContent||e.tagName).trim().slice(0,30)}}
        const prev=band.previousElementSibling, next=band.nextElementSibling, dl=[prev,next].some(n=>n&&(n.matches('a[download]')||n.querySelector?.(':scope > a[download], :scope > .pair, :scope > .two')));
        out.push({slot:band.querySelector('[data-ad-slot]').dataset.adSlot,h:Math.round(r.height),near:Math.round(near),who,dl,hidden:band.hidden})}return out})()`);
    for (const a of ad) ok(`${w}px ${a.slot}: ${a.near} px to nearest tappable (${a.who}), not beside a Download, ${a.h} px kept`, a.hidden || (a.near >= 72 && !a.dl && a.h >= 200));
    if (w === 390) {
      const H = await ev(`document.documentElement.scrollHeight`);
      await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: Math.min(H, 16000), deviceScaleFactor: 1, mobile: true }); await sleep(900);
      const s = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(OUT, `page-${p.split('/')[2]}-390.jpg`), Buffer.from(s.data, 'base64'));
      await phone(390);
    }
  }
}

// pin anchors land on their design (390 px, cold load straight to the anchor)
await phone(390);
for (const [p, id, txt] of PINS) {
  await b.goto("about:blank"); await b.goto(`${BASE}${p}#${id}`); await sleep(1800);
  const r = await ev(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e)return null;const q=e.getBoundingClientRect();return {top:Math.round(q.top),txt:e.textContent.slice(0,300)}})()`);
  ok(`pin ${p}#${id} lands on "${txt}"`, r && r.top >= -4 && r.top <= 40 && r.txt.toLowerCase().includes(txt.toLowerCase()), r ? `top ${r.top}` : 'missing');
}

// every download and button target answers
await b.goto(BASE + WP); await sleep(800);
const links = await ev(`[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(h=>h.startsWith('/')))]`);
await b.goto(BASE + VB); await sleep(800);
links.push(...await ev(`[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(h=>h.startsWith('/')))]`));
const bad = [];
for (const h of new Set(links)) { const r = await fetch(BASE + h.split('#')[0]); if (r.status !== 200) bad.push(h + ' ' + r.status); }
ok(`all ${new Set(links).size} internal links and downloads answer 200`, !bad.length, bad.join(', '));
await b.goto(BASE + WP); await sleep(800);
const dls = await ev(`[...document.querySelectorAll('a[download]')].map(a=>[a.getAttribute('href'),a.getAttribute('download')])`);
ok(`wallpapers: ${dls.length} Download links (16×2 + 2), each a .jpg with a file name`, dls.length === 34 && dls.every(([h, n]) => /\.jpg$/.test(h) && /^vibequiz-.+\.jpg$/.test(n)));
const mk = await ev(`[...document.querySelectorAll('.wall')].map(s=>[s.id,s.querySelector('.mk1').getAttribute('href')])`);
ok('each card design opens that card in the maker', mk.filter(([i]) => /^\d/.test(i)).every(([i, h]) => h === `/newyear/make/?card=${i}`) && mk.length === 18);

// vision board tools (download clicks are caught: the picture also opens on the page)
await b.send('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
await b.goto(BASE + VB); await sleep(1200);
const size = async () => { await sleep(1300); const s = await ev(`(()=>{const i=document.getElementById('picImg');const o=[i.naturalWidth,i.naturalHeight,document.getElementById('pic').open];document.getElementById('picX').click();return o})()`); return s; };
await ev(`document.getElementById('your-word').scrollIntoView()`); await sleep(1500);
const bgs = await ev(`[...document.querySelectorAll('#bgs .chip')].map(c=>c.dataset.id)`);
let wordOk = 0;
for (const [k, id] of bgs.entries()) {
  for (const face of ['caps', 'script']) {
    await ev(`(()=>{document.querySelector('#bgs [data-id="${id}"]').click();document.querySelector('#faces [data-v="${face}"]').click();const i=document.getElementById('word');i.value=${JSON.stringify(k % 2 ? 'Slow mornings' : 'Courage')};i.dispatchEvent(new Event('input'));document.getElementById('wordSave').click()})()`);
    const s = await size(); if (s[0] === 1080 && s[1] === 1920 && s[2]) wordOk++; else ok(`word tool ${id}/${face}`, false, s.join('x'));
  }
}
ok(`word tool: ${wordOk}/${bgs.length * 2} exports are 1080×1920 (${bgs.length} backgrounds × 2 letterings)`, wordOk === bgs.length * 2 && bgs.length === 7);
await ev(`document.querySelector('#bgs [data-id="festive-loom"]').click()`); await sleep(1200);
await ev(`document.getElementById('wordPv').scrollIntoView({block:'center'})`); await sleep(300);
let s = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(join(OUT, 'word-tool-loom.jpg'), Buffer.from(s.data, 'base64'));
const save = async (sel, shape) => { if (shape) await ev(`document.querySelector('#shape [data-v="${shape}"]').click()`); await ev(`document.querySelector(${JSON.stringify(sel)}).click()`); return size(); };
ok('quote Save as image: phone 1080×1920', (await save('#quotes .q [data-do="save"]', 'phone')).slice(0, 2).join('x') === '1080x1920');
ok('quote Save as image: square 1080×1080', (await save('#quotes .q:nth-child(5) [data-do="save"]', 'square')).slice(0, 2).join('x') === '1080x1080');
ok('funny goal Save as image: square 1080×1080', (await save('#funny .q [data-do="save"]')).slice(0, 2).join('x') === '1080x1080');
const lo = await save('#festive-loom .q [data-do="save"]');
ok('loom word Save as image: 1080×1080 on Sunrise', lo.slice(0, 2).join('x') === '1080x1080');
await ev(`document.querySelector('#festive-loom .q [data-do="save"]').click()`); await sleep(1300);
s = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(join(OUT, 'loom-word-saved.jpg'), Buffer.from(s.data, 'base64'));
await ev(`document.getElementById('picX').click()`);
const copied = await ev(`(async()=>{let got='';navigator.clipboard.writeText=async t=>{got=t};document.querySelector('#quotes .q [data-do="copy"]').click();await new Promise(r=>setTimeout(r,300));return got})()`);
ok('Copy copies the quote', copied === 'Small steps still count in 2027.', copied);

// load time, throttled phone (1.6 Mbps, 150 ms, CPU 4×), cold cache
for (const p of [WP, VB]) {
  await b.send('Network.clearBrowserCache'); await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await b.goto('about:blank'); await sleep(200);
  await b.send('Page.navigate', { url: BASE + p }); await sleep(8000);
  const t = await ev(`(()=>{const n=performance.getEntriesByType('navigation')[0];const l=performance.getEntriesByType('largest-contentful-paint');const lcp=new Promise(()=>{});return {load:Math.round(n.loadEventEnd),dcl:Math.round(n.domContentLoadedEventEnd),kb:Math.round(performance.getEntriesByType('resource').reduce((a,r)=>a+(r.transferSize||0),n.transferSize)/1024)}})()`);
  const lcp = await ev(`new Promise(r=>{new PerformanceObserver(l=>{const e=l.getEntries();r(Math.round(e[e.length-1].startTime))}).observe({type:'largest-contentful-paint',buffered:true});setTimeout(()=>r(-1),1500)})`);
  ok(`${p} on a throttled phone: LCP ${lcp} ms, load ${t.load} ms, ${t.kb} KB`, lcp > 0 && lcp < 4000 && t.load > 0 && t.load < 4000);
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await b.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await b.send('Network.setCacheDisabled', { cacheDisabled: false });
}

writeFileSync(join(OUT, 'results.txt'), results.join('\n') + '\n\nerrors: ' + (errs.join('\n') || 'none') + '\n');
console.log("errors:", errs.length ? errs : 'none'); b.close(); process.exit(0);
