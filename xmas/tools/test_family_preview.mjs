// test_family_preview.mjs: the maker's "Preview with my photos" (/xmas/family/ → ride/?preview=1), end to end (cdp.mjs).
//   python build.py && node xmas/tools/serve.mjs 8770 dist      (other shell)
//   node xmas/tools/test_family_preview.mjs <shots dir> <test photo dir: testph1..3.jpg> [cases=two,four,six]
// Per case (390×844, photos for every passenger, the +1, the family photo and memories): fill the maker, open the
// preview from the Family Pack box, ride it to the sealed ticket, tap a ticket save, then "Get the Family Pack" back to
// the maker's buy box. Checks: every network request (no Cloudinary upload or fetch, upload.js never loaded), every URL
// the tab visits (never a #fx link), the PREVIEW pill, no ticket PNG, the price on the button, the maker data kept.
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.env.BASE || 'http://localhost:8770';
const [SHOTS = 'family-preview', PHOTOS = '.', CASES = 'two,four,six'] = process.argv.slice(2);
mkdirSync(SHOTS, { recursive: true });
let fails = 0, port = 10400;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('FREEZE: ' + what)), ms))]);

const FAMS = {
  two: { fam: 'The Ngs', from: 'Wei', pax: [['Wei', 'Dad', ''], ['Mei', 'Mum', 'You make every trip an adventure.']], x: null, famPhoto: true, mem: 0 },
  four: { fam: 'The Lees', from: 'Dad', pax: [['Daniel', 'Dad', 'Built the treehouse.'], ['Grace', 'Mum', ''], ['Noah', 'Age 7', 'Learnt to ride a bike.'], ['Ivy', 'Age 4', '']], x: null, famPhoto: true, mem: 2 },
  six: { fam: 'The Okonkwos', from: 'Grandpa', pax: ['Chris', 'Alex', 'Ben', 'Gwen', 'Max', 'Anna'].map((n, i) => [n, ['Dad', 'Mum', 'Age 12', 'Age 9', 'Age 6', 'Age 2'][i], 'A whole year of laughs and small wins.']), x: ['Grandma Rose', 'Always a seat for you.'], famPhoto: true, mem: 4 },
};

const NEXT = `(() => {
  const $ = id => document.getElementById(id), cur = window.__family ? window.__family.scene : 's0';
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const vis = el => el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none';
  if ($('seal').classList.contains('on')) return { kind: 'done', cur };
  if ($('chap').classList.contains('on')) return { kind: 'wait', cur };
  if (cur === 's0' && !$('go').disabled) return { kind: 'tap', id: 'go', cur, ...box($('go')) };
  const t = [...$(cur).querySelectorAll('.tgt.on, .orn.ring, .star.next, .nextb.on')].find(e => vis(e) && (e.onclick || e.classList.contains('tgt')));
  if (!t) return { kind: 'wait', cur };
  return { kind: t.querySelector('.hold') ? 'hold' : 'tap', id: t.id || t.className, cur, ...box(t) };
})()`;

for (const name of CASES.split(',')) {
  const F = FAMS[name]; const nPax = F.pax.length + (F.x ? 1 : 0);
  console.log(`\n== ${name}: ${F.pax.length} passengers${F.x ? ' + 1' : ''}, photos for everyone, ${F.mem} memories, 390×844`);
  const b = await launch(port++); const errors = [], reqs = [], urls = [];
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/localhost:8787\/price/.test(m.params.entry.url || '')) errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Network.requestWillBeSent') reqs.push(m.params.request.method + ' ' + m.params.request.url.slice(0, 160));
    if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) urls.push(m.params.frame.url);
    if (m.method === 'Page.navigatedWithinDocument') urls.push(m.params.url);
    if (m.method === 'Fetch.requestPaused') {   // USD=1: the Worker's /price answers as for a visitor outside India
      const cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'application/json' }];
      b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: cors, body: Buffer.from(JSON.stringify({ ok: true, currency: 'USD', symbol: '$', pro: 2.99, family: 9.99, familyCards: 10, approx: null })).toString('base64') });
    }
  });
  if (process.env.USD) await b.send('Fetch.enable', { patterns: [{ urlPattern: 'http://localhost:8787/price*' }] });
  for (const d of ['Runtime', 'Log', 'Page', 'DOM', 'Network']) await b.send(d + '.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__pngs=0;const _c=URL.createObjectURL;URL.createObjectURL=function(x){if(x&&x.type==='image/png')window.__pngs++;return _c.apply(this,arguments)};` });
  const shot = async n => { const r = await within(b.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 }), 20000, 'shot'); writeFileSync(join(SHOTS, `${name}-${n}.jpg`), Buffer.from(r.data, 'base64')); };
  const ev = js => within(b.eval(js), 15000, 'page call');
  const type = (sel, v) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  const click = sel => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);
  const file = async (sel, n) => { const { root } = await b.send('DOM.getDocument', { depth: -1 }); const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel }); await b.send('DOM.setFileInputFiles', { nodeId, files: [resolve(PHOTOS, `testph${n}.jpg`)] }); };
  const until = async (js, ms = 15000) => { for (let t = 0; t < ms; t += 200) { if (await ev(js)) return true; await sleep(200); } return false; };

  await b.goto(`${BASE}/xmas/family/`); await sleep(1200);
  await ev(`localStorage.removeItem('vq-fam-draft'); localStorage.removeItem('vq-pay')`); await b.eval('location.reload()'); await sleep(1500);
  // 1 family · 2 passengers with photos · 3 +1 · 4 family photo · 5 memories · 6 letter
  await type('#fFam', F.fam); await type('#fFrom', F.from); await click('#fNext'); await sleep(200);
  for (let i = 2; i < F.pax.length; i++) { await click('#fAddPax'); await sleep(80); }
  for (let i = 0; i < F.pax.length; i++) {
    const c = `#fPax .fm-card:nth-child(${i + 1})`;
    await ev(`(()=>{const f=document.querySelectorAll('${c} .fm-field');const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};set(f[0].querySelector('input'),${JSON.stringify(F.pax[i][0])});set(f[1].querySelector('input'),${JSON.stringify(F.pax[i][1])});set(f[2].querySelector('textarea'),${JSON.stringify(F.pax[i][2])})})()`);
    await file(`${c} input[type=file]`, (i % 3) + 1); await until(`!!document.querySelector('${c} .fm-pic.has')`);
  }
  await click('#fNext'); await sleep(200);
  if (F.x) { await click('#fXon'); await sleep(150); await type('#fX input[type=text]', F.x[0]); await ev(`(()=>{const t=document.querySelector('#fX textarea');t.value=${JSON.stringify(F.x[1])};t.dispatchEvent(new Event('input',{bubbles:true}))})()`); await file('#fX input[type=file]', 3); await until(`!!document.querySelector('#fX .fm-pic.has')`); }
  await click('#fNext'); await sleep(200);
  if (F.famPhoto) { await file('#fFamPh input[type=file]', 2); await until(`!!document.querySelector('#fFamPh .fm-pic.has')`); }
  await click('#fNext'); await sleep(200);
  for (let k = 0; k < F.mem; k++) { await file('#fMem > .fm-pic input[type=file]', (k % 3) + 1); await until(`document.querySelectorAll('#fMem .fm-card').length===${k + 1}`); await type(`#fMem .fm-card:nth-child(${k + 1}) input[type=text]`, ['Summer at the lake', 'The first snow', 'Diwali lights', 'Our road trip'][k]); }
  await click('#fNext'); await sleep(200); await click('#fNext'); await sleep(800);   // letter step → the Family Pack box
  const box = await ev(`({pay:!document.getElementById('fPay').hidden,txt:document.getElementById('fPay').textContent,pv:!!document.getElementById('fPreview'),h:Math.round(document.getElementById('fPreview').getBoundingClientRect().height)})`);
  ok(box.pay && box.pv && /Get the Family Pack/.test(box.txt) && box.h >= 44, `maker: "Preview with my photos" (${box.h} px) next to the Family Pack buy box`);
  await ev(`document.getElementById('fPay').scrollIntoView({block:'center'})`); await sleep(300); await shot('1-buy-box');
  const before = reqs.length;
  await click('#fPreview');
  ok(await until(`/\\/xmas\\/family\\/ride\\/\\?preview=1/.test(location.href)`, 20000), 'preview: opens ride/?preview=1 in the same tab');
  await sleep(2000);
  const cov = await ev(`({pill:!document.getElementById('pv').hidden&&document.getElementById('pv').textContent,sample:!document.getElementById('sample').hidden,note:document.getElementById('note').textContent,err:!document.getElementById('s0err').hidden,fam:window.__family&&window.__family.F.fam,n:window.__family&&window.__family.F.m.length+(window.__family.F.x?1:0),local:window.__family&&[...window.__family.F.m.map(m=>m.photo),window.__family.F.famPhoto].every(p=>String(p).startsWith('data:image/jpeg'))})`);
  ok(cov.pill === 'PREVIEW · only on this phone' && !cov.sample && !cov.err && cov.fam === F.fam && cov.n === nPax, `preview cover: "${cov.pill}" pill, ${cov.n} passengers of ${cov.fam}, no SAMPLE`);
  ok(cov.local, 'preview: every photo is the local copy (data:image/jpeg), none from Cloudinary');
  await shot('2-cover');
  // the ride, to the sealed ticket
  const seen = new Set(['s0']); let last = '', t0 = Date.now(), freeze = null, stuck = Date.now();
  try {
    for (;;) {
      const a = await ev(NEXT); if (a.cur !== last) last = a.cur;
      if (a.kind === 'done') break;
      if (Date.now() - stuck > 60000) throw new Error('STUCK in ' + a.cur);
      if (!seen.has(a.cur) && a.cur !== 's0' && ['s3', 's8'].includes(a.cur)) { seen.add(a.cur); await sleep(a.cur === 's3' ? 2600 : 600); if (a.cur === 's8') { /* after the tap below */ } else await shot('3-compartment'); }
      if (a.kind === 'wait') { await sleep(200); continue; }
      stuck = Date.now(); await sleep(a.id === 'go' ? 200 : 500);
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
      if (a.kind === 'hold') { for (let i = 0; i < 80 && await ev(`document.getElementById(${JSON.stringify(a.id)}).classList.contains('on')`); i++) await sleep(150); } else await sleep(70);
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(250);
      if (a.cur === 's8' && !seen.has('s8+')) { seen.add('s8+'); await sleep(3200); await shot('4-portrait'); }
    }
  } catch (e) { freeze = e.message + ' in ' + last; }
  ok(!freeze, `preview ride: reached the sealed 2027 ticket (${((Date.now() - t0) / 1000).toFixed(0)} s)${freeze ? ': ' + freeze : ''}`);
  if (!freeze) {
    await sleep(2400);
    const end = await ev(`({fan:document.querySelectorAll('#fan .tk').length,saves:document.querySelectorAll('#saves .save').length,get:!document.getElementById('getpack').hidden&&document.getElementById('getpack').textContent,pill:!document.getElementById('pv').hidden})`);
    ok(end.fan === nPax && end.saves === nPax && end.pill, `preview end: ${end.fan} tickets, ${end.saves} ticket buttons, the pill still on`);
    ok((process.env.USD ? /^Get the Family Pack · \$9\.99$/ : /^Get the Family Pack · ₹199$/).test(end.get), `preview end: "${end.get}" button`);
    await click('#saves .save'); await sleep(500);
    const sv = await ev(`({toast:document.getElementById('toast').textContent,pngs:window.__pngs,dl:document.querySelectorAll('a[download]').length})`);
    ok(sv.toast === 'Available after you get the pack' && sv.pngs === 0 && sv.dl === 0, `preview: a ticket save says "${sv.toast}", no PNG made (${sv.pngs}), nothing downloaded`);
    await shot('5-end');
    await click('#getpack');
    ok(await until(`/\\/xmas\\/family\\/(#make)?$/.test(location.pathname+location.hash)&&!document.getElementById('fPay').hidden`, 20000), '"Get the Family Pack": back to the maker, the buy box open');
    await sleep(1200);
    const back = await ev(`({fam:document.getElementById('fFam').value,names:[...document.querySelectorAll('#fPax .fm-card .fm-field:first-child input')].map(i=>i.value),photos:document.querySelectorAll('.fm-pic.has').length,buy:/Get the Family Pack/.test(document.getElementById('fPay').textContent),done:!document.getElementById('fDone').hidden})`);
    const wantPhotos = nPax + (F.famPhoto ? 1 : 0) + F.mem;
    ok(back.fam === F.fam && back.names.join() === F.pax.map(p => p[0]).join() && back.photos === wantPhotos && back.buy && !back.done, `maker after the preview: ${back.fam}, ${back.names.length} passengers, ${back.photos}/${wantPhotos} photos kept, the buy box ready`);
    await shot('6-back-to-buy');
  }
  // the network and the URLs, for the whole session
  const after = reqs.slice(before), cloud = reqs.filter(r => /cloudinary\.com/.test(r)), up = reqs.filter(r => /upload\.js|api\.cloudinary/.test(r));
  ok(!cloud.length && !up.length, `network: no Cloudinary request and upload.js never loaded (${after.length} requests after "Preview"${cloud.length ? ': ' + cloud.slice(0, 3).join(' | ') : ''})`);
  ok(!urls.some(u => /#fx\d\./.test(u)) && !reqs.some(r => /#fx\d\./.test(r)), `no #fx link anywhere (${urls.length} URLs visited)`);
  ok(!errors.length, `no console errors${errors.length ? ': ' + [...new Set(errors)].join(' | ').slice(0, 500) : ''}`);
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
