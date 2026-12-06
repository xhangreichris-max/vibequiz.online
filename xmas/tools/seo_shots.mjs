// seo_shots.mjs: mobile screenshots + a Lighthouse-style lab check (LCP, CLS, page weight) for the SEO pages.
//   python -m http.server 8765 --directory dist      (in another terminal)
//   node xmas/tools/seo_shots.mjs <outDir> /xmas/ /xmas/bible-verses/ /xmas/wishes/short/
// (Git Bash: prefix with MSYS_NO_PATHCONV=1 and pass a Windows path for outDir.)
// Mobile profile: 400x800 CSS px, DPR 2, touch, ~Slow 4G (1.6 Mbps down, 150 ms RTT), CPU x4, cache off.
// kbAtLoad = up to the load event; kbIdle8s = 8 s later with no interaction (the maker must NOT load); then scroll + tap tests.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, sleep } from './cdp.mjs';

const [outDir, ...paths] = process.argv.slice(2);
if (!outDir || !paths.length) { console.error('usage: node seo_shots.mjs <outDir> <path>...'); process.exit(1); }
const BASE = process.env.BASE || 'http://localhost:8765';
mkdirSync(outDir, { recursive: true });

const b = await launch(9333);
await b.send('Page.enable'); await b.send('Network.enable'); await b.send('Runtime.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 800, deviceScaleFactor: 2, mobile: true });
await b.send('Emulation.setTouchEmulationEnabled', { enabled: true });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__lcp = 0; window.__cls = 0; window.__lcpEl = '';
  new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = e.element ? e.element.tagName + (e.element.className ? '.' + e.element.className : '') : e.url; } }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
` });
await b.goto(BASE + paths[0]);   // warm-up (browser start-up), not measured
await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
await b.send('Network.setCacheDisabled', { cacheDisabled: true });

const report = [];
for (const p of paths) {
  // isolate: stop the previous page (its tap-loaded maker may still be downloading), then count only
  // requests this page starts
  await b.goto('about:blank'); await sleep(1500);
  let bytes = 0, reqs = 0;
  const mine = new Set();
  const on = m => {
    if (m.method === 'Network.requestWillBeSent') mine.add(m.params.requestId);
    if (m.method === 'Network.loadingFinished' && mine.has(m.params.requestId)) { bytes += m.params.encodedDataLength; reqs++; }
  };
  b.on(on);
  await b.goto(BASE + p);
  const atLoad = { bytes, reqs };
  await sleep(8000);   // the lazy iframe mounts and loads
  const v = JSON.parse(await b.eval('JSON.stringify({lcp: window.__lcp, el: window.__lcpEl, cls: window.__cls, h1: document.querySelectorAll("h1").length, iframe: !!document.querySelector(".tool iframe")})'));
  b.off(on);
  // the maker must load on interaction: scroll (IntersectionObserver after the first scroll) and tap
  await b.eval('window.scrollBy(0, 120)'); await sleep(1500);
  const onScroll = await b.eval('!!document.querySelector(".tool iframe")');
  await b.goto(BASE + p); await sleep(2500);
  await b.eval('document.querySelector(".poster-go") && document.querySelector(".poster-go").click()'); await sleep(800);
  const onTap = await b.eval('!!document.querySelector(".tool iframe")');
  await b.eval('window.scrollTo(0, 0)');
  const name =p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'root';
  const fold = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, name + '-fold.png'), Buffer.from(fold.data, 'base64'));
  // full page: grow the viewport to the page height (captureBeyondViewport tiles badly on very tall pages)
  const fullH = await b.eval('document.documentElement.scrollHeight');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: fullH, deviceScaleFactor: 1, mobile: true });
  await sleep(4000);   // lazy images below the fold load now
  const shot = await b.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(outDir, name + '.png'), Buffer.from(shot.data, 'base64'));
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 800, deviceScaleFactor: 2, mobile: true });
  const row = { page: p, lcpMs: Math.round(v.lcp), lcpEl: v.el, cls: +v.cls.toFixed(4), kbAtLoad: Math.round(atLoad.bytes / 1024), reqsAtLoad: atLoad.reqs,
    kbIdle8s: Math.round(bytes / 1024), reqsIdle8s: reqs, h1: v.h1, makerBeforeInteraction: v.iframe, makerOnScroll: onScroll, makerOnTap: onTap };
  report.push(row);
  console.log(JSON.stringify(row));
}
writeFileSync(join(outDir, 'perf.json'), JSON.stringify(report, null, 1));
b.close();
process.exit(0);
