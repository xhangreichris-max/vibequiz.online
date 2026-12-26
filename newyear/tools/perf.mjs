// perf.mjs: Lighthouse-style lab numbers for the New Year receiver page, measured in Chrome with Lighthouse's mobile
// throttling (4× CPU slowdown, ~1.6 Mbps down / 150 ms RTT, 412×823 phone): FCP, LCP, CLS, total blocking time
// (long tasks after FCP, minus 50 ms each), transferred bytes. Not the Lighthouse score itself (that needs the
// lighthouse package), but the same inputs it scores.
//   node newyear/tools/perf.mjs <receiver url> [runs]
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';

const [URL_ = '', RUNS = '3'] = process.argv.slice(2);
const out = [];
for (let r = 0; r < +RUNS; r++) {
  const b = await launch(12220 + r);
  for (const d of ['Page', 'Runtime', 'Network']) await b.send(d + '.enable');
  await b.send('Network.setCacheDisabled', { cacheDisabled: true });
  await b.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 823, deviceScaleFactor: 2.625, mobile: true });
  await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  let bytes = 0; b.on(m => { if (m.method === 'Network.loadingFinished') bytes += m.params.encodedDataLength; });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__p={lcp:0,cls:0,fcp:0,lt:[]};
    new PerformanceObserver(l=>{for(const e of l.getEntries()){__p.lcp=e.startTime;__p.el=(e.element?e.element.tagName+'.'+(e.element.className&&e.element.className.baseVal!==undefined?e.element.className.baseVal:e.element.className):'')+' '+(e.url||'').split('/').slice(-2).join('/')+' size '+e.size}}).observe({type:'largest-contentful-paint',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__p.cls+=e.value}).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.name==='first-contentful-paint')__p.fcp=e.startTime}).observe({type:'paint',buffered:true});
    new PerformanceObserver(l=>{for(const e of l.getEntries())__p.lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true});
    new MutationObserver(()=>{const i=document.querySelector('#rxStage .bg');if(i&&!__p.src&&i.getAttribute('src')){__p.src=Math.round(performance.now());i.addEventListener('load',()=>{__p.load=Math.round(performance.now())})}}).observe(document,{subtree:true,childList:true,attributes:true});` });
  await b.goto(URL_); await sleep(6000);
  const p = await b.eval(`JSON.stringify(Object.assign(window.__p,{res:performance.getEntriesByType('resource').filter(e=>/card(-720)?\.webp|cards\.json|ny\.css|woff2|receiver|card\.js/.test(e.name)).map(e=>e.name.split('/').slice(-2).join('/')+' '+Math.round(e.startTime)+'-'+Math.round(e.responseEnd))}))`).then(JSON.parse);
  if (r === 0) console.log(p.res.join(' | '));
  const tbt = p.lt.filter(([s]) => s >= p.fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
  out.push({ el: p.el, src: p.src, load: p.load, fcp: Math.round(p.fcp), lcp: Math.round(p.lcp), cls: +p.cls.toFixed(3), tbt: Math.round(tbt), kb: Math.round(bytes / 1024) });
  b.close(); await sleep(500);
}
const med = k => out.map(o => o[k]).sort((a, b) => a - b)[Math.floor(out.length / 2)];
console.log(out.map(o => JSON.stringify(o)).join('\n'));
console.log(`median: FCP ${med('fcp')} ms · LCP ${med('lcp')} ms · CLS ${med('cls')} · TBT ${med('tbt')} ms · ${med('kb')} KB`);
// Lighthouse v10+ mobile thresholds for a score of ~90 / ~50: FCP 1.8 s / 3.0 s, LCP 2.5 s / 4.0 s, TBT 200 / 600 ms, CLS 0.1 / 0.25
