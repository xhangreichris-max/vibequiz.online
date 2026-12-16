// test_first_load.mjs: does /xmas/pro/make.html come up on the FIRST load in a fresh browser (new profile = empty
// cache)? Records the navigation, every module request, exceptions and the time until the page is ready
// (theme thumbnails + style chips drawn). No reloads.
//   node xmas/tools/serve.mjs 8765 dist
//   node xmas/tools/test_first_load.mjs [runs=5] [flags=test|plain] [failOnce=upload.js] [verbose=1]
import { launch, sleep } from './cdp.mjs';

const BASE = process.env.BASE || 'http://localhost:8765';
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const RUNS = +(arg('runs') || 5);
const UNSAFE = '--disable-web-security --disable-site-isolation-trials --disable-features=IsolateOrigins,site-per-process';
process.env.CHROME_ARGS = arg('flags') === 'plain' ? '' : UNSAFE;
let fail = 0;
for (let r = 1; r <= RUNS; r++) {
  const b = await launch(9900 + (process.pid % 50) + r); const ev = [], t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(2);
  b.on(m => {
    if (m.method === 'Network.requestWillBeSent' && /make\.html|\.js(\?|$)/.test(m.params.request.url)) ev.push(`${T()} req ${m.params.request.url.replace(BASE, '')}`);
    if (m.method === 'Network.loadingFailed') ev.push(`${T()} FAILED ${m.params.errorText} ${m.params.type}`);
    if (m.method === 'Runtime.exceptionThrown') ev.push(`${T()} EXCEPTION ${(m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text}`);
    if (m.method === 'Page.loadEventFired') ev.push(`${T()} load event`);
  });
  await b.send('Network.enable'); await b.send('Runtime.enable'); await b.send('Page.enable');
  await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  /* failOnce=upload.js: refuse that module on the first request (a dropped connection): the page must recover by itself */
  if (arg('failOnce')) {
    let failed = 0;
    b.on(async m => { if (m.method !== 'Fetch.requestPaused') return; if (!failed++) { ev.push(`${T()} refusing ${m.params.request.url.replace(BASE, '')} (test)`); await b.send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'ConnectionRefused' }); } else await b.send('Fetch.continueRequest', { requestId: m.params.requestId }); });
    await b.send('Fetch.enable', { patterns: [{ urlPattern: '*' + arg('failOnce') + '*' }] });
  }
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 860, deviceScaleFactor: 1, mobile: true });
  const nav = await b.send('Page.navigate', { url: `${BASE}/xmas/pro/make.html?to=Anna&from=Chris` });
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) { ready = await b.eval(`location.pathname.endsWith('make.html') && !!document.querySelector('#themes .th') && document.querySelectorAll('#styles .fm-st').length === 10`).catch(() => false); if (!ready) await sleep(250); }
  const where = await b.eval('location.href').catch(() => '?');
  console.log(`${ready ? 'PASS' : 'FAIL'}  run ${r}: ${ready ? 'ready after ' + T() + ' s' : 'NOT ready after 30 s'} · first-load url ${where.replace(BASE, '')}${nav.errorText ? ' · navigate error ' + nav.errorText : ''}`);
  if (!ready) { fail++; console.log('      ' + ev.slice(0, 40).join('\n      ')); }
  b.close(); await sleep(800);
}
console.log(fail ? `${fail} of ${RUNS} failed` : `all ${RUNS} first loads ready`);
process.exit(fail ? 1 : 0);
