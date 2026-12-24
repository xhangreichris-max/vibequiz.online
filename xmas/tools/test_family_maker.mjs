// test_family_maker.mjs: the Family Express maker (/xmas/family/), end to end (cdp.mjs, no packages).
//   node xmas/tools/serve.mjs 8770 dist     (other shell, after python build.py)
//   node xmas/tools/test_family_maker.mjs <shots dir> <test photo dir>
// Part A (always): steps, checks, photos, draft, Family Pack claim (answered locally), consent, uploads (answered
//   locally: nothing reaches Cloudinary), the link, share texts, the preview ride, the ride page rules.
// Part B (PAY=1): a real Razorpay TEST-mode payment against the LOCAL dev Worker (never the live one):
//   RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/dev.mjs 8787
//   buy('family', ride) → Family Pack (10, this ride claimed) → a 2nd ride with "Use 1 of my 9 cards" (claimCard).
import { launch, sleep } from './cdp.mjs';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { decodeFamily } from '../public/js/family/codec.js';
import { LETTER_1 } from '../public/js/family/config.js';

const BASE = process.env.BASE || 'http://localhost:8770';
const [SHOTS = 'family-maker-shots', PHOTOS = '.'] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
let fails = 0, port = 9800, PRICE_REPLY = null;   // what the stubbed Worker's GET /price answers (null: invalid → INR fallback)
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const fakeTok = p => b64u({ v: 1, exp: Math.floor(Date.now() / 1000) + 864e3, ...p }) + '.test';

async function open(view = [390, 844]) {
  const b = await launch(port++);
  const errors = []; let up = 0; const claims = [];
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url, id = m.params.requestId, cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Methods', value: 'POST' }, { name: 'Access-Control-Allow-Headers', value: '*' }];
      const json = o => b.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(o)).toString('base64') });
      if (m.params.request.method === 'OPTIONS') return b.send('Fetch.fulfillRequest', { requestId: id, responseCode: 204, responseHeaders: cors });
      if (/api\.cloudinary\.com/.test(u)) { up++; return json({ public_id: `xmas/testph${up}aaa` }); }
      if (/localhost:8787\/claim/.test(u)) { const card = JSON.parse(m.params.request.postData).card; claims.push(card); return json({ ok: true, card, token: fakeTok({ t: 'card', card, fam: 1 }), left: 8 }); }
      if (/localhost:8787\/price/.test(u)) return json(PRICE_REPLY || { ok: true, currency: 'INR' });
      const n = /testph(\d)/.exec(u)?.[1] || '1';
      b.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'image/jpeg' }], body: readFileSync(join(PHOTOS, `testph${((n - 1) % 3) + 1}.jpg`)).toString('base64') });
    }
  });
  for (const d of ['Runtime', 'Log', 'Page', 'DOM']) await b.send(d + '.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  return { b, errors, uploads: () => up, claims };
}
const shot = async (b, name, full = false) => {
  const p = { format: 'jpeg', quality: 75 };
  if (full) { const m = await b.send('Page.getLayoutMetrics'); p.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: m.cssContentSize.height, scale: 1 }; p.captureBeyondViewport = true; }
  const r = await b.send('Page.captureScreenshot', p); writeFileSync(join(SHOTS, name + '.jpg'), Buffer.from(r.data, 'base64'));
};
async function tap(b, sel) {
  const r = await b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});return 1})()`);
  if (!r) { ok(false, `tap: ${sel} not found`); return false; }
  await sleep(250);
  const p = await b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return [x,y,!!t&&(t===e||e.contains(t)||t.contains(e)),Math.round(r.height)]})()`);
  if (!p[2]) console.log(`   note: ${sel} is covered at its centre`);
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await sleep(60);
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
  return p[3];
}
const type = (b, sel, v) => b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.focus();e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const val = (b, sel) => b.eval(`(document.querySelector(${JSON.stringify(sel)})||{}).value`);
const txt = (b, sel) => b.eval(`(document.querySelector(${JSON.stringify(sel)})||{}).textContent||''`);
const vis = (b, sel) => b.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return false;const r=e.getBoundingClientRect();return r.height>0&&r.width>0})()`);
async function file(b, sel, n) {
  const { root } = await b.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
  if (!nodeId) { ok(false, `file input ${sel} not found`); return; }
  await b.send('DOM.setFileInputFiles', { nodeId, files: [resolve(PHOTOS, `testph${n}.jpg`)] });
}
const waitFor = async (b, js, ms = 10000) => { for (let t = 0; t < ms; t += 200) { if (await b.eval(js)) return true; await sleep(200); } return false; };
const step = b => b.eval(`+document.querySelector('.fm-step:not([hidden])').dataset.step`);

/* ================= Part A ================= */
if (!process.env.ONLY_PAY) {
  console.log('\n== maker 390×844 (uploads and the Family Pack claim answered locally)');
  const { b, errors, uploads, claims } = await open();
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*cloudinary.com*' }, { urlPattern: 'http://localhost:8787/*' }] });
  // a Family Pack on this phone (left 9): the claim path; the real payment is Part B
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(location.protocol.startsWith('http')&&!sessionStorage.getItem('t-seeded')){sessionStorage.setItem('t-seeded',1);localStorage.setItem('vq-pay',JSON.stringify({cards:{},family:${JSON.stringify(fakeTok({ t: 'family', n: 10 }))},left:9,drafts:{}}))}}catch(e){}` });
  await b.goto(`${BASE}/xmas/family/`); await sleep(1800);
  await shot(b, 'maker-1-hero');
  const head = await b.eval(`({t:document.title,c:document.querySelector('link[rel=canonical]').href,r:(document.querySelector('meta[name=robots]')||{}).content||'',og:document.querySelector('meta[property="og:image"]').content,over:document.documentElement.scrollWidth>innerWidth+1,ads:[...document.scripts].filter(s=>/adsterra|profitable|effectivegate|highperformance/.test(s.src)).length})`);
  ok(head.t.startsWith('Family Express') && head.t.length < 60 && head.c === 'https://vibequiz.online/xmas/family/' && !/noindex/.test(head.r), `maker: title "${head.t}" (${head.t.length} chars), canonical, indexable`);
  ok(/\/xmas\/og\/family\.jpg$/.test(head.og) && !head.over && head.ads === 0, `maker: OG image family.jpg, no sideways scroll, no ad scripts`);
  ok(await b.eval(`document.querySelectorAll('.fm-chapters li').length`) === 7, 'maker: 7 chapters');
  ok(/₹199/.test(await txt(b, '#price-h + .fm-lead')), `maker: Family Pack price ${(await txt(b, '#price-h + .fm-lead')).match(/₹\d+/)}`);

  // step 1: family
  await tap(b, '#fNext');
  ok(await vis(b, '#fmErr') && /family name/i.test(await txt(b, '#fmErr')) && await step(b) === 0, 'step 1: empty family name is caught');
  await type(b, '#fFam', 'The Lees'); await tap(b, '#fNext');
  ok(/who it is from/i.test(await txt(b, '#fmErr')), 'step 1: empty "From" is caught');
  await type(b, '#fFrom', 'Dad'); await tap(b, '#fNext');
  ok(await step(b) === 1 && await b.eval(`document.querySelectorAll('#fPax .fm-card').length`) === 2, 'step 2: 2 passenger cards to start');
  // step 2: passengers
  await tap(b, '#fNext');
  ok(/Passenger 1 needs a name/.test(await txt(b, '#fmErr')), 'step 2: a passenger without a name is caught');
  const pax = i => `#fPax .fm-card:nth-child(${i})`;
  await type(b, `${pax(1)} input[type=text]`, 'Daniel'); await type(b, `${pax(2)} input[type=text]`, 'Grace');
  await tap(b, '#fAddPax');
  await type(b, `${pax(3)} input[type=text]`, 'Noah'); await type(b, `${pax(3)} input[type=text]:nth-of-type(1)`, 'Noah');
  await b.eval(`(()=>{const f=document.querySelectorAll('${pax(3)} .fm-field');const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};set(f[1].querySelector('input'),'Age 7');set(f[2].querySelector('textarea'),'Learnt to ride a bike. Fell off twice. Kept going.')})()`);
  await file(b, `${pax(1)} input[type=file]`, 1);
  ok(await waitFor(b, `!!document.querySelector('${pax(1)} .fm-pic.has')`), 'step 2: passenger photo read, brightened and shown');
  await file(b, `${pax(2)} input[type=file]`, 2); await waitFor(b, `!!document.querySelector('${pax(2)} .fm-pic.has')`);
  for (let i = 0; i < 3; i++) await tap(b, '#fAddPax');
  ok(await b.eval(`document.querySelectorAll('#fPax .fm-card').length`) === 6 && !(await vis(b, '#fAddPax')), 'step 2: up to 6 passengers, then "Add" hides');
  for (let i = 0; i < 3; i++) await tap(b, `${pax(4)} .fm-x`);
  ok(await b.eval(`document.querySelectorAll('#fPax .fm-card').length`) === 3 && await vis(b, '#fAddPax'), 'step 2: Remove takes them off again (3 left)');
  const small = await b.eval(`Math.min(...[...document.querySelectorAll('.fm-form button, .fm-form .fm-pic, .fm-steps button')].filter(e=>e.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect().height))`);
  console.log(`   smallest control height in the form: ${Math.round(small)} px`);
  await b.eval(`document.getElementById('make').scrollIntoView()`); await sleep(300);
  await shot(b, 'maker-2-passengers', true);
  await tap(b, '#fNext');
  // step 3: +1
  ok(await step(b) === 2 && !(await vis(b, '#fX')), 'step 3: the +1 seat is off by default');
  await tap(b, '#fXon');
  ok(await vis(b, '#fX'), 'step 3: ticking it opens the seat');
  await tap(b, '#fNext');
  ok(/extra seat/.test(await txt(b, '#fmErr')), 'step 3: +1 without a name is caught');
  await type(b, '#fX input[type=text]', 'Nana Ruth'); await file(b, '#fX input[type=file]', 3); await waitFor(b, `!!document.querySelector('#fX .fm-pic.has')`);
  await tap(b, '#fNext');
  // step 4: family photo
  await file(b, '#fFamPh input[type=file]', 2); ok(await waitFor(b, `!!document.querySelector('#fFamPh .fm-pic.has')`), 'step 4: family photo');
  await tap(b, '#fNext');
  // step 5: memories
  await file(b, '#fMem input[type=file]', 1); await waitFor(b, `document.querySelectorAll('#fMem .fm-card').length===1`);
  await file(b, '#fMem > .fm-pic input[type=file]', 3); await waitFor(b, `document.querySelectorAll('#fMem .fm-card').length===2`);
  await type(b, '#fMem .fm-card:nth-child(1) input[type=text]', 'Beach day'); await type(b, '#fMem .fm-card:nth-child(2) input[type=text]', 'First snow');
  ok(await b.eval(`document.querySelectorAll('#fMem .fm-card').length`) === 2, 'step 5: 2 memories with captions');
  await b.eval(`document.getElementById('make').scrollIntoView()`); await sleep(300);
  await shot(b, 'maker-3-memories', true);
  await tap(b, '#fNext');
  // step 6: letter
  ok(await step(b) === 5 && (await val(b, '#fLetter')) === LETTER_1 && /\/ 300/.test(await txt(b, '#fLetterN')), 'step 6: the letter starts with the sample letter, with a counter');
  await type(b, '#fLetter', 'What a year, Lees. Thank you for every laugh. Next stop: 2027.');
  // the draft survives a reload (photos too, in this tab)
  await b.eval('location.reload()'); await sleep(2200);
  const back = await b.eval(`({f:document.getElementById('fFam').value,n:[...document.querySelectorAll('#fPax .fm-card .fm-field:first-child input')].map(i=>i.value).filter(Boolean),ph:document.querySelectorAll('.fm-pic.has').length,l:document.getElementById('fLetter').value})`);
  ok(back.f === 'The Lees' && back.n.join() === 'Daniel,Grace,Noah' && back.ph === 6 && /^What a year/.test(back.l), `draft: survives a reload (${back.n.join(', ')}, ${back.ph} photos)`);
  await tap(b, '#fmSteps button[data-go="5"]');
  ok(await step(b) === 5, 'stepper: jumps to the letter when the steps before it are filled');
  // the Family Pack: "Use 1 of my 9 cards"
  await tap(b, '#fNext');
  ok(await vis(b, '#fPay') && /9 of 10 cards left/.test(await txt(b, '#fPay')), `pay: Family Pack on this phone → "${(await txt(b, '#fPay')).slice(0, 80)}…"`);
  await shot(b, 'maker-4-family-pack');
  await tap(b, '#fPay .lx-btn');
  ok(await waitFor(b, `/uploaded/.test(document.getElementById('fPay').textContent)`), 'pay: claimCard → the consent step');
  ok(claims.length === 1 && /^\d+$/.test(claims[0]), `pay: one card claimed for this ride (${claims[0]})`);
  ok(/6 photos will be uploaded/.test(await txt(b, '#fPay')) && /auto-delete after 60 days/.test(await txt(b, '#fPay')) && uploads() === 0, 'consent: "6 photos … auto-delete after 60 days", nothing uploaded yet');
  await shot(b, 'maker-5-consent');
  await tap(b, '#fPay .lx-btn');
  ok(await waitFor(b, `!document.getElementById('fDone').hidden`, 40000), 'upload: the tickets-ready screen' + (await vis(b, '#fDone') ? '' : ': ' + (await txt(b, '#fPay')).slice(0, 200) + ' uploads ' + uploads() + ' draft ids: ' + (await b.eval(`JSON.stringify((d=>[...d.m.map(p=>p.ph&&p.ph.id),d.x.ph&&d.x.ph.id,d.fp&&d.fp.id,...d.mem.map(m=>m.ph&&m.ph.id)])(JSON.parse(localStorage.getItem('vq-fam-draft'))))`)) + ' errors: ' + errors.join(' | ')));
  ok(uploads() === 6, `upload: 6 photos (2 passengers, +1, family, 2 memories) sent (${uploads()})`);
  const link = await val(b, '#fDone .fm-link'), u = new URL(link), c = await decodeFamily(u.hash);
  ok(u.origin === 'https://vibequiz.online' && u.pathname === '/xmas/family/ride/' && /^#fx1\./.test(u.hash), `link: https://vibequiz.online/xmas/family/ride/#fx1.… (${link.length} chars)`);
  ok(c && c.fam === 'The Lees' && c.from === 'Dad' && c.m.map(p => p.n).join() === 'Daniel,Grace,Noah' && c.m[2].role === 'Age 7' && c.x && c.x.n === 'Nana Ruth' && c.mem.length === 2 && c.mem[1].cap === 'First snow' && /^What a year/.test(c.letter) && String(c.s) === claims[0],
    'link: names, roles, lines, +1, memories, letter and the claimed ride id');
  ok(c && c.m[0].photo === 'testph1aaa' && !!c.famPhoto && !c.m[2].photo, 'link: photo ids where photos were added, none for Noah');
  const wa = decodeURIComponent((await b.eval(`document.querySelector('#fDone a[href^="https://wa.me"]').href`)).split('text=')[1]);
  ok(wa.startsWith('🎟️ The Lees: first-class tickets') && wa.endsWith(link), 'share: WhatsApp text with the link');
  const pv = await b.eval(`[...document.querySelectorAll('#fDone a')].find(a=>/Preview/.test(a.textContent)).href`);
  ok(new URL(pv).origin === new URL(BASE).origin && new URL(pv).hash === u.hash, 'share: "Preview the ride" stays on this server');
  await sleep(600); await shot(b, 'maker-6-ready');
  await tap(b, '#fDone .fm-row button');
  ok(/copied/i.test(await txt(b, '#toast')), 'share: Copy link');
  // a ride that is already unlocked goes straight on (no second claim)
  await tap(b, '#fDone .fm-x'); await tap(b, '#fmSteps button[data-go="5"]'); await tap(b, '#fNext');
  ok(await waitFor(b, `!document.getElementById('fDone').hidden`) && claims.length === 1, '"Change something" then again: the same ride, no second card used');
  // the preview ride
  await b.goto(pv); await sleep(2500);
  const ride = await b.eval(`({fam:window.__family&&window.__family.F&&window.__family.F.fam,n:window.__family&&window.__family.F.m.length,sample:!document.getElementById('sample').hidden,robots:document.querySelector('meta[name=robots]').content,ads:[...document.scripts].filter(s=>/adsterra|profitable|effectivegate|highperformance|house/.test(s.src)).length,kiosk:!!document.getElementById('kiosk')})`);
  ok(ride.fam === 'The Lees' && ride.n === 3 && !ride.sample, 'preview: the ride opens with this family, no SAMPLE label');
  ok(/noindex/.test(ride.robots) && ride.ads === 0 && !ride.kiosk, 'ride page: noindex, no ads, no Smartlink, no house ad');
  await shot(b, 'maker-7-preview-cover');
  await b.goto(`${BASE}/xmas/family/ride/`); await sleep(2000);
  ok(await b.eval(`!document.getElementById('sample').hidden && /sample/i.test(document.getElementById('sample').textContent)`), 'ride without a link: the sample family, labelled SAMPLE');
  await b.goto('about:blank'); await sleep(300); await b.goto(`${BASE}/xmas/family/ride/#fx1.broken`); await sleep(1500);
  ok(await vis(b, '#s0err'), 'ride with a broken link: a clear message');
  ok(!errors.length, `maker: no console errors${errors.length ? ': ' + [...new Set(errors)].join(' | ').slice(0, 600) : ''}`);
  b.close();
}

/* ================= no Family Pack: the buy panel (no payment) ================= */
if (!process.env.ONLY_PAY) {
  console.log('\n== maker 360×740, no Family Pack yet');
  const { b, errors } = await open([360, 740]);
  await b.send('Fetch.enable', { patterns: [{ urlPattern: 'http://localhost:8787/*' }] });
  await b.goto(`${BASE}/xmas/family/`); await sleep(1500);
  await type(b, '#fFam', 'Ng'); await type(b, '#fFrom', 'Wei'); await tap(b, '#fNext');
  await type(b, '#fPax .fm-card:nth-child(1) input[type=text]', 'Wei'); await type(b, '#fPax .fm-card:nth-child(2) input[type=text]', 'Mei');
  for (let i = 0; i < 5; i++) await tap(b, '#fNext');
  const p = await txt(b, '#fPay');
  ok(/Get the Family Pack/.test(p) && /₹199/.test(p) && /This ride uses 1/.test(p) && /Payment ID/.test(await b.eval(`document.querySelector('#fPay .fm-restore input').placeholder`)), `pay: "Get the Family Pack · ₹199", what it includes, and restore`);
  ok(await b.eval(`document.documentElement.scrollWidth <= innerWidth + 1`), '360: no sideways scroll');
  await shot(b, 'maker-8-buy-360');
  ok(!errors.length, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  b.close();
}

/* ================= outside India: the Worker's /price says USD → $9.99 everywhere on the page ================= */
if (!process.env.ONLY_PAY) {
  console.log('\n== maker 390×844, a visitor outside India (/price answers USD, as the Worker does for country ≠ IN)');
  PRICE_REPLY = { ok: true, currency: 'USD', symbol: '$', pro: 1.99, family: 9.99, familyCards: 10, approx: null };
  const { b, errors } = await open([390, 844]);
  await b.send('Fetch.enable', { patterns: [{ urlPattern: 'http://localhost:8787/*' }] });
  await b.goto(`${BASE}/xmas/family/`); await sleep(2000);
  const lead = await txt(b, '#price-h + .fm-lead');
  ok(/\$9\.99/.test(lead) && !/₹/.test(lead), `USD: "Part of the Family Pack" shows ${lead.match(/[$₹][\d.]+/)}`);
  await type(b, '#fFam', 'Ng'); await type(b, '#fFrom', 'Wei'); await tap(b, '#fNext');
  await type(b, '#fPax .fm-card:nth-child(1) input[type=text]', 'Wei'); await type(b, '#fPax .fm-card:nth-child(2) input[type=text]', 'Mei');
  for (let i = 0; i < 5; i++) await tap(b, '#fNext');
  await sleep(800);
  const pay = await txt(b, '#fPay');
  ok(/Get the Family Pack · \$9\.99/.test(pay) && /\$9\.99 one-time payment/.test(pay) && !/₹/.test(pay), `USD: the buy box says "Get the Family Pack · $9.99", no ₹ (${pay.slice(0, 90)}…)`);
  await shot(b, 'maker-9-buy-usd');
  ok(!errors.length, `USD: no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  b.close(); PRICE_REPLY = null;
}

/* ================= Part B: Razorpay TEST mode, local dev Worker ================= */
if (process.env.PAY) {
  console.log('\n== Razorpay TEST mode (local Worker on :8787)');
  const { browser, payToBank, bank, store, payload } = await import('./rzp.mjs');
  const b = await browser();
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 860, deviceScaleFactor: 1, mobile: true });
  const fill = async (fam, names) => {
    await b.goto(`${BASE}/xmas/family/`); await sleep(1500);
    await b.eval(`localStorage.removeItem('vq-fam-draft')`); await b.eval('location.reload()'); await sleep(1500);
    await type(b, '#fFam', fam); await type(b, '#fFrom', 'Test'); await b.eval(`document.getElementById('fNext').click()`); await sleep(200);
    for (let i = 0; i < names.length; i++) await type(b, `#fPax .fm-card:nth-child(${i + 1}) input[type=text]`, names[i]);
    for (let i = 0; i < 5; i++) { await b.eval(`document.getElementById('fNext').click()`); await sleep(200); }
  };
  await fill('The Testers', ['Ann', 'Bob']);
  const ride1 = await b.eval(`JSON.parse(localStorage.getItem('vq-fam-draft')).s`);
  const r = await payToBank(b, async bb => { await bb.eval(`document.querySelector('#fPay .lx-btn').click()`); });
  ok(r === true && await bank(b, 'Success'), `TEST pay: Family Pack checkout → test card → bank page → Success (${r})`);
  ok(await waitFor(b, `!document.getElementById('fDone').hidden`, 90000), 'TEST pay: verified → the tickets-ready screen (no photos)');
  const st = await store(b), fam = st && payload(st.family);
  ok(fam && fam.t === 'family' && st.left === 9 && st.cards[String(ride1)] && payload(st.cards[String(ride1)]).card === String(ride1), `TEST pay: Family Pack token, this ride claimed (${ride1}), ${st && st.left} cards left`);
  const l1 = await decodeFamily(new URL(await val(b, '#fDone .fm-link')).hash);
  ok(l1 && l1.s === ride1 && l1.m.length === 2, 'TEST pay: the link carries the paid ride id');
  await shot(b, 'pay-1-paid');
  await fill('The Testers II', ['Cat', 'Dan', 'Eve']);
  const ride2 = await b.eval(`JSON.parse(localStorage.getItem('vq-fam-draft')).s`);
  ok(ride2 !== ride1 && /9 of 10 cards left/.test(await txt(b, '#fPay')), `2nd ride (${ride2}): "Use 1 of my 9 cards"`);
  await b.eval(`document.querySelector('#fPay .lx-btn').click()`);
  ok(await waitFor(b, `!document.getElementById('fDone').hidden`, 30000), '2nd ride: claimed with the local Worker → link ready');
  const st2 = await store(b);
  ok(st2.left === 8 && !!st2.cards[String(ride2)], `2nd ride: ${st2.left} cards left`);
  await shot(b, 'pay-2-claimed');
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
