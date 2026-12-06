// test_photo_links.mjs: sender photos via Cloudinary, end to end.
//   python -m http.server 8765 --directory dist     (in another terminal, after python build.py)
//   node xmas/tools/test_photo_links.mjs <photo1.jpg> <photo2.jpg> [shots dir]
// 1) make.html: add 2 photos → Copy → consent sheet → upload (real, unsigned preset) → link with ph.
// 2) a FRESH browser opens that link → both photos come from res.cloudinary.com, open the seal → screenshot.
// 3) the same link with one deleted/unknown id → that slot falls back to a church painting, no broken screen.
// 4) a link without ph → church paintings only, no Cloudinary request (unchanged).
// Uploaded test photos stay in xmas/ until the cleanup (or: cloudinary_cleanup.py --days 0).

import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = process.env.BASE || 'http://localhost:8765';
const [p1, p2, shots = '.'] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ||= s => Buffer.from(s, 'base64').toString('binary');
const { encodePro, decodePro } = await import(pathToFileURL(join(here, '..', 'public', 'js', 'core', 'payload.js')).href);
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };

// ---------- 1) sender ----------
let link;
{
  const b = await launch(9341);
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('DOM.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 800, deviceScaleFactor: 1, mobile: true });
  const ups = [];
  b.on(m => { if (m.method === 'Network.responseReceived' && /api\.cloudinary\.com/.test(m.params.response.url) && m.params.type !== 'Preflight') ups.push(m.params.response.status); });
  await b.send('Network.enable');
  await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris&theme=goldnight`);
  await sleep(1500);
  const { root } = await b.send('DOM.getDocument');
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#file' });
  await b.send('DOM.setFileInputFiles', { nodeId, files: [p1, p2] });
  await sleep(1500);
  check(await b.eval(`document.querySelectorAll('#phs .ph').length`) === 2, '2 photos added in the sender');
  await sleep(2000);
  const before = await b.eval(`decodeURIComponent(new URL(document.getElementById('waB').href).searchParams.get('text') || '')`);
  const c0 = decodePro(new URL((before.match(/https?:\/\/\S+#p3\.\S+/) || ['x:#'])[0]).hash);
  check(ups.length === 0 && c0 && c0.ph.length === 0, `no upload while previewing (${ups.length} requests), link has no ph yet`);
  // Copy → consent sheet
  await b.eval(`document.getElementById('copyB').click()`);
  await sleep(300);
  const consent = await b.eval(`(document.querySelector('.vs-sheet') || {}).textContent || ''`);
  check(/Your photos are saved for 60 days so Anna can see them, then deleted\./.test(consent), 'consent line shown: ' + JSON.stringify(consent.match(/Your photos[^.]*\./)?.[0]));
  const shot = async name => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, name), Buffer.from(r.data, 'base64')); };
  await shot('photos-1-consent.png');
  await b.eval(`document.querySelector('.vs-sheet .btn.gold').click()`);
  const tUp = Date.now();
  for (let i = 0; i < 240 && !/✓|did not work/.test(await b.eval(`(document.querySelector('.vs-head h2') || {}).textContent || ''`)); i++) await sleep(500);
  console.log(`      sheet after ${((Date.now() - tUp) / 1000).toFixed(1)} s: ${JSON.stringify(await b.eval(`(document.querySelector('.vs-sheet') || {}).textContent || ''`))}`);
  await shot('photos-2-uploaded.png');
  check(ups.length === 2 && ups.every(s => s === 200), `2 uploads, HTTP ${ups.join(',')}`);
  const text = await b.eval(`decodeURIComponent(new URL(document.getElementById('waB').href).searchParams.get('text') || '')`);
  link = (text.match(/https?:\/\/\S+#p3\.\S+/) || [])[0];
  const card = link && decodePro(new URL(link).hash);
  check(card && card.ph.length === 2, `link has ph: ${JSON.stringify(card && card.ph)}`);
  check(link && link.length < 400, `link length ${link && link.length} chars (< ~400)`);
  b.close();
}
// the local test server serves the same pages as the live site
link = BASE + '/xmas/pro/' + new URL(link).hash;

let port = 9350;
/** want: how many photo responses (Cloudinary + church) to wait for (slow networks: up to 30 s) */
async function open(url, name, want) {
  const b = await launch(port++);   // fresh profile each time
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('Network.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 760, deviceScaleFactor: 1, mobile: true });
  const net = [], pending = new Map(), logs = [];
  await b.send('Log.enable');
  b.on(m => {
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === 'Runtime.consoleAPICalled') logs.push('CON ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Log.entryAdded') logs.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Network.requestWillBeSent') pending.set(m.params.requestId, m.params.request.url);
    if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') pending.delete(m.params.requestId);
    if (m.method === 'Network.responseReceived') net.push([m.params.response.status, m.params.response.url]);
  });
  await b.goto(url);
  let loaded = false;
  for (let i = 0; i < 40 && !(loaded = await b.eval(`document.getElementById('loading').hidden`)); i++) await sleep(500);
  if (!loaded) console.log('  (still loading; pending:', [...pending.values()].map(u => u.slice(-50)).join(' | '), ')',
    await b.eval(`location.href.slice(0, 60) + ' ' + document.readyState`), logs.join(' || ').slice(0, 800), 'net:', net.length);
  await sleep(1000);
  const t0 = Date.now();
  const cld = () => net.filter(([, u]) => /res\.cloudinary\.com/.test(u));
  const church = () => net.filter(([, u]) => /assets\/art\/hero\/church\//.test(u));
  // a 404'd photo is followed by its church painting: count slots as 200s (Cloudinary) + church paintings
  const filled = () => cld().filter(([s]) => s === 200).length + church().length;
  for (let i = 0; i < 60 && filled() < want; i++) await sleep(500);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  await b.eval(`document.getElementById('sealB').click()`);   // keyboard-style open
  await sleep(6500);
  const r = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(shots, name), Buffer.from(r.data, 'base64'));
  const broken = await b.eval(`!document.getElementById('broken').hidden`);
  b.close();
  return { broken, cld: cld(), church: church(), secs };
}

// ---------- 2) fresh browser, the real link ----------
{
  const r = await open(link, 'photos-3-receiver.png', 2);
  check(!r.broken && r.cld.length === 2 && r.cld.every(([s]) => s === 200), `receiver: ${r.cld.length} Cloudinary photos (${r.cld.map(([s]) => s)}), ${r.church.length} church paintings, photos in after ${r.secs} s`);
}
// ---------- 3) one deleted id ----------
{
  const c = decodePro(new URL(link).hash);
  const bad = BASE + '/xmas/pro/#' + encodePro({ ...c, ph: ['deleted0000000000000', c.ph[1]] });
  const r = await open(bad, 'photos-4-fallback.png', 2);
  check(!r.broken && r.cld.some(([s]) => s === 404) && r.church.length >= 1, `deleted id: Cloudinary ${r.cld.map(([s]) => s)}, church fallback ${r.church.length}, broken screen ${r.broken}`);
}
// ---------- 4) no photos ----------
{
  const plain = BASE + '/xmas/pro/#' + encodePro({ t: 'goldnight', to: 'Anna', from: 'Chris', m: 'silent', s: 42 });
  const r = await open(plain, 'photos-5-nophotos.png', 3);
  check(!r.broken && r.cld.length === 0 && r.church.length >= 1, `no ph: ${r.cld.length} Cloudinary requests, ${r.church.length} church paintings, photos in after ${r.secs} s`);
}
console.log(fail ? `\n${fail} failed` : '\nall passed');
process.exit(fail ? 1 : 0);
