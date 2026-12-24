// test_share_pro.mjs: the Pro film done screen after "Make video" (390×844): Share = the receiver film LINK on WhatsApp
// (no file), Save video = the MP4 download. Logs the exact URL and text; fails without a https://vibequiz.online link.
// Then opens that link (on this server) and checks the film page plays its poster with "Make your own".
//   node xmas/tools/serve.mjs 8770 dist   ·   node xmas/tools/test_share_pro.mjs [base]
import { launch, sleep } from './cdp.mjs';
process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.argv[2] || 'http://localhost:8770';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const b = await launch(12300); const errors = [];
b.on(m => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
// record every share-ish call the page makes
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__sent=[];navigator.share=async d=>{window.__sent.push({via:'navigator.share',files:(d.files||[]).map(f=>f.name),text:d.text||'',url:d.url||''});};navigator.canShare=()=>true;window.open=(u)=>{window.__sent.push({via:'window.open',url:String(u)});return null};` });
await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`); await sleep(3500);
const until = async (js, ms) => { for (let t = 0; t < ms; t += 500) { if (await b.eval(js)) return true; await sleep(500); } return false; };
await b.eval(`document.getElementById('videoB').click()`); await sleep(1500);
await until(`[...document.querySelectorAll('.vs-sheet button')].some(x=>/Free video/.test(x.textContent))`, 30000);
await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(x=>/Free video/.test(x.textContent)).click()`);
const done = await until(`/Your video is ready/.test((document.querySelector('.vs-sheet')||{}).textContent||'')`, 300000);
ok(done, 'the free video was made: "✅ Your video is ready"');
const btns = await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-row a, .vs-sheet .vs-row button')].map(e=>({label:e.textContent.trim(),href:e.getAttribute('href')||'',download:e.getAttribute('download')||''}))`);
for (const x of btns) console.log(`   button "${x.label}" → ${x.href.startsWith('blob:') ? 'blob: (the MP4 download, ' + x.download + ')' : x.href}`);
const wa = btns.find(x => /WhatsApp/.test(x.label)), save = btns.find(x => /Save video/.test(x.label));
const text = wa && wa.href.startsWith('https://wa.me/?text=') ? decodeURIComponent(wa.href.split('text=')[1]) : '';
console.log(`   WhatsApp text: ${JSON.stringify(text)}`);
const link = (text.match(/https:\/\/vibequiz\.online\/\S+/) || [''])[0];
ok(!!wa && /^https:\/\/vibequiz\.online\/xmas\/pro\/#/.test(link), `"Send link on WhatsApp" sends wa.me with the receiver film link: ${link.slice(0, 60)}…`);
ok(!!save && save.href.startsWith('blob:') && /\.mp4$/.test(save.download), `"Save video" downloads the MP4 (${save && save.download})`);
ok(!btns.some(x => /^Share|📤/.test(x.label)), 'no file "Share" button left');
await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-row a')].find(e=>/WhatsApp/.test(e.textContent)).addEventListener('click',e=>e.preventDefault(),{once:true})`);
await b.eval(`[...document.querySelectorAll('.vs-sheet .vs-row a')].find(e=>/WhatsApp/.test(e.textContent)).click()`); await sleep(400);
const sent = await b.eval('window.__sent');
ok(!sent.some(x => x.files && x.files.length), `tapping it shares no file (${JSON.stringify(sent)})`);
// the receiver link opens the film page with "Make your own"
const local = link.replace('https://vibequiz.online', BASE);
await b.goto('about:blank'); await sleep(200); await b.goto(local); await sleep(4000);
const rx = await b.eval(`({make:!!document.getElementById('makeB'),makeHref:(document.getElementById('makeB')||{}).href||'',poster:!!document.querySelector('canvas,#poster,.poster'),title:document.title})`);
ok(rx.make && rx.poster, `the link opens the film page ("${rx.title}") with "Make your own" → ${rx.makeHref}`);
ok(!errors.length, `no console errors${errors.length ? ': ' + errors.join(' | ').slice(0, 300) : ''}`);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); b.close(); process.exit(fails ? 1 : 0);
