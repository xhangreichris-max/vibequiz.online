// test_film_export.mjs: Phase D, the film as an MP4, through the real maker, on this machine's real GPU.
//   python build.py && node xmas/tools/serve.mjs 8765 dist      (repo root, another terminal)
//   node xmas/tools/test_film_export.mjs <photos dir: p1..p6.jpg> <out dir> [only=hd,fhd,cancel,lost,free]
// A Pro card (a paid-card token as /verify leaves it) with 6 photos + captions: HD 720p and Full HD 1080p exports timed;
// each MP4 checked (H.264 + AAC, size, fps, duration); the time-left readout; Cancel mid-way; a lost WebGL context
// mid-way → the clear message; a free card → 480p with the watermark. Low-memory mode follows navigator.deviceMemory.

import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8765';
const PH = resolve(process.argv[2] || '.'), OUT = resolve(process.argv[3] || '.'); mkdirSync(OUT, { recursive: true });
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const ONLY = (arg('only') || 'hd,fhd,cancel,lost,free').split(',');
process.env.CHROME_ARGS = process.env.SOFTGL ? '--use-angle=swiftshader --enable-unsafe-swiftshader' : '--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization';
let fail = 0, port = 9650 + (process.pid % 100);
const check = (ok, m) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${m}`); };
const CAPS = ['Our first snowy evening together ❄️', 'हमारी पहली बर्फ़ीली शाम', 'Ringkapha Christmaas ngasarano', 'أمسيتنا الثلجية الأولى', 'That cosy night by the fire', 'More memories to make in 2027 ✨'];

function mp4Info(buf) {   // stdlib MP4 box walk (no ffprobe)
  const u32 = o => buf.readUInt32BE(o), str = o => buf.toString('latin1', o, o + 4), tracks = [];
  const walk = (s, e) => {
    for (let o = s; o + 8 <= e;) {
      let size = u32(o); const type = str(o + 4); let h = 8;
      if (size === 1) { size = Number(buf.readBigUInt64BE(o + 8)); h = 16; } if (size === 0) size = e - o;
      if (type === 'trak') tracks.push({});
      const tr = tracks[tracks.length - 1];
      if (type === 'mdhd') { const v = buf[o + h]; const ts = v ? u32(o + h + 20) : u32(o + h + 12), du = v ? Number(buf.readBigUInt64BE(o + h + 24)) : u32(o + h + 16); tr.timescale = ts; tr.seconds = du / ts; }
      if (type === 'hdlr') tr.handler = str(o + h + 8);
      if (type === 'stsz') tr.samples = u32(o + h + 8);
      if (type === 'stsd') { const ent = o + h + 8; tr.codec = str(ent + 4); if (tr.handler === 'soun') { tr.channels = buf.readUInt16BE(ent + 8 + 16); tr.sampleRate = u32(ent + 8 + 24) >>> 16; } else { tr.width = buf.readUInt16BE(ent + 8 + 24); tr.height = buf.readUInt16BE(ent + 8 + 26); } }
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) walk(o + h, o + size);
      o += size;
    }
  };
  walk(0, buf.length); return tracks;
}

async function maker({ pro }) {
  const b = await launch(port++); b.errs = [];
  b.on(m => { if (m.method === 'Runtime.exceptionThrown') b.errs.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text); });
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('DOM.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`);
  for (let i = 0; i < 120 && !(await b.eval('!!window.__maker && !!document.querySelector("#themes .th")')); i++) await sleep(250);
  if (pro) {   // a paid Pro card, as /verify leaves it on the phone, then "Continue"
    await b.eval(`(() => { const p = { v: 1, t: 'card', card: '777001', oid: 'order_TEST', pid: 'pay_TEST', exp: Math.floor(Date.now() / 1000) + 86400 };
      const tok = btoa(JSON.stringify(p)).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '') + '.test';
      localStorage.setItem('vq-pay', JSON.stringify({ cards: { '777001': tok }, family: null, left: null, drafts: { '777001': { to: 'Anna', from: 'Chris', msgPick: 0, msg: '', theme: 'velvet', style: 'tree', at: Date.now() } } })); })()`);
    await b.goto(`${BASE}/xmas/pro/make.html`);
    for (let i = 0; i < 120 && !(await b.eval(`!!window.__maker && !!document.querySelector('#themes .th') && !document.getElementById('contB').hidden`)); i++) await sleep(250);
    await b.eval(`document.getElementById('contB').click()`); await sleep(500);
  }
  const r = await b.send('Runtime.evaluate', { expression: "document.getElementById('file')" });
  const n = pro ? 6 : 3;
  await b.send('DOM.setFileInputFiles', { objectId: r.result.objectId, files: Array.from({ length: n }, (_, i) => join(PH, `p${i + 1}.jpg`)) });
  for (let i = 0; i < 120 && (await b.eval('__maker.st.photos.length')) < n; i++) await sleep(250);
  await b.eval(`(() => { const caps = ${JSON.stringify(CAPS)}; document.querySelectorAll('#phs .fm-ph input').forEach((x, i) => { x.value = caps[i]; x.dispatchEvent(new Event('input', { bubbles: true })); }); })()`);
  return b;
}
const sheetText = b => b.eval(`(document.querySelector('.vs-sheet') || {}).textContent || ''`);
async function startExport(b, re) {
  await b.eval(`document.getElementById('videoB').click()`);
  for (let i = 0; i < 40 && !(await b.eval(`!!document.querySelector('.vs-sheet .vs-tier')`)); i++) await sleep(250);
  await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-tier')].find(x => ${re}.test(x.textContent)).click()`);
}
async function fullExport(b, name, re, file) {
  const heap0 = await b.eval('performance.memory ? performance.memory.usedJSHeapSize : 0');
  const t0 = Date.now(); await startExport(b, re);
  const etas = []; let txt = '';
  for (let i = 0; i < 1200; i++) {
    txt = await sheetText(b); if (/Your video is ready|Could not|ran out|Use Chrome/.test(txt)) break;
    const e = await b.eval(`JSON.stringify({ pct: (document.querySelector('.vs-pct') || {}).textContent, eta: (document.querySelector('.vs-eta') || {}).textContent, t: performance.now() })`);
    if (i % 10 === 0) etas.push(JSON.parse(e)); await sleep(500);
  }
  const wall = (Date.now() - t0) / 1000, note = await b.eval(`[...document.querySelectorAll('.vs-note')].map(x => x.textContent).join(' | ')`);
  const b64 = await b.eval(`(async () => { const v = document.querySelector('.vs-video'); if (!v) return ''; const a = new Uint8Array(await (await fetch(v.src)).arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); })()`);
  const heap1 = await b.eval('performance.memory ? performance.memory.usedJSHeapSize : 0');
  const mp4 = Buffer.from(b64 || '', 'base64'); if (mp4.length) writeFileSync(join(OUT, file), mp4);
  const tr = mp4.length ? mp4Info(mp4) : [], V = tr.find(t => t.handler === 'vide'), A = tr.find(t => t.handler === 'soun');
  const fps = V && V.samples && V.seconds ? Math.round(V.samples / V.seconds) : 0;
  console.log(`      ${name}: ${note}`);
  console.log(`      time left readout: ${etas.filter(e => e.eta).slice(0, 6).map(e => `${e.pct} ${e.eta}`).join(' · ')}`);
  console.log(`      JS heap ${Math.round(heap0 / 1048576)} → ${Math.round(heap1 / 1048576)} MB`);
  return { ok: /Your video is ready/.test(txt), wall, V, A, fps, size: mp4.length, etas, note };
}

const dm = { v: null };
/* ---------- Pro: HD 720p, Full HD 1080p, Cancel, lost context ---------- */
if (ONLY.some(x => x !== 'free')) {
  const b = await maker({ pro: true });
  dm.v = await b.eval('navigator.deviceMemory || 0');
  const lite = await b.eval(`import('/xmas/js/film/export.js').then(m => m.lowMemory())`);
  const gpu = await b.eval(`(() => { const g = document.createElement('canvas').getContext('webgl'), d = g && g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?'; })()`);
  console.log(`      this laptop: navigator.deviceMemory = ${dm.v} GB → low-memory mode ${lite ? 'ON (24 fps, fewer particles)' : 'off (30 fps)'} · GPU ${gpu}`);
  for (const [k, name, re, file, w, h] of [['hd', 'HD 720p', '/HD 720p/', 'film-720p.mp4', 720, 1280], ['fhd', 'Full HD 1080p', '/Full HD 1080p/', 'film-1080p.mp4', 1080, 1920]]) {
    if (!ONLY.includes(k)) continue;
    const r = await fullExport(b, name, re, file), want = lite ? 24 : 30;
    check(r.ok && r.V && r.V.codec === 'avc1' && r.V.width === w && r.V.height === h && r.A && r.A.codec === 'mp4a' && Math.abs(r.V.seconds - 30) < 1 && Math.abs(r.fps - want) <= 1,
      `${name}: ${r.ok ? 'made' : 'FAILED'} in ${r.wall.toFixed(0)} s · ${r.V ? `${r.V.codec} ${r.V.width}×${r.V.height} ${r.fps} fps ${r.V.seconds.toFixed(1)} s` : 'no video'} + ${r.A ? `${r.A.codec} ${r.A.channels} ch ${r.A.seconds.toFixed(1)} s` : 'no audio'} · ${(r.size / 1048576).toFixed(1)} MB`);
    check(r.etas.some(e => /left/.test(e.eta || '')), `${name}: progress % and "time left" shown while it works`);
    await b.eval(`document.querySelector('.vs-x').click()`); await sleep(800);
  }
  if (ONLY.includes('cancel')) {
    await startExport(b, '/HD 720p/');
    for (let i = 0; i < 240 && parseInt(await b.eval(`(document.querySelector('.vs-pct') || {}).textContent || '0'`)) < 15; i++) await sleep(250);
    await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x => x.textContent === 'Cancel').click()`);
    let back = false; for (let i = 0; i < 40 && !back; i++) { back = await b.eval(`!!document.querySelector('.vs-sheet .vs-tier')`); if (!back) await sleep(250); }
    const cur = await b.eval(`import('/xmas/js/film/export.js').then(m => m.current === null)`), toast = await b.eval(`document.getElementById('toast').textContent`);
    check(back && cur && /cancelled/.test(toast), `Cancel at 15 %: back to the choices, "${toast}", the export's film freed (${cur})`);
    await b.eval(`document.querySelector('.vs-x').click()`); await sleep(500);
  }
  if (ONLY.includes('lost')) {
    await startExport(b, '/HD 720p/');
    for (let i = 0; i < 240 && parseInt(await b.eval(`(document.querySelector('.vs-pct') || {}).textContent || '0'`)) < 10; i++) await sleep(250);
    await b.eval(`import('/xmas/js/film/export.js').then(m => { const g = m.current.F.glc.getContext('webgl2') || m.current.F.glc.getContext('webgl'); g.getExtension('WEBGL_lose_context').loseContext(); return 1; })`);
    let t = ''; for (let i = 0; i < 80; i++) { t = await b.eval(`(document.querySelector('.vs-head h2') || {}).textContent || ''`); if (/ran out|Could not/.test(t)) break; await sleep(250); }
    const msg = await b.eval(`(document.querySelector('.vs-body .vs-note') || {}).textContent || ''`);
    check(/ran out of graphics memory/.test(t) && /Close other apps/.test(msg), `lost WebGL context mid-export → "${t}" + "${msg.slice(0, 60)}…"`);
  }
  check(!b.errs.length, `Pro maker: no uncaught errors (${b.errs.slice(0, 2).join(' | ') || 'none'})`);
  b.close();
}
/* ---------- free card: 480p + watermark ---------- */
if (ONLY.includes('free')) {
  const b = await maker({ pro: false });
  const r = await fullExport(b, 'Free 480p', '/Free video/', 'film-480p.mp4');
  check(r.ok && r.V && r.V.width === 480 && r.V.height === 854 && r.A, `Free 480p: made in ${r.wall.toFixed(0)} s · ${r.V ? `${r.V.width}×${r.V.height} ${r.fps} fps` : 'no video'} · ${(r.size / 1048576).toFixed(1)} MB`);
  const wm = await b.eval(`(async () => { const v = document.querySelector('.vs-video'); v.currentTime = 10; await new Promise(r => v.addEventListener('seeked', r, { once: true })); const k = document.createElement('canvas'); k.width = 480; k.height = 854; const x = k.getContext('2d'); x.drawImage(v, 0, 0); const d = x.getImageData(330, 818, 140, 20).data; let br = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 190) br++; return br; })()`);
  check(wm > 20, `Free 480p: the vibequiz.online/xmas watermark is in the frame (${wm} light text pixels bottom-right)`);
  b.close();
}
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
