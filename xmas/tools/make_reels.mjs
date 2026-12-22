// make_reels.mjs: HD sample reels of the Pro film styles for social media (1080×1920, 30 fps, H.264, no audio track,
// no watermark, "Sample" label: fictional AI families). Drives xmas/public/lab/reels.html on this machine's GPU.
//   node xmas/tools/serve.mjs 8766 .            (repo root, another terminal)
//   node xmas/tools/make_reels.mjs <out dir> <stills dir> [only=garland,globe]
import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const BASE = process.env.BASE || 'http://localhost:8766';
const OUT = resolve(process.argv[2] || 'reels'), STILLS = resolve(process.argv[3] || 'reels-stills');
mkdirSync(OUT, { recursive: true }); mkdirSync(STILLS, { recursive: true });
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
// the 9 Pro styles (js/film/styles.js; tree is the free one, dinner the Family Pack film) and their names
const NAMES = { garland: 'fairy-light-garland', polaroid: 'polaroid-develop', carousel: 'starlight-carousel', stars: 'constellation-of-us',
  advent: 'advent-calendar', globe: 'snow-globe', train: 'christmas-train', lanterns: 'wish-lanterns', book: 'pop-up-storybook' };
const STYLES = (arg('only') || Object.keys(NAMES).join(',')).split(',');
process.env.CHROME_ARGS = process.env.SOFTGL ? '--use-angle=swiftshader --enable-unsafe-swiftshader' : '--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization';

function mp4Info(buf) {   // stdlib MP4 box walk (no ffprobe), as in test_film_export.mjs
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
      if (type === 'stsd') { const ent = o + h + 8; tr.codec = str(ent + 4); if (tr.handler === 'vide') { tr.width = buf.readUInt16BE(ent + 8 + 24); tr.height = buf.readUInt16BE(ent + 8 + 26); } }
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) walk(o + h, o + size);
      o += size;
    }
  };
  walk(0, buf.length); return tracks;
}

const results = [];
for (const [k, st] of STYLES.entries()) {
  const b = await launch(9700 + k);   // a fresh browser per style: GPU memory stays flat
  await b.send('Page.enable'); await b.send('Runtime.enable');
  await b.goto(`${BASE}/xmas/public/lab/reels.html`);
  for (let i = 0; i < 300 && !(await b.eval('!!window.__ready')); i++) await sleep(200);
  const t0 = Date.now();
  const r = await b.send('Runtime.evaluate', { expression: `window.__reel(${JSON.stringify(st)})`, awaitPromise: true, returnByValue: true, timeout: 1800000 });
  if (r.exceptionDetails) { console.log(`FAIL ${st}: ${(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300)}`); b.close(); continue; }
  const meta = r.result.value, parts = [];
  for (let i = 0; i * 3e6 < meta.size; i++) parts.push(Buffer.from(await b.eval(`window.__chunk(${i})`), 'base64'));
  const mp4 = Buffer.concat(parts), file = join(OUT, NAMES[st] + '.mp4');
  writeFileSync(file, mp4);
  const tr = mp4Info(mp4), v = tr.find(t => t.handler === 'vide') || {};
  const stills = await b.eval(`window.__stills(${JSON.stringify(st)}, [2.5, 8, 15, 23])`);
  stills.forEach((d, i) => writeFileSync(join(STILLS, `${st}-${i}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
  const row = { style: st, file: NAMES[st] + '.mp4', seconds: +(v.seconds || 0).toFixed(1), mb: +(mp4.length / 1048576).toFixed(1), codec: v.codec, w: v.width, h: v.height,
    fps: v.samples && v.seconds ? Math.round(v.samples / v.seconds) : null, tracks: tr.map(t => t.handler).join('+'), render: Math.round((Date.now() - t0) / 1000) };
  results.push(row);
  console.log(`ok ${row.file}: ${row.seconds} s, ${row.mb} MB, ${row.codec} ${row.w}x${row.h} ${row.fps} fps, tracks ${row.tracks} (render ${row.render} s)`);
  b.close();
}
writeFileSync(join(STILLS, 'results.json'), JSON.stringify(results, null, 1));
process.exit(results.length === STYLES.length ? 0 : 1);
