// test_ads.mjs: the ad slots (js/core/adslots.js, /xmas/ads.json), with NO ad fill: every request to the ad host
// (bauval.org) is answered here with a grey stand-in box, so nothing reaches Adsterra.
//   python build.py && node xmas/tools/serve.mjs 8770 dist      (other shell)
//   node xmas/tools/test_ads.mjs <shots dir>
// Per page (390×844 and 1366×768): no ad request before the slot nears the screen, then the slot fills with the right
// size, the plain banners are not sandboxed, labels; the runtime switches (master off, slot off, file missing / broken →
// nothing); and the never-ad pages load no ad code at all. The Express ride's chips + end banner: test_express.mjs.
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// no test browser may ever reach the ad network (never test ad fill): bauval.org resolves to this machine, and sandboxed
// frames stay in the page's process so the stand-in answers them too (a sandboxed frame's own process isn't intercepted)
process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess,IsolateSandboxedIframes --host-resolver-rules=MAP bauval.org 127.0.0.1,MAP www.bauval.org 127.0.0.1').trim();
const BASE = process.env.BASE || 'http://localhost:8770';
const SHOTS = resolve(process.argv[2] || 'ads-shots'); mkdirSync(SHOTS, { recursive: true });
let fails = 0, port = 11200;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NATIVE = 'd1846a666f3771915c9c087c84bc9677';
// the stand-ins: a banner draws a box of atOptions' size; the native banner fills its container
const STUB_BANNER = `(function(){var o=window.atOptions||{};document.write('<div style="width:'+o.width+'px;height:'+o.height+'px;box-sizing:border-box;border:2px dashed #888;background:repeating-linear-gradient(45deg,#ddd,#ddd 8px,#eee 8px,#eee 16px);font:600 12px system-ui;color:#555;display:flex;align-items:center;justify-content:center">TEST · '+o.width+'×'+o.height+' banner (no ad)</div>')})();`;
const STUB_NATIVE = `(function(){var c=document.getElementById('container-${NATIVE}');if(c)c.innerHTML='<div style="height:120px;border:2px dashed #888;background:repeating-linear-gradient(45deg,#ddd,#ddd 8px,#eee 8px,#eee 16px);font:600 12px system-ui;color:#555;display:flex;align-items:center;justify-content:center">TEST · native banner (no ad)</div>'})();`;

async function open(view, { ads = null } = {}) {
  const b = await launch(port++); const reqs = [], errors = [];
  b.on(m => {
    if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.url);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url, id = m.params.requestId;
      const reply = (code, type, body) => b.send('Fetch.fulfillRequest', { requestId: id, responseCode: code, responseHeaders: [{ name: 'Content-Type', value: type }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(body).toString('base64') });
      if (/^https?:\/\/(www\.)?bauval\.org\//.test(u)) return reply(200, 'application/javascript', u.includes(NATIVE) ? STUB_NATIVE : STUB_BANNER);   // by host: our frame's own URL names the host in its query
      if (/\/xmas\/ads\.json/.test(u) && ads) return ads === 404 ? reply(404, 'text/plain', 'no') : reply(200, 'application/json', typeof ads === 'string' ? ads : JSON.stringify(ads));
      return b.send('Fetch.continueRequest', { requestId: id });
    }
  });
  for (const d of ['Runtime', 'Page', 'Network']) await b.send(d + '.enable');
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*bauval.org*' }, { urlPattern: '*/xmas/ads.json*' }] });
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: view[0] > 820 ? 1 : 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const shot = async (n, sel) => {
    if (sel) { await b.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'center'})`); await sleep(700); }
    const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 }); writeFileSync(join(SHOTS, `${n}-${view.join('x')}.jpg`), Buffer.from(r.data, 'base64'));
  };
  return { b, reqs, errors, shot };
}
const KEYS = { '300x250': 'cd800b234dddc8d25ccc7de779bcf38d', '320x50': '602416db8b8c4e2d32b2ad749028909c', '728x90': '0cd7abf95853b724ebf78bdf2ecf02d1' };
/** the exact Adsterra URLs: banners <host>/22/<key of that size>, the native <host>/21/<native key>; nothing else */
const exact = async (reqs, size) => {   // waits (up to 6 s) for the request: the frame's script loads a moment after the frame
  const want0 = size === 'native' ? `https://bauval.org/21/${NATIVE}` : `https://bauval.org/22/${KEYS[size]}`;
  for (let i = 0; i < 30 && !reqs.includes(want0); i++) await sleep(200);
  const net = reqs.filter(u => /^https?:\/\/(www\.)?bauval\.org\//.test(u)); const want = size === 'native' ? `https://bauval.org/21/${NATIVE}` : `https://bauval.org/22/${KEYS[size]}`;
  return { ok: net.includes(want) && net.every(u => /^https:\/\/bauval\.org\/2[12]\/[a-f0-9]{32}$/.test(u)), want, got: net.join(' , ') || 'none' }; };
const adReqs = reqs => reqs.filter(u => /^https?:\/\/(www\.)?bauval\.org\/|\/xmas\/ads\/frame\.html/.test(u));
const slotInfo = (b, sel) => b.eval(`(()=>{const s=document.querySelector(${JSON.stringify(sel)});if(!s)return null;const f=s.querySelector('iframe'),r=s.getBoundingClientRect();
  return {size:s.dataset.adSize||'',label:(s.querySelector('.ad-label')||{}).textContent||'',sandbox:f?f.getAttribute('sandbox'):null,iframe:!!f,w:f?+f.width:0,h:f?+f.height:0,top:Math.round(r.top+scrollY),bottom:Math.round(r.bottom+scrollY),native:!!s.querySelector('[id^=container-]')}})()`);
const dist = (b, sel, other) => b.eval(`(()=>{const a=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(),o=[...document.querySelectorAll(${JSON.stringify(other)})].filter(e=>e.getBoundingClientRect().height>0);if(!o.length)return 9999;return Math.round(Math.min(...o.map(e=>{const q=e.getBoundingClientRect();const dx=Math.max(q.left-a.right,a.left-q.right,0),dy=Math.max(q.top-a.bottom,a.top-q.bottom,0);return Math.hypot(dx,dy)})))})()`);
async function scrollTo(b, sel) {   // scroll to the slot, then wait (up to 8 s) for it to fill, if it is going to
  await b.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'center'})`); await sleep(600);
  for (let i = 0; i < 40 && !(await b.eval(`(()=>{const s=document.querySelector(${JSON.stringify(sel)});return !!(s&&s.dataset.adSize&&(s.querySelector('iframe')||s.querySelector('[id^=container-] *')))})()`)); i++) await sleep(200);
  await sleep(600);
}

for (const view of [[390, 844], [1366, 768]]) {
  const tag = view.join('x'), desk = view[0] >= 768;
  console.log(`\n== ${tag}`);
  // ★2 the Express maker
  { const { b, reqs, shot } = await open(view);
    await b.goto(`${BASE}/xmas/express/`); await sleep(2000);
    ok(adReqs(reqs).length === 0, `${tag} Express maker: no ad request on the first screen`);
    await scrollTo(b, '[data-ad-slot=express_maker]');
    const s = await slotInfo(b, '[data-ad-slot=express_maker]');
    ok(s.iframe && s.size === (desk && s.w === 728 ? '728x90' : s.size) && (desk ? ['728x90', '300x250'].includes(s.size) : s.size === '300x250') && s.sandbox === null && s.label === 'Advertisement', `${tag} Express maker: ${s.size} banner (plain, not sandboxed), labelled "${s.label}"`);
    const d = await dist(b, '[data-ad-slot=express_maker]', '#xpGo, #xpPreview, .xp-share a, .xp-share button, #xpWa, #xpCopy');
    ok(d >= 200, `${tag} Express maker: ${d} px from the Create / share buttons`);
    { const x = await exact(reqs, s.size); ok(x.ok, `${tag} Express maker: requests exactly ${x.want} (got: ${x.got})`); }
    await shot('maker', '[data-ad-slot=express_maker]'); b.close(); }
  // ★3 + 7 a quiz
  { const { b, reqs, shot } = await open(view);
    await b.goto(`${BASE}/what-bird-am-i/`); await sleep(2000);
    const hiddenBefore = await b.eval(`getComputedStyle(document.querySelector('[data-ad-slot=quiz_result]')).display==='none'`);
    ok(hiddenBefore && adReqs(reqs).length === 0, `${tag} quiz: the result slot is hidden until there is a result, no ad request`);
    for (let i = 0; i < 60 && await b.eval(`document.getElementById('results-app').hidden`); i++) {
      await b.eval(`(()=>{const t=[...document.querySelectorAll('.answer-tile')].find(e=>e.offsetParent);if(t){t.click();return}const n=[...document.querySelectorAll('#quiz-app button')].find(e=>e.offsetParent&&!/back/i.test(e.textContent));if(n)n.click()})()`); await sleep(350);
    }
    ok(!(await b.eval(`document.getElementById('results-app').hidden`)), `${tag} quiz: finished, the result is showing`);
    await sleep(800); await scrollTo(b, '[data-ad-slot=quiz_result]');
    const s = await slotInfo(b, '[data-ad-slot=quiz_result]');
    ok(s.iframe && (desk ? ['728x90', '300x250'].includes(s.size) : s.size === '300x250') && s.sandbox === null, `${tag} quiz result: ${s.size} banner after the result`);
    const d = await dist(b, '[data-ad-slot=quiz_result]', '#results-app button, #results-app a.btn, #results-app .share-btn');
    ok(d >= 24, `${tag} quiz result: ${d} px below the result's buttons`);
    { const x = await exact(reqs, s.size); ok(x.ok, `${tag} quiz result: requests exactly ${x.want} (got: ${x.got})`); }
    await shot('quiz-result', '[data-ad-slot=quiz_result]');
    await scrollTo(b, '[data-ad-slot=quiz_article]'); await sleep(800);
    const n = await slotInfo(b, '[data-ad-slot=quiz_article]');
    ok(n.native && n.label === 'Sponsored' && reqs.some(u => u.includes(NATIVE)), `${tag} quiz article end: the native banner, labelled "${n.label}"`);
    { const x = await exact(reqs, 'native'); ok(x.ok && !!(await b.eval(`document.getElementById('container-${NATIVE}')`)), `${tag} quiz article: requests exactly ${x.want}, container-<key> in place`); }
    await shot('quiz-article', '[data-ad-slot=quiz_article]'); b.close(); }
  // ★4 a wishes page; and a kids page with none
  { const { b, reqs, shot } = await open(view);
    await b.goto(`${BASE}/xmas/wishes/friends/`); await sleep(2000);
    ok(adReqs(reqs).length === 0, `${tag} wishes: no ad request on the first screen`);
    await scrollTo(b, '[data-ad-slot=wishes_end]'); await sleep(800);
    const n = await slotInfo(b, '[data-ad-slot=wishes_end]');
    ok(n.native && n.label === 'Sponsored', `${tag} wishes end: the native banner before the FAQ, labelled "${n.label}"`);
    { const x = await exact(reqs, 'native'); ok(x.ok, `${tag} wishes end: requests exactly ${x.want} (got: ${x.got})`); }
    await shot('wishes-end', '[data-ad-slot=wishes_end]'); b.close(); }
  // 10 the window card maker's share step
  { const { b, reqs, shot } = await open(view);
    await b.goto(`${BASE}/xmas/window.html?dev=share&to=Anna&from=Chris&w=stable&static=1`); await sleep(3000);
    await scrollTo(b, '#ad-slot'); await sleep(600);
    const s = await slotInfo(b, '#ad-slot');
    ok(s && s.iframe && (desk ? ['300x250', '320x50'].includes(s.size) : s.size === '320x50'), `${tag} window card share step: ${s && s.size} banner after the share buttons`);
    { const x = await exact(reqs, s && s.size); ok(x.ok, `${tag} window card share step: requests exactly ${x.want} (got: ${x.got})`); }
    await shot('window-share', '#ad-slot'); b.close(); }
}

// the runtime switches (on the Express maker)
const CFG = { master: true, slots: { express_maker: true }, host: 'https://bauval.org', zones: { '300x250': 'cd800b234dddc8d25ccc7de779bcf38d', '320x50': '602416db8b8c4e2d32b2ad749028909c', '728x90': '0cd7abf95853b724ebf78bdf2ecf02d1', native: NATIVE } };
for (const [what, ads] of [['master off', { ...CFG, master: false }], ['the slot off', { ...CFG, slots: { express_maker: false } }], ['ads.json missing (404)', 404], ['ads.json broken', '{ not json'], ['an unknown host', { ...CFG, host: 'https://evil.example' }]]) {
  const { b, reqs } = await open([390, 844], { ads });
  await b.goto(`${BASE}/xmas/express/`); await sleep(1500); await scrollTo(b, '[data-ad-slot=express_maker]'); await sleep(600);
  const s = await slotInfo(b, '[data-ad-slot=express_maker]'), bad = reqs.filter(u => /evil\.example/.test(u));
  if (what === 'an unknown host') ok(s.iframe && !bad.length && adReqs(reqs).every(u => /bauval\.org|frame\.html/.test(u)), `switch: ${what} → ignored, the banner still comes only from bauval.org`);
  else ok(!s.iframe && !s.native && adReqs(reqs).length === 0, `switch: ${what} → no banner, no ad request`);
  b.close();
}

// the never-ad pages: no ad code loads at all
const NEVER = ['/xmas/family/', '/xmas/family/ride/', '/xmas/family/ride/?preview=1', '/xmas/pro/make.html', '/xmas/pro/', '/pricing/', '/terms/', '/privacy/', '/refund/', '/contact/', '/404.html',
  '/xmas/bible-verses/', '/xmas/bible-verses/for-kids/', '/xmas/wishes/kids/', '/xmas/wishes/religious/', '/xmas/wishes/teacher/', '/xmas/wishes/family/', '/xmas/', '/'];
for (const p of NEVER) {
  const { b, reqs } = await open([390, 844]);
  await b.goto(BASE + p); await sleep(1800);
  await b.eval(`scrollTo(0, document.body.scrollHeight)`); await sleep(1200);
  const code = reqs.filter(u => /adslots\.js|\/xmas\/ads\.json|\/xmas\/ads\/frame\.html|bauval\.org|core\/ads\.js/.test(u)), slots = await b.eval(`document.querySelectorAll('[data-ad-slot],.adchip,iframe[src*="/ads/"]').length`);
  ok(!code.length && !slots, `never: ${p} → no ad code (${reqs.length} requests, none for ads)${code.length ? ': ' + code.join(' , ') : ''}`);
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
