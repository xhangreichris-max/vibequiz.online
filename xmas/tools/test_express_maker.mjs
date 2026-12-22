// test_express_maker.mjs: The Christmas Eve Express maker (/xmas/express/), end to end (cdp.mjs, no packages).
//   node xmas/tools/serve.mjs 8766 dist   (other shell)
//   node xmas/tools/test_express_maker.mjs http://127.0.0.1:8766 <screenshot dir> <test photo dir> [port]
// Uploads are answered locally (Fetch interception): nothing reaches Cloudinary.
import { launch, sleep } from './cdp.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { decodeExpress } from '../public/js/core/payload.js';
import { PRESETS } from '../public/js/express/presets.js';

const [BASE = 'http://127.0.0.1:8766', SHOTS = 'shots', PHOTOS = '.', PORT = '9700'] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
let fails = 0, port = +PORT;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

async function open(view) {
  const b = await launch(port++);
  const errors = []; let up = 0;
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url, cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }];
      if (/api\.cloudinary\.com/.test(u)) {
        if (m.params.request.method === 'OPTIONS') return b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 204, responseHeaders: [...cors, { name: 'Access-Control-Allow-Methods', value: 'POST' }, { name: 'Access-Control-Allow-Headers', value: '*' }] });
        up++;
        return b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'application/json' }],
          body: Buffer.from(JSON.stringify({ public_id: `xmas/testph${up}aaa` })).toString('base64') });
      }
      const n = /testph(\d)/.exec(u)?.[1] || '1';
      b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'image/jpeg' }],
        body: readFileSync(join(PHOTOS, `testph${n}.jpg`)).toString('base64') });
    }
  });
  for (const d of ['Runtime', 'Log', 'Page', 'DOM']) await b.send(d + '.enable');
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*cloudinary.com*' }] });
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  return { b, errors, uploads: () => up };
}
const shot = async (b, name, full = false) => {
  const p = { format: 'png' };
  if (full) { const m = await b.send('Page.getLayoutMetrics'); p.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: m.cssContentSize.height, scale: 1 }; p.captureBeyondViewport = true; }
  const r = await b.send('Page.captureScreenshot', p); writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64'));
};
async function tap(b, sel) {
  const r = await b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===e||e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))]})()`);
  if (!r) { ok(false, `tap: ${sel} not found`); return; }
  await sleep(250);
  const r2 = await b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r2[0], y: r2[1] }] }); await sleep(60);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250);
}
const type = (b, sel, v) => b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const val = (b, sel) => b.eval(`document.querySelector(${JSON.stringify(sel)}).value`);
const vis = (b, sel) => b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;const r=e.getBoundingClientRect();return r.height>0&&r.width>0&&getComputedStyle(e).visibility!=='hidden'})()`);   // what is really on screen, not just the attribute

for (const view of [[390, 800], [360, 740]]) {
  const tag = view.join('x');
  console.log(`\n== maker ${tag}`);
  const { b, errors, uploads } = await open(view);
  await b.goto(`${BASE}/xmas/express/`);
  await sleep(1500);
  await shot(b, `maker-${tag}-1-hero`);
  ok(await b.eval(`document.title`) === 'The Christmas Eve Express: a free Christmas story letter | Vibequiz', `${tag}: title`);
  ok(await b.eval(`document.querySelector('link[rel=canonical]').href`) === 'https://vibequiz.online/xmas/express/', `${tag}: canonical`);
  ok(await b.eval(`!document.querySelector('meta[name=robots]').content.includes('noindex')`), `${tag}: indexable`);
  const over = await b.eval(`document.documentElement.scrollWidth > innerWidth + 1`);
  ok(!over, `${tag}: no sideways scroll`);

  // Pro clips: lazy (not loaded with the first screen), 3 styles, labelled Sample, < 400 KB, linking to their style
  const clipsAtStart = await b.eval(`performance.getEntriesByType('resource').filter(r=>r.name.includes('film/clips/')).length`);
  ok(clipsAtStart === 0, `${tag}: Pro clips not loaded with the first screen (${clipsAtStart})`);
  const pro = await b.eval(`(()=>{const s=document.querySelector('.xp-pro');if(!s)return null;return [...s.querySelectorAll('.xp-clips a')].map(a=>({href:a.getAttribute('href'),lazy:a.querySelector('img').loading==='lazy'&&!a.querySelector('img').getAttribute('src')?'lazy':'eager',sample:!!a.querySelector('.lx-sample'),src:a.querySelector('img').getAttribute('src')}))})()`);
  ok(pro && pro.length === 3 && pro.every(c => c.lazy === 'lazy' && c.sample) && pro.map(c => /style=([a-z]+)/.exec(c.href)?.[1]).join() === 'globe,carousel,train', `${tag}: "Want more? Pro video styles" with 3 lazy, labelled clips linking to their style`);
  await b.eval(`document.querySelector('.xp-pro').scrollIntoView()`);
  for (let i = 0; i < 30 && (await b.eval(`[...document.querySelectorAll('.xp-clips img')].filter(i=>i.complete&&i.naturalWidth).length`)) < 3; i++) await sleep(200);
  const sizes = await b.eval(`performance.getEntriesByType('resource').filter(r=>r.name.includes('film/clips/')).map(r=>[r.name.split('/').pop(),Math.round((r.encodedBodySize||r.transferSize)/1024)])`);
  ok(sizes.length === 3 && sizes.every(([, kb]) => kb > 0 && kb < 400), `${tag}: clips load when scrolled to, each < 400 KB: ${sizes.map(([n, k]) => n + ' ' + k + ' KB').join(', ')}`);
  if (tag === '390x800') { await sleep(1200); await shot(b, `maker-${tag}-0-pro-clips`); }
  await b.eval('scrollTo(0,0)');
  // validation
  await tap(b, '#xpGo');
  ok(await vis(b, '#xpErr') && /their name/i.test(await b.eval(`document.getElementById('xpErr').textContent`)), `${tag}: empty name is caught`);
  // names fill the letter
  await type(b, '#to', 'Aanya'); await type(b, '#from', 'Chris');
  ok((await val(b, '#l0')).startsWith('Dear Aanya, some journeys'), `${tag}: Partner letter has the name`);
  ok(await b.eval(`document.querySelector('.xp-clips a').getAttribute('href')`) === '/xmas/pro/make.html?style=globe&to=Aanya&from=Chris', `${tag}: Pro links carry the names`);
  await tap(b, 'input[name=tn][value=f] + span');
  ok((await val(b, '#l0')).startsWith('Dear Aanya, every good journey needs a friend'), `${tag}: Friend tone refills the letter`);
  await type(b, '#l1', 'You made 2026 so much lighter 😂🎄');
  await tap(b, 'input[name=tn][value=m] + span');
  ok((await val(b, '#l0')).startsWith('Dear Aanya, home is not a place') && (await val(b, '#l1')) === 'You made 2026 so much lighter 😂🎄', `${tag}: Family tone keeps the edited piece`);
  // photos
  const { root } = await b.send('DOM.getDocument');
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#xpFile' });
  await b.send('DOM.setFileInputFiles', { nodeId, files: [1, 2, 3].map(i => resolve(PHOTOS, `testph${i}.jpg`)) });
  for (let i = 0; i < 40 && (await b.eval(`document.querySelectorAll('.xp-ph').length`)) < 3; i++) await sleep(200);
  ok(await b.eval(`document.querySelectorAll('.xp-ph').length`) === 3 && !(await vis(b, '#xpAdd')), `${tag}: 3 photos added, the add button hides`);
  await b.eval(`document.getElementById('xpForm').scrollIntoView()`); await sleep(300);
  await shot(b, `maker-${tag}-2-form`, true);

  // preview (local photos) and back
  await tap(b, '#xpPreview'); await sleep(2000);
  ok(/\/xmas\/express\/ride\/\?preview=1#e2\./.test(await b.eval('location.href')), `${tag}: preview opens the journey`);
  const pv = decodeExpress(await b.eval('location.hash'), PRESETS);
  ok(pv && pv.to === 'Aanya' && pv.tn === 'm' && pv.ph.length === 0, `${tag}: preview link has the letter, no uploads`);
  await b.eval(`window.__express && window.__express.skip()`); await sleep(5000);
  ok(await b.eval(`(document.querySelector('#waiting img').src||'').startsWith('data:image/jpeg')`), `${tag}: preview shows the local photo at the arrival`);
  ok(!(await b.eval(`!document.getElementById('kiosk').hidden`)), `${tag}: no sponsored link in the preview`);
  await shot(b, `maker-${tag}-3-preview-arrival`);
  await b.eval('history.back()'); await sleep(2000);
  ok((await val(b, '#to')) === 'Aanya' && (await val(b, '#l1')) === 'You made 2026 so much lighter 😂🎄' && await b.eval(`document.querySelectorAll('.xp-ph').length`) === 3, `${tag}: back from the preview: draft and photos still there`);

  // get my link: consent, upload, the share screen
  await tap(b, '#xpGo');
  ok(await vis(b, '#xpConsent') && /3 photos will be uploaded so Aanya/.test(await b.eval(`document.getElementById('xpConsentT').textContent`)), `${tag}: consent step before any upload`);
  ok(uploads() === 0, `${tag}: nothing uploaded before consent`);
  await shot(b, `maker-${tag}-4-consent`);
  await tap(b, '#xpUp');
  for (let i = 0; i < 40 && !(await vis(b, '#xpDone')); i++) await sleep(200);
  ok(await vis(b, '#xpDone'), `${tag}: the ticket-ready screen`);
  const link = await val(b, '#xpLink'), c = decodeExpress(new URL(link).hash, PRESETS);
  ok(/#e2\./.test(link) && link.length < 260, `${tag}: compact link (${link.length} chars, one edited piece + 3 photos)`);
  ok(c && c.to === 'Aanya' && c.from === 'Chris' && c.tn === 'm' && c.ph.join() === 'testph1aaa,testph2aaa,testph3aaa' && c.l[1] === 'You made 2026 so much lighter 😂🎄', `${tag}: link = names, Family letter, edited piece, 3 photo ids`);
  ok(new URL(link).origin === 'https://vibequiz.online' && new URL(link).pathname === '/xmas/express/ride/', `${tag}: the link to send is on https://vibequiz.online (${link.slice(0, 44)}…)`);
  ok(new URL(await b.eval(`document.getElementById('xpOpen').href`)).origin === new URL(BASE).origin, `${tag}: "Preview their journey" stays on this server`);
  const wa = decodeURIComponent((await b.eval(`document.getElementById('xpWa').href`)).split('text=')[1]);
  ok(wa === `🎟️ Aanya, a ticket on the Christmas Eve Express is waiting for you… ${link}`, `${tag}: WhatsApp text`);
  await sleep(1200);
  await shot(b, `maker-${tag}-5-ready`);
  await tap(b, '#xpCopy');
  for (let i = 0; i < 25 && !(await b.eval(`!!document.querySelector('.ha-card')`)); i++) await sleep(200);   // live: house.js comes over the network first (~1.5 s)
  await sleep(300);
  const ad = await b.eval(`(()=>{const c=document.querySelector('.ha-card');return c?c.textContent:''})()`);
  ok(/Your link is ready/.test(ad) && /(A Pro Christmas film card|The Family Pack)/.test(ad) && !/Make this card Pro/.test(ad), `${tag}: house ad after the first share: ${ad.slice(0, 60)}…`);
  ok(await b.eval(`(()=>{const i=document.querySelector('.ha-clip img');return !!i&&['globe','carousel','train'].some(n=>i.src.includes('film/clips/'+n+'.webp'))&&!!document.querySelector('.ha-clip .lx-sample')})()`), `${tag}: house ad shows a looping Pro clip, labelled Sample`);
  await shot(b, `maker-${tag}-6-house-ad`);
  { const real = errors.filter(e => !e.includes('localhost:8787/price')); ok(!real.length, `${tag}: no console errors (the local price Worker is not running in tests)${real.length ? ': ' + real.join(' | ') : ''}`); }
  b.close();
}

// the NEW card on /xmas and a wishes page; the ride's "Book a seat" goes to the maker
{
  const { b, errors } = await open([390, 800]);
  await b.goto(`${BASE}/xmas/`); await sleep(1500);
  ok(await b.eval(`(()=>{const a=document.querySelector('.hero .xp-promo');return !!a&&a.getAttribute('href')==='/xmas/express/'&&/NEW: The Christmas Eve Express/.test(a.textContent)})()`), '/xmas/: NEW card in the hero');
  await b.eval(`document.querySelector('.hero .xp-promo').scrollIntoView({block:'center'})`); await sleep(400);
  await shot(b, 'landing-390-express-card');
  await b.goto(`${BASE}/xmas/wishes/friends/`); await sleep(1200);
  ok(await b.eval(`!!document.querySelector('.xp-promo-sec .xp-promo')`), '/xmas/wishes/friends/: Express card');
  await b.goto(`${BASE}/xmas/wishes/kids/`); await sleep(800);
  ok(await b.eval(`!document.querySelector('.xp-promo')`), '/xmas/wishes/kids/: no Express card');
  await b.goto(`${BASE}/xmas/express/ride/#e1.x`); await sleep(800);
  ok(await b.eval(`new URL(document.getElementById('mk').href).pathname`) === '/xmas/express/', 'ride: "Book a seat" opens the maker');
  ok(await b.eval(`!document.querySelector('.xp-pro,.xp-clips,[src*="film/clips"]')`), 'ride: no Pro clips on the receiver page');
  ok(!errors.filter(e => !/favicon/.test(e)).length, `landing/wishes: no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
