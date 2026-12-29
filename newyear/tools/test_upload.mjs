// test_upload.mjs: the maker's photo upload on slow and broken networks (photo-upload-fix). Light: no WebGL loom run.
//   node newyear/tools/test_upload.mjs <photo> [port]      (serve dist first: node newyear/tools/serve.mjs 8790 dist)
// The Cloudinary upload is pointed at a local upload server (nothing leaves the machine); Chrome's network emulation
// throttles it. Cases: normal · 20 KB/s · 8 KB/s · slow-2g (smaller file) · the server never answers (stall timeout,
// then "Try again" succeeds) · offline (fails at once, then "Send without photo" sends the card without it).
import { launch, sleep } from '../../xmas/tools/cdp.mjs';
import { createServer } from 'node:http';

const [PHOTO, PORT = '8790'] = process.argv.slice(2), BASE = `http://127.0.0.1:${PORT}`, UP = 8797;
if (!PHOTO) { console.log('usage: node newyear/tools/test_upload.mjs <photo> [port]'); process.exit(2); }
let mode = 'ok'; const got = [];
createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let n = 0; req.on('data', d => { n += d.length; }); req.on('end', () => {
    got.push({ bytes: n, mode, t: Date.now() });
    if (mode === 'hang') return;                               // reads the body, never answers
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify({ public_id: 'xmas/testphoto01' }));
  });
}).listen(UP, '127.0.0.1');

const results = [], ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
const b = await launch(12333); for (const d of ['Runtime', 'Page', 'DOM', 'Network']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
// point the upload at the local server; optionally pretend a slow-2g connection (navigator.connection)
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const o=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u,...r){return o.call(this,m,String(u).replace('https://api.cloudinary.com','http://127.0.0.1:${UP}'),...r)};
  if(new URLSearchParams(location.search).get('net')==='slow2g')Object.defineProperty(navigator,'connection',{get:()=>({effectiveType:'slow-2g',saveData:false})});})()` });
const ev = js => b.eval(js);
const net = (kbps, offline = false) => b.send('Network.emulateNetworkConditions', { offline, latency: kbps ? 300 : 0, downloadThroughput: kbps ? 200 * 1024 : -1, uploadThroughput: kbps ? kbps * 1024 : -1 });

async function make(label, { kbps = 0, offline = false, srv = 'ok', q = '', choose = null, fixAfterFail = null } = {}) {
  mode = srv; got.length = 0; await net(0);
  await b.goto(`${BASE}/newyear/make/?card=01-black-gold-crystal${q}`); await sleep(1800);
  const click = s => ev(`document.querySelector(${JSON.stringify(s)}).click()`);
  await click('#next'); await sleep(200);
  await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
  await click('#next'); await sleep(200); await click('#next'); await sleep(200);
  const { root } = await b.send('DOM.getDocument', { depth: -1 }), { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
  await b.send('DOM.setFileInputFiles', { nodeId, files: [PHOTO] });
  for (let i = 0; i < 40 && !(await ev(`!!document.getElementById('pv').getAttribute('src')`)); i++) await sleep(250);
  await click('#next'); await sleep(300);
  await net(kbps, offline);
  const t0 = Date.now(); await click('#next');                  // Create my card
  const seen = {}; let failAt = null, chose = false;
  for (let i = 0; i < 1200; i++) {
    const s = await ev(`({t:document.getElementById('mkTxt').textContent,f:!document.getElementById('mkFail').hidden,share:document.getElementById('vShare').classList.contains('on'),href:document.getElementById('openRx').getAttribute('href')||''})`);
    const k = /Slow connection/.test(s.t) ? 'slow' : /didn't upload/.test(s.t) ? 'failed' : /Adding your photo/.test(s.t) ? 'adding' : null;
    if (k && !(k in seen)) seen[k] = (Date.now() - t0) / 1000;
    if (s.f && failAt === null) failAt = (Date.now() - t0) / 1000;
    if (s.f && choose && !chose) { chose = true; if (fixAfterFail) await fixAfterFail(); await sleep(400); await click(choose === 'retry' ? '#mkRetry' : '#mkSkip'); }
    if (s.share) {
      const photo = await ev(`import('/newyear/js/payload.js').then(m=>{const c=m.decode(new URL(${JSON.stringify(s.href)}).hash.slice(1));return c&&c.photo||''})`);
      const secs = (Date.now() - t0) / 1000;
      console.log(`  ${label}: share after ${secs.toFixed(1)} s · photo in link: ${photo || 'none'} · tries ${got.length} · bodies ${got.map(g => Math.round(g.bytes / 1024) + ' KB').join(', ') || '-'} · texts ${JSON.stringify(seen)}${failAt !== null ? ' · fail screen at ' + failAt.toFixed(1) + ' s' : ''}`);
      await net(0); return { secs, photo, seen, failAt, got: [...got] };
    }
    await sleep(250);
  }
  await net(0); return { secs: null, photo: '', seen, failAt, got: [...got] };
}

// sizes: the new 900 px / 0.8 file vs the old 1200 px / 0.86 one, for the same photo
await b.goto(`${BASE}/newyear/make/?card=01-black-gold-crystal`); await sleep(1200);
const { root } = await b.send('DOM.getDocument', { depth: -1 }), { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
await b.send('DOM.setFileInputFiles', { nodeId, files: [PHOTO] }); await sleep(1500);
const sz = await ev(`new Promise(r=>{const i=new Image();i.onload=()=>{const s=(px,q)=>{const k=Math.min(1,px/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return Math.round(c.toDataURL('image/jpeg',q).length/1024)};r({src:i.width+'x'+i.height,old:s(1200,.86),now:s(900,.8),slow:s(700,.72)})};i.src=document.getElementById('pv').src})`);
console.log(`photo ${sz.src}: upload body (data URL) old 1200 px/0.86 ≈ ${sz.old} KB · new 900 px/0.8 ≈ ${sz.now} KB · 2g 700 px/0.72 ≈ ${sz.slow} KB (the preview is the 900 px one)`);

const A = await make('normal');
ok('normal: card with the photo', A.photo === 'testphoto01' && A.got.length === 1, `${A.secs?.toFixed(1)} s`);
const B = await make('20 KB/s', { kbps: 20 });
ok('20 KB/s: card with the photo, no retry', B.photo === 'testphoto01' && B.got.length === 1, `${B.secs?.toFixed(1)} s, slow text at ${B.seen.slow ?? '-'} s`);
const C = await make('8 KB/s', { kbps: 8 });
ok('8 KB/s: card with the photo, no retry (a moving upload is never cut off)', C.photo === 'testphoto01' && C.got.length === 1, `${C.secs?.toFixed(1)} s`);
ok('8 KB/s: "Slow connection, still uploading your photo…" after ~10 s', C.seen.slow >= 9.5 && C.seen.slow <= 12, `at ${C.seen.slow} s`);
const D = await make('slow-2g', { q: '&net=slow2g', kbps: 8 });
ok('slow-2g: the smaller 700 px file is sent', D.photo === 'testphoto01' && D.got.length === 1 && D.got[0].bytes < A.got[0].bytes * 0.8, `${Math.round(D.got[0]?.bytes / 1024)} KB vs ${Math.round(A.got[0]?.bytes / 1024)} KB`);
const E = await make('server never answers', { srv: 'hang', choose: 'retry', fixAfterFail: async () => { mode = 'ok'; } });
ok('stall: each try is aborted (no reply 30 s after the body), 3 tries, then the fail screen', E.failAt !== null && E.got.filter(g => g.mode === 'hang').length === 3, `fail screen at ${E.failAt?.toFixed(1)} s`);
ok('stall: "Try again" starts at once and the card gets the photo', E.photo === 'testphoto01', `share at ${E.secs?.toFixed(1)} s`);
const F = await make('offline', { offline: true, choose: 'skip' });
ok('offline: the fail screen comes quickly (no 25 s waits)', F.failAt !== null && F.failAt < 8, `at ${F.failAt?.toFixed(1)} s`);
ok('offline: "Send without photo" sends the card without it', F.secs !== null && F.photo === '');
console.log('\n' + results.join('\n'));
b.close(); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
