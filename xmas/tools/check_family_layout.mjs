// check_family_layout.mjs: Family Express layout checks (cdp.mjs, no packages), at 390×844 and 360×740.
//   node xmas/tools/serve.mjs 8766 .      (repo root)
//   node xmas/tools/check_family_layout.mjs <shots dir>
// 1. The luggage tag's 2026 line stays inside the tag: the longest sample line (56), the longest a link allows (80) and a
//    120-character line. 2. The portrait slot: no dark overlay before the photo; the photo against the frame of the
//    playing portrait video. Uses the ride's local test hook (window.__family).
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.env.BASE || 'http://localhost:8766/xmas/public';
const SHOTS = resolve(process.argv[2] || 'family-layout'); mkdirSync(SHOTS, { recursive: true });
let fails = 0, port = 10100;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const LINES = {
  sample56: 'Built the treehouse. Burnt the pancakes. Still our hero.',
  max80: 'A whole year of laughs, late dinners, school runs and small wins that felt big.',
  long120: 'Learnt to swim, lost three teeth, won the spelling bee, broke one window, and still made us laugh every single day of 2026.',
};

for (const [w, h] of [[390, 844], [360, 740]]) {
  const tag = `${w}x${h}`;
  const b = await launch(port++); await b.send('Page.enable'); await b.send('Runtime.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await b.goto(`${BASE}/family/ride/`); await sleep(2000);
  const shot = async n => { const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(SHOTS, `${n}-${tag}.jpg`), Buffer.from(r.data, 'base64')); };
  const scene = id => b.eval(`(()=>{const f=window.__family;document.querySelectorAll('.scene').forEach(s=>s.classList.remove('on'));f.prepare('${id}');document.getElementById('${id}').classList.add('on');f.playOnly('${id}');document.getElementById('hud').classList.add('on');document.getElementById('sample').classList.add('inhud');})()`);

  // 1. the tag, zoomed as in the ride (cam4 1.55, 0, 6)
  await scene('s4'); await b.eval(`window.__family.cam('cam4', 1.55, 0, 6, 0)`); await sleep(1500);
  for (const [k, line] of Object.entries(LINES)) {
    await b.eval(`(async()=>{const f=window.__family;document.getElementById('tgN').textContent='JACK';document.getElementById('tgN').classList.add('on');f.fitTag(${JSON.stringify(line)});const L=document.getElementById('tgL');L.innerHTML=[...${JSON.stringify(line)}].map(c=>'<i class="on">'+(c===' '?' ':c)+'</i>').join('');document.getElementById('tgY').classList.add('on')})()`);
    await sleep(400);
    const m = await b.eval(`(()=>{const L=document.getElementById('tgL'),box=L.parentElement,a=box.getBoundingClientRect(),r=L.getBoundingClientRect(),y=document.getElementById('tgY').getBoundingClientRect();
      const kids=[...L.children].map(e=>e.getBoundingClientRect()).filter(q=>q.width>0);const minX=Math.min(...kids.map(q=>q.left)),maxX=Math.max(...kids.map(q=>q.right)),maxY=Math.max(...kids.map(q=>q.bottom));
      return {inX:minX>=a.left-1&&maxX<=a.right+1,inY:maxY<=a.bottom+1&&y.bottom<=a.bottom+1,fs:L.dataset.fs,px:parseFloat(L.style.fontSize).toFixed(1),lines:Math.round(r.height/(parseFloat(L.style.fontSize)*1.25))}})()`);
    ok(m.inX && m.inY, `${tag} tag, ${k} (${line.length} chars): inside the tag (${m.lines} lines, ${m.px} px, fs ${m.fs})`);
    await shot(`tag-${k}`);
  }

  // 2. the portrait slot: empty first (no dark box), then the photo on, against the playing video's frame
  await scene('s8'); await b.eval(`window.__family.cam('cam8', 1.35, 0, 6, 0)`);
  await b.eval(`(()=>{const p=document.getElementById('ph8');p.classList.remove('on');p.parentElement.classList.remove('lit');p.style.backgroundImage="url('../../art/family/s/family.webp')"})()`);
  for (let i = 0; i < 40 && !(await b.eval(`!!document.querySelector('#s8 video.bg.ready')`)); i++) await sleep(250);
  await sleep(600);
  const empty = await b.eval(`getComputedStyle(document.querySelector('#ph8').parentElement,'::after').opacity`);
  ok(empty === '0', `${tag} portrait: the empty slot shows no overlay (opacity ${empty})`);
  await shot('portrait-empty');
  await b.eval(`(()=>{const p=document.getElementById('ph8');p.classList.add('on');p.parentElement.classList.add('lit')})()`); await sleep(2600);
  const v = await b.eval(`(()=>{const v=document.querySelector('#s8 video.bg');return v?{ready:v.classList.contains('ready'),t:v.currentTime.toFixed(1)}:null})()`);
  ok(!!v && v.ready, `${tag} portrait: the locked portrait video is playing (${v && v.t} s)`);
  await shot('portrait-photo');
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
