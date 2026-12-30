// test_wishes_rel.mjs: /xmas/wishes/new-year-2027/ sends every maker link to the New Year maker with the right ?rel=, and
// the New Year maker preselects that chip.
//   node newyear/tools/test_wishes_rel.mjs [port]        local build (serve dist first: node newyear/tools/serve.mjs 8790 dist)
//   node newyear/tools/test_wishes_rel.mjs --live         the live site: ?rel=friend / ?rel=colleague on /newyear/make/ only
// The live run first opens /newyear/?vqdev=1 (internal traffic: no analytics) and every test browser maps the ad host to
// this machine (cdp.mjs), so no ad is ever loaded.
import { launch, sleep } from '../../xmas/tools/cdp.mjs';

const LIVE = process.argv.includes('--live'), PORT = process.argv.slice(2).find(a => /^\d+$/.test(a)) || '8790';
const BASE = LIVE ? 'https://vibequiz.online' : `http://127.0.0.1:${PORT}`;
const results = [], ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const b = await launch(12377); for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const ev = js => b.eval(js);
const chipOn = async () => { for (let i = 0; i < 40; i++) { const r = await ev(`(()=>{const w=document.querySelector('#who .on');if(w&&w.dataset.w==='all')return 'Everyone';const c=document.querySelector('#rel .chip.on');return c?c.dataset.r:''})()`); if (r) return r; await sleep(250); } return ''; };

if (LIVE) {
  await b.goto(`${BASE}/newyear/?vqdev=1`); await sleep(1500);
  ok('internal-traffic flag set (no analytics on these visits)', (await ev(`localStorage.getItem('vq-dev')`)) === '1');
  for (const [q, want] of [['friend', 'Friend'], ['colleague', 'Colleague'], ['everyone', 'Everyone'], ['mom', 'Mom'], ['far', 'Far']]) {
    await b.goto(`${BASE}/newyear/make/?rel=${q}`); await sleep(1500);
    const on = await chipOn(), note = await ev(`(document.getElementById('note')||{}).value||''`);
    ok(`live /newyear/make/?rel=${q} preselects ${want}`, on === want, `chip on: ${on || 'none'}; first template: "${note.slice(0, 48)}…"`);
  }
} else {
  await b.goto(`${BASE}/xmas/wishes/new-year-2027/`); await sleep(1500);
  const links = await ev(`[...document.querySelectorAll('a')].map(a=>a.getAttribute('href')).filter(h=>h&&(h.includes('/make/')||h.includes('make.html')))`);   // maker paths only (share links carry the wish text)
  ok('every maker link on the page is the New Year maker', links.length >= 34 && links.every(h => h.startsWith('/newyear/make/')), `${links.length} links`);
  ok('no Pro maker / sheet link left', !(await ev(`!!document.querySelector('a[href*="/xmas/pro/make"], a[data-make]')`)));
  ok('no name banner (the New Year maker takes no ?to)', !(await ev(`!!document.querySelector('.name-banner')`)));
  const pst = await ev(`(()=>{const i=document.querySelector('.kw-poster img');return {src:i.getAttribute('src'),alt:i.alt,ok:i.complete&&i.naturalWidth===720}})()`);
  ok('top poster is the New Year card (loads, New Year alt text)', pst.src === '/xmas/art/wishes/newyear-01-poster.webp' && pst.ok && /New Year 2027 card/.test(pst.alt) && !/Christmas/.test(pst.alt), `${pst.src} · "${pst.alt.slice(0, 60)}…"`);
  const tops = await ev(`['#topCta','.kw-poster','.foot-cta a','#stickyCta a'].map(s=>document.querySelector(s).getAttribute('href'))`);
  ok('top, poster, footer and sticky buttons → ?rel=everyone', tops.every(h => h === '/newyear/make/?rel=everyone'), tops.join(' '));
  // tap "Make it a card" in each group (a real click; the links are plain navigation) → the maker's chip
  for (const [label, grp, nth, want] of [['a friends wish', 'g-for-friends', 1, 'Friend'], ['a coworkers wish', 'g-for-coworkers', 1, 'Colleague'],
    ['"Mom and Dad…"', 'g-for-family', 2, 'Mom'], ['"Distance can\'t keep me…"', 'g-for-family', 6, 'Far'], ['a general wish', 'g-happy-new-year-2027-wishes', 1, 'Everyone'],
    ['another family wish', 'g-for-family', 1, 'Everyone'], ['a short wish', 'g-short-new-year-wishes', 1, 'Everyone']]) {
    await b.goto(`${BASE}/xmas/wishes/new-year-2027/`); await sleep(1200);
    const href = await ev(`(()=>{const a=document.querySelectorAll('#${grp} .item')[${nth - 1}].querySelector('.item-acts a');a.scrollIntoView({block:'center'});const r=a.getBoundingClientRect();window.__xy=[r.left+r.width/2,r.top+r.height/2];return a.getAttribute('href')})()`);
    const [x, y] = await ev('window.__xy');
    const nav = new Promise(r => { const f = m => { if (m.method === 'Page.loadEventFired') { b.off(f); r(); } }; b.on(f); });
    await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await Promise.race([nav, sleep(8000)]); await sleep(1000);
    const at = await ev('location.pathname + location.search'), on = await chipOn();
    ok(`tap ${label} → ${want}`, at === href && on === want, `${at} · chip on: ${on || 'none'}`);
  }
}
console.log('\n' + results.join('\n'));
b.close(); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
