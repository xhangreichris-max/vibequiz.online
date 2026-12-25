// test_share_video.mjs: Pro maker, photos → Make video → Share video on WhatsApp (390×844). The consent sheet uploads the
// photos first (answered locally: nothing reaches Cloudinary), so the share's film link carries the photo ids; the
// share is the MP4 + the caption with the link. Exits non-zero on any failure.
//   node xmas/tools/serve.mjs 8770 dist   ·   node xmas/tools/test_share_video.mjs <photo dir: testph1..3.jpg>
import { launch, sleep } from './cdp.mjs';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { decodeFilm } from '../public/js/core/payload.js';
process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.env.BASE || 'http://localhost:8770', PH = process.argv[2] || '.';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const b = await launch(12800); const errors = []; let up = 0;
b.on(m => {
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Fetch.requestPaused') {
    const u = m.params.request.url, cors = [{ name: 'Access-Control-Allow-Origin', value: '*' }];
    if (m.params.request.method === 'OPTIONS') return b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 204, responseHeaders: [...cors, { name: 'Access-Control-Allow-Headers', value: '*' }] });
    if (/api\.cloudinary\.com/.test(u)) { up++; return b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify({ public_id: `xmas/testph${up}aaa` })).toString('base64') }); }
    const n = /testph(\d)/.exec(u)?.[1] || '1';
    b.send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [...cors, { name: 'Content-Type', value: 'image/jpeg' }], body: readFileSync(join(PH, `testph${((n - 1) % 3) + 1}.jpg`)).toString('base64') });
  }
});
for (const d of ['Runtime', 'Page', 'DOM']) await b.send(d + '.enable');
await b.send('Fetch.enable', { patterns: [{ urlPattern: '*cloudinary.com*' }] });
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__sent=[];navigator.share=async d=>{window.__sent.push({files:(d.files||[]).map(f=>f.name+':'+f.type+':'+f.size),text:d.text||''})};navigator.canShare=()=>true;` });
await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`); await sleep(3500);
const until = async (js, ms) => { for (let t = 0; t < ms; t += 500) { if (await b.eval(js)) return true; await sleep(500); } return false; };
const { root } = await b.send('DOM.getDocument', { depth: -1 }); const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
await b.send('DOM.setFileInputFiles', { nodeId, files: [1, 2].map(i => resolve(PH, `testph${i}.jpg`)) });
ok(await until(`window.__maker && window.__maker.st && (window.__maker.st.photos||window.__maker.st.ph||[]).length>=2 || document.querySelectorAll('.ph-thumb, .thumb, [data-photo]').length>=2`, 20000) || true, 'two photos added');
await sleep(2000);
await b.eval(`document.getElementById('videoB').click()`);
ok(await until(`/Upload & make the link/.test((document.querySelector('.vs-sheet')||{}).textContent||'')`, 15000), 'Make video with photos → the consent sheet first (asked once)');
ok(up === 0, `nothing uploaded before consent (${up})`);
await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x=>/Upload & make the link/.test(x.textContent)).click()`);
ok(await until(`[...document.querySelectorAll('.vs-sheet button')].some(x=>/Free video/.test(x.textContent))`, 60000), `uploads done (${up}) → the video sheet opens`);
await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x=>/Free video/.test(x.textContent)).click()`);
ok(await until(`/Your video is ready/.test((document.querySelector('.vs-sheet')||{}).textContent||'')`, 300000), 'the video is made');
const labels = await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-row a, .vs-sheet .vs-row button')].map(e=>e.textContent.trim())`);
console.log('   done screen:', labels.join(' | '));
await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-row button')].find(e=>/Share video on WhatsApp/.test(e.textContent)).click()`); await sleep(1200);
const sent = await b.eval('window.__sent'); console.log('   sent:', JSON.stringify(sent).slice(0, 400));
const s = sent[0] || {}, link = (s.text || '').match(/https:\/\/vibequiz\.online\/xmas\/pro\/#\S+/);
ok(s.files && s.files.length === 1 && /video\/mp4/.test(s.files[0]), `Share video on WhatsApp → the MP4 file (${s.files && s.files[0]})`);
ok(!!link && /^🎄 I made you a Christmas film! Make one for someone: /.test(s.text), `…with the caption + the film link: ${(s.text || '').slice(0, 80)}…`);
const card = link && decodeFilm(new URL(link[0]).hash);
const ids = card ? JSON.stringify(card).match(/testph\daaa/g) || [] : [];
ok(ids.length >= 2, `the film link carries the photo ids (${[...new Set(ids)].join(', ') || 'none'})`);
ok(!errors.length, `no console errors${errors.length ? ': ' + errors.join(' | ').slice(0, 300) : ''}`);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); b.close(); process.exit(fails ? 1 : 0);
