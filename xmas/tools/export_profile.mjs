// export_profile.mjs: runs lab/export-profile.html in Chrome on this machine's real GPU (not SwiftShader) and prints
// the per-frame timings of an MP4 export, for the current 2D card exporter and the 3D film.
//   python -m http.server 8766      (repo root: lab pages are not deployed)
//   node xmas/tools/export_profile.mjs [runs=card:current,film:tree:current,film:tree:hw] [frames=900]
import { launch, sleep } from './cdp.mjs';

const BASE = process.env.BASE || 'http://localhost:8766';   // repo root (lab pages are not in dist)
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const RUNS = (arg('runs') || 'card:current,film:tree:current,film:tree:hw').split(',');
const FRAMES = arg('frames') || '';
process.env.CHROME_ARGS = (process.env.CHROME_ARGS || '') + ' --use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization';

for (const r of RUNS) {
  const [what, a, b2] = r.split(':'), style = what === 'film' ? a : '', enc = what === 'film' ? b2 : a;
  const br = await launch(9600 + (process.pid % 100) + RUNS.indexOf(r)); await br.send('Page.enable');
  const url = `${BASE}/xmas/public/lab/export-profile.html?auto=1&what=${what}&enc=${enc}${style ? '&style=' + style : ''}${FRAMES ? '&frames=' + FRAMES : ''}`;
  await br.goto(url);
  let p = null; for (let i = 0; i < 1800 && !p; i++) { p = await br.eval('window.__prof || null'); if (!p) { if (/ERROR|No supported/.test(await br.eval(`document.getElementById('log').textContent`))) break; await sleep(500); } }
  if (!p) { console.log(r, 'no result; log:', await br.eval(`document.getElementById('log').textContent`)); br.close(); continue; }
  console.log(`\n== ${what}${style ? ' · ' + style : ''} · ${p.enc} hw=${p.hw} · ${p.N} frames · GPU: ${p.gpu}`);
  for (const [k, s] of Object.entries(p.steps)) console.log(`  ${k.padEnd(28)} mean ${s.mean.toFixed(1).padStart(6)}  p50 ${s.p50.toFixed(1).padStart(6)}  p95 ${s.p95.toFixed(1).padStart(6)}  total ${(s.sum / 1000).toFixed(1).padStart(6)} s`);
  console.log(`  wall ${p.wall.toFixed(1)} s (${(p.wall / p.N * 1000).toFixed(1)} ms/frame) · flush ${p.flushMs.toFixed(0)} ms · offline audio ${p.audioMs.toFixed(0)} ms · ${p.mb.toFixed(1)} MB`);
  br.close(); await sleep(1500);
}
process.exit(0);
