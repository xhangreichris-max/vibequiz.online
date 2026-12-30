// test_ny_banner.mjs: the slim "Christmas is over → New Year cards" banner on the free /xmas/ pages (xmas/tools/ny_banner.py).
//   node xmas/tools/test_ny_banner.mjs [port]      (serve dist first: node newyear/tools/serve.mjs 8790 dist)
// Phone (390) and desktop (1280) widths, on one page of each kind. Checks: the bar is the first thing on the page, 40 px,
// one line, nothing fixed on top of it, the link; layout shift while loading (buffered layout-shift entries); dismiss
// hides it and a reload keeps it hidden from the first paint with no shift; the pages that must not have it.
// Ads: every test browser maps the ad host to this machine (cdp.mjs), so no ad is ever loaded.
import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const PORT = process.argv[2] || '8790', BASE = `http://127.0.0.1:${PORT}`, OUT = 'C:/Users/chris/AppData/Local/Temp/nyb-shots';
mkdirSync(OUT, { recursive: true });
const results = [], ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const b = await launch(12391); for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__cls=0;window.__shifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;window.__cls+=e.value;window.__shifts.push([+e.value.toFixed(4),(e.sources||[]).map(s=>s.node&&(s.node.id||s.node.className||s.node.nodeName)).join('|').slice(0,60)])}}).observe({type:'layout-shift',buffered:true});` });
const ev = js => b.eval(js);
const PAGES = ['/xmas/', '/xmas/wishes/friends/', '/xmas/bible-verses/', '/xmas/express/', '/xmas/window.html'];
const NOT = ['/xmas/pro/', '/xmas/pro/make.html', '/xmas/family/', '/xmas/family/ride/', '/xmas/express/ride/', '/xmas/c/', '/xmas/c/stars/', '/xmas/wishes/new-year-2027/'];

for (const [w, h, tag] of [[390, 844, 'phone'], [1280, 800, 'desktop']]) {
  await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  for (const p of PAGES) {
    await ev(`try{localStorage.removeItem('vq-nyb')}catch(e){}`).catch(() => {});
    await b.goto(BASE + p); await sleep(2500);
    const r = await ev(`(()=>{const n=document.getElementById('nyb');if(!n)return null;const R=n.getBoundingClientRect(),a=n.querySelector('a'),A=a.getBoundingClientRect();
      const top=document.elementFromPoint(w/2-60,20), cover=top&&!n.contains(top);
      const first=[...document.body.children].find(e=>!['SCRIPT','STYLE','NOSCRIPT','LINK'].includes(e.tagName));
      return {top:R.top,h:R.height,first:first===n,lines:Math.round(a.clientHeight/17),cut:a.scrollHeight>a.clientHeight+1||a.scrollWidth>a.clientWidth+1,cover:cover?(top.id||top.className||top.tagName):'',href:a.getAttribute('href'),text:a.textContent,cls:+window.__cls.toFixed(4),shifts:window.__shifts}})()`.replace(/\bw\b/g, w));
    if (!r) { ok(`${tag} ${p}: banner present`, false); continue; }
    ok(`${tag} ${p}: first on the page, 40 px, whole text shown, not covered`, r.first && r.top === 0 && r.h === 40 && !r.cut && !r.cover, `h ${r.h}, ${r.lines} line(s)${r.cut ? ', TEXT CUT' : ''}${r.first ? '' : ', NOT FIRST'}${r.cover ? ' covered by ' + r.cover : ''}`);
    ok(`${tag} ${p}: link`, r.href === '/newyear/?utm_source=xmas&utm_medium=banner' && r.text === 'Christmas is over 🎄 Send a New Year 2027 card instead →');
    // the banner itself never moves (never a shift source); the page's own total stays well under the 0.1 "good" line (its
    // web-font swap in the hero shifts a little on a cold load, with or without the banner: live without it ~0.008)
    ok(`${tag} ${p}: the banner causes no layout shift`, !r.shifts.some(([, src]) => /nyb/.test(src)) && r.cls < 0.05, `page CLS ${r.cls}${r.shifts.length ? ' ' + JSON.stringify(r.shifts) : ''}`);
    const shot = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70, clip: { x: 0, y: 0, width: w, height: Math.min(h, 420), scale: 1 } });
    writeFileSync(`${OUT}/${tag}-${p.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'xmas'}.jpg`, Buffer.from(shot.data, 'base64'));
  }
}
// dismiss → hidden; reload → hidden from the first paint, no shift; the next page too
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await ev(`try{localStorage.removeItem('vq-nyb')}catch(e){}`); await b.goto(BASE + '/xmas/wishes/friends/'); await sleep(1500);
const y0 = await ev(`document.querySelector('h1').getBoundingClientRect().top`);
await ev(`document.querySelector('#nyb button').click()`); await sleep(300);
ok('dismiss hides it at once', await ev(`getComputedStyle(document.getElementById('nyb')).display==='none' && localStorage.getItem('vq-nyb')==='1'`),
  `h1 moved ${y0} → ${await ev(`document.querySelector('h1').getBoundingClientRect().top`)} (a user-initiated change, not counted as CLS)`);
await b.goto(BASE + '/xmas/wishes/friends/'); await sleep(2000);
ok('after a reload: hidden from the first paint, no shift', await ev(`document.documentElement.classList.contains('nyb-off') && getComputedStyle(document.getElementById('nyb')).display==='none' && window.__cls<0.01`), `CLS ${await ev('window.__cls.toFixed(4)')}`);
await b.goto(BASE + '/xmas/bible-verses/'); await sleep(1500);
ok('and on the next /xmas/ page', await ev(`getComputedStyle(document.getElementById('nyb')).display==='none'`));
await ev(`localStorage.removeItem('vq-nyb')`);
// the pages that must not have it
for (const p of NOT) { const html = await (await fetch(BASE + p)).text(); ok(`no banner on ${p}`, !html.includes('id="nyb"')); }
console.log('\n' + results.join('\n') + `\nscreenshots: ${OUT}`);
b.close(); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
