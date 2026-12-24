// test_family.mjs: Family Express rides, end to end with touch (cdp.mjs, no packages).
//   node xmas/tools/serve.mjs 8766 .      (repo root; or BASE=http://127.0.0.1:8765 with dist)
//   node xmas/tools/test_family.mjs <shots dir> [cases=sample,two,six,throttle] [port]
// A scripted reader taps every target, holds the hold targets (door, corridor, clock) and presses each next button,
// up to the sealed 2027 ticket. Checks: no console errors, no freeze (a page call > 10 s), long tasks > 50 ms (counted),
// doors / tickets / stars / avatars = the passengers, the ticket PNG (1080×1350). Screenshots of every scene.
import { launch, sleep } from './cdp.mjs';
import { startTrace, stopTrace } from './trace.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { encodeFamily } from '../public/js/family/codec.js';
import { SAMPLE } from '../public/js/family/config.js';

// headless Chrome on Windows: the out-of-process audio service can hang new AudioContext(); run audio in the browser process
process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const Q = process.env.NOAUDIO ? '?test=noaudio' : '';   // test-only: no AudioContext at all (audio.js, localhost only)
const BASE = process.env.BASE || 'http://localhost:8766/xmas/public';
const SHOTS = resolve(process.argv[2] || 'family-shots'); mkdirSync(SHOTS, { recursive: true });
const CASES = (process.argv[3] || 'sample,two,six,throttle').split(',');
let port = +(process.argv[4] || 9600), fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('FREEZE: ' + what)), ms))]);
const IDS = ['oc43mtjsegxc8u8ukrkm', 'cpaxd5vsf7f0dddfmvck'];   // the 2 test photos kept in Cloudinary

const six = { fam: 'The Okonkwo-Fernandes', from: 'Grandpa', s: 777,
  m: ['Christopher', 'Alexandra', 'Benedict', 'Gwendolyn', 'Maximilian', 'Annabelle'].map((n, i) => ({ n, role: ['DAD', 'MUM', 'AGE 12', 'AGE 9', 'AGE 6', 'AGE 2'][i], line: 'A whole year of laughs, late dinners and small wins that felt big. 🎄', photo: IDS[i % 2] })),
  x: { n: 'Grandma Rose', line: 'Always a seat for you, wherever you are.', photo: IDS[0] }, famPhoto: IDS[1],
  mem: [0, 1, 2, 3].map(i => ({ photo: IDS[i % 2], cap: ['Summer at the lake', 'The first snow', 'Diwali lights', 'Our road trip'][i] })), letter: 'We made it through 2026 together. Next stop: 2027. ❤️' };
const two = { fam: 'Ng', from: 'Wei', s: 42, m: [{ n: 'Wei', role: '', line: '', photo: '' }, { n: 'Mei', role: 'PARTNER', line: 'You make every trip an adventure.', photo: '' }], x: null, famPhoto: '', mem: [], letter: '' };

const PILL = `(() => {
  const p = document.getElementById('sample'); if (p.hidden) return [];
  const a = p.getBoundingClientRect(), sc = document.getElementById(window.__family.scene), hits = [];
  for (const e of sc.querySelectorAll('.top, .cap, .hint, .low, .save, .nextb, button, #note, #fan .tk')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity === 0) continue;
    const ink = e.textContent.trim() || e.tagName === 'BUTTON'; if (!ink) continue;
    if (r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) hits.push((e.id || e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 24) + '"');
  }
  return hits;
})()`;
const NEXT = `(() => {
  const $ = id => document.getElementById(id), cur = window.__family ? window.__family.scene : 's0';
  const box = el => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, hit: !!t && (t === el || el.contains(t)) }; };
  const vis = el => el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none';
  if ($('seal').classList.contains('on')) return { kind: 'done', cur };
  if ($('chap').classList.contains('on')) return { kind: 'wait', cur, chap: $('chT').textContent };
  if (cur === 's0' && !$('go').disabled) return { kind: 'tap', id: 'go', cur, ...box($('go')) };
  const sc = $(cur);
  const t = [...sc.querySelectorAll('.tgt.on, .orn.ring, .star.next, .nextb.on')].find(e => vis(e) && (e.onclick || e.classList.contains('tgt')));
  if (!t) return { kind: 'wait', cur };
  return { kind: t.querySelector('.hold') ? 'hold' : 'tap', id: t.id || t.className, cur, ...box(t) };
})()`;

async function ride(name, card, { throttle = false, view = [390, 844], stall = false, trace = throttle || !!process.env.TRACE } = {}) {
  const hash = card ? await encodeFamily(card) : '';
  console.log(`\n== ${name}: ${card ? card.m.length + ' passengers' + (card.x ? ' + 1' : '') : 'the sample family (4 + 1)'}${throttle ? ', CPU 4× slower' : ''} at ${view.join('×')}${hash ? `, link ${hash.length + 43} chars` : ''}`);
  const b = await launch(port++); const errors = [];
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
  });
  for (const d of ['Runtime', 'Log', 'Page']) await b.send(d + '.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: view[0], height: view[1], deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (throttle) await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const dl = join(SHOTS, name + '-downloads'); mkdirSync(dl, { recursive: true });
  await b.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lt={n:0,max:0,list:[]};try{new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__lt.n++;window.__lt.max=Math.max(window.__lt.max,e.duration);window.__lt.list.push([Math.round(e.startTime/100)/10,Math.round(e.duration),window.__family?window.__family.scene:'s0'])}}).observe({type:'longtask',buffered:true})}catch(e){};window.__blobs=[];const _c=URL.createObjectURL;window.__pngs=[];URL.createObjectURL=function(b){if(b&&b.type==='image/png'){window.__blobs.push(b);b.slice(0,24).arrayBuffer().then(a=>{const v=new DataView(a);window.__pngs.push({ok:v.getUint32(12)===0x49484452,w:v.getUint32(16),h:v.getUint32(20),kb:Math.round(b.size/1024)})})}return _c.apply(this,arguments)};` });
  const tr = trace ? await startTrace(b) : null;
  await b.goto(`${BASE}/family/ride/${Q}${hash ? '#' + hash : ''}`); await sleep(1500);
  const shot = async n => { if (process.env.NOSHOT) return; const r = await within(b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }), 20000, 'screenshot'); writeFileSync(join(SHOTS, `${name}-${n}.jpg`), Buffer.from(r.data, 'base64')); };
  await shot('00-cover');
  const pillHits = []; let toastNow = null;
  const seen = new Set(['s0']), order = []; let last = '', t0 = Date.now(), freeze = null, stuck = Date.now(), maxVids = 0, rideSecs = null, stalled = null;
  try {
    for (;;) {
      const a = await within(b.eval(NEXT), 10000, 'page call');
      if (a.cur !== last) { order.push(a.cur); last = a.cur; maxVids = Math.max(maxVids, await within(b.eval(`document.querySelectorAll('video.bg[src]').length`), 10000, 'videos')); }
      if (!card && a.cur !== 's0') {   // the SAMPLE pill never covers a title, caption, hint or button
        const o = await within(b.eval(PILL), 10000, 'pill'); if (o.length) pillHits.push(a.cur + ': ' + o.join(', '));
      }
      if (a.kind === 'done') { toastNow = await within(b.eval(`(()=>{const t=document.getElementById('toast'),q=t.getBoundingClientRect(),hit=id=>{const v=document.getElementById(id).getBoundingClientRect();return !(q.bottom<=v.top||q.top>=v.bottom||q.right<=v.left||q.left>=v.right)};return {txt:t.textContent,on:t.classList.contains('on'),top:Math.round(q.top),bottom:Math.round(q.bottom),saves:hit('saves'),fan:hit('fan')}})()`), 10000, 'toast'); await shot('s10-toast'); rideSecs = await within(b.eval(`(()=>{const s=window.__family.stats;return {t:(performance.now()-s.board)/1000,w:s.waited/1000,n:s.steps}})()`), 10000, 'stats'); break; }
      if (stall && a.cur === 's1' && a.kind !== 'wait' && !stalled) {   // the safety net: no input for 20 s → Continue
        const before = await within(b.eval(`!document.getElementById('cont').hidden`), 10000, 'cont'); await sleep(21000);
        const shown = await within(b.eval(`!document.getElementById('cont').hidden`), 10000, 'cont'); await shot('stall-continue');
        const p = await within(b.eval(`(()=>{const r=document.getElementById('cont').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.height]})()`), 10000, 'cont');
        await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await sleep(70); await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(800);
        const after = await within(b.eval(NEXT), 10000, 'page call');
        stalled = { before, shown, h: p[2], moved: after.id !== a.id || after.cur !== a.cur, hidden: await b.eval(`document.getElementById('cont').hidden`) };
        ok(!before && shown && p[2] >= 44 && stalled.moved && stalled.hidden, `${name}: no input for 21 s → "Continue" (${p[2]} px) appears; tapping it does the step (${a.id} → ${after.id || after.kind}) and hides it`);
        stuck = Date.now(); continue;
      }
      if (Date.now() - stuck > 60000) throw new Error('STUCK in ' + a.cur);
      if (!seen.has(a.cur) && a.cur !== 's0') { seen.add(a.cur); await sleep(a.kind === 'wait' ? 1800 : 500); await shot(a.cur); }
      if (a.kind === 'wait') { await sleep(200); continue; }
      stuck = Date.now();
      await sleep(a.id === 'go' ? 200 : 600);
      await within(b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] }), 8000, 'touch');
      if (a.kind === 'hold') { for (let i = 0; i < 80 && await within(b.eval(`document.getElementById(${JSON.stringify(a.id)}).classList.contains('on')`), 10000, 'hold'); i++) await sleep(150); }
      else await sleep(70);
      await within(b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }), 8000, 'touch');
      await sleep(250);
    }
  } catch (e) { freeze = e.message + ' in ' + last; }
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  ok(!freeze, `${name}: the ride reached the sealed 2027 ticket (${secs} s)${freeze ? ': ' + freeze : ''}`);
  if (!freeze) {
    await sleep(1200); await shot('s10-tickets');
    const r = await within(b.eval(`({ pax: document.querySelectorAll('#pax i').length, fan: document.querySelectorAll('#fan .tk').length, stars: document.querySelectorAll('#stars .star').length,
      saves: document.querySelectorAll('#saves .save').length, endFit: (()=>{const sl=document.getElementById('seal').getBoundingClientRect(),e=document.querySelector('#s10 .end').getBoundingClientRect(),rows=new Set([...document.querySelectorAll('#saves .save')].map(b=>Math.round(b.getBoundingClientRect().top))).size;return {seal:Math.round(sl.bottom),end:Math.round(e.top),rows,ok:sl.bottom<=e.top+1}})(), toast: (()=>{const t=document.getElementById('toast'),q=t.getBoundingClientRect(),v=document.getElementById('saves').getBoundingClientRect();return {txt:t.textContent,on:t.classList.contains('on'),top:t.classList.contains('top'),overlap:t.classList.contains('on')&&!(q.bottom<=v.top||q.top>=v.bottom)}})(), sample: !document.getElementById('sample').hidden, lt: window.__lt,
      videos: [...document.querySelectorAll('video.bg')].map(v => (v.dataset.src || '').split('/').pop() + (v.classList.contains('ready') ? ':played' : ':still')) })`), 10000, 'final');
    const want = card ? card.m.length + (card.x ? 1 : 0) : 5;
    ok(r.pax === want && r.fan === want && r.stars === want && r.saves === want, `${name}: ${want} passengers → avatars ${r.pax}, tickets ${r.fan}, stars ${r.stars}, save buttons ${r.saves}`);
    ok(order.filter(s => s === 's2').length === (card ? card.m.length : 4), `${name}: one door per passenger (${order.filter(s => s === 's2').length})`);
    ok(r.endFit.ok, `${name}: the end screen fits: sealed ticket ends at ${r.endFit.seal} px, "with love" starts at ${r.endFit.end} px, save buttons in ${r.endFit.rows} row(s)`);
    ok(r.sample === !card, `${name}: SAMPLE label ${r.sample ? 'shown' : 'hidden'}`);
    if (!card) ok(!pillHits.length, `${name}: the SAMPLE pill covers no title, caption, hint or button in any scene${pillHits.length ? ': ' + pillHits.join(' | ') : ''}`);
    ok(!!toastNow && toastNow.txt === 'One more ticket appeared…' && toastNow.on && !toastNow.saves, `${name}: "One more ticket appeared…" while on screen: ${toastNow && toastNow.top}–${toastNow && toastNow.bottom} px, over the save buttons: ${toastNow && toastNow.saves}, over the tickets: ${toastNow && toastNow.fan}; gone after 2 s: ${!r.toast.on}`);
    console.log(`   long tasks > 50 ms: ${r.lt.n} (longest ${Math.round(r.lt.max)} ms) · videos: ${r.videos.join(', ') || 'none'}`);
    if (process.env.LT) console.log('   ' + r.lt.list.map(([t, d, s]) => `${t}s:${d}ms@${s}`).join(' '));
    const au = await within(b.eval(`({ at: window.__family.audioStats.at / 1000, ms: window.__family.audioStats.ms })`), 10000, 'audio');
    const isAudio = ([t, d]) => au.at > 0 && t <= au.at + 0.05 && au.at <= t + d / 1000;   // the task that ran new AudioContext()
    const rest = r.lt.list.filter(x => !isAudio(x)), aTask = r.lt.list.find(isAudio), restMax = Math.max(0, ...rest.map(x => x[1]));
    console.log(`   audio start-up: new AudioContext() ${Math.round(au.ms)} ms${aTask ? `, inside the Board task of ${aTask[1]} ms` : ''}${Q ? ' (no audio: ?test=noaudio)' : ''}`);
    ok(restMax < 1000, `${name}: no task over 1 s apart from the audio start-up (longest ${restMax} ms; over 500 ms: ${rest.filter(x => x[1] > 500).map(([t, d, s]) => d + ' ms in ' + s).join(', ') || 'none'})`);
    ok(maxVids <= 2, `${name}: at most 2 videos hold a src at any scene (max ${maxVids})`);
    if (rideSecs) console.log(`   ride time without the reader's reactions: ${(rideSecs.t - rideSecs.w).toFixed(0)} s (Board → sealed ticket ${rideSecs.t.toFixed(0)} s, reactions ${rideSecs.w.toFixed(0)} s over ${rideSecs.n} steps)`);
    await within(b.eval(`document.querySelector('#saves .save').click()`), 10000, 'save');
    for (let i = 0; i < 60 && !(await within(b.eval(`window.__blobs.length`), 10000, 'png wait')); i++) await sleep(200);   // Cloudinary photos can take a while
    for (let k = 0; k < 75 && !(await within(b.eval(`window.__pngs.length`), 10000, 'png wait')); k++) await sleep(200);
    const png = await within(b.eval(`window.__pngs[0] || null`), 10000, 'png');
    ok(!!png && png.w === 1080 && png.h === 1350, `${name}: ticket PNG made, ${png ? png.w + '×' + png.h + ', ' + png.kb + ' KB' : 'missing (toast: "' + (await b.eval(`document.getElementById('toast').textContent`)) + '", mono: ' + (await b.eval(`String(window.__family.F.m[0].photo || '').slice(0, 30)`)) + ')'}`);
  }
  if (tr && !freeze) {
    const tasks = await stopTrace(b, tr, { min: 250 });
    console.log(`   trace: ${tasks.length} task(s) ≥ 250 ms` + tasks.map(t => `
   • ${t.ms} ms at ${t.at} s
       inside: ${t.kids.join(' · ') || '-'}${t.many.length ? '\n       repeated: ' + t.many.join(' · ') : ''}
       JS self: ${t.js.join(' · ') || '-'} (${t.samples} samples)${t.stack.length ? '\n       stack: ' + t.stack.join(' ← ') : ''}`).join(''));
    writeFileSync(join(SHOTS, name + '-trace.json'), JSON.stringify(tasks, null, 1));
  }
  ok(!errors.length, `${name}: no console errors${errors.length ? ': ' + [...new Set(errors)].join(' | ').slice(0, 600) : ''}`);
  b.close();
}

for (const c of CASES) {
  if (c === 'sample') await ride('sample', null);
  if (c === 'two') await ride('two', two);
  if (c === 'six') await ride('six', six);
  if (c === 'throttle') await ride('throttle', { ...six, m: six.m.slice(0, 4), fam: 'The Carters' }, { throttle: true });
  if (c === 'six360') await ride('six360', six, { view: [360, 640] });
  if (c === 'six740') await ride('six740', six, { view: [360, 740] });
  if (c === 'stall') await ride('stall', two, { stall: true });
  if (c === 'sampletrace') await ride('sampletrace', null, { trace: true });
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
