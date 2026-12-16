// film_previews.mjs: the style picker's looping previews (build time). Renders 3 s of each style's memories
// section in the lab page (lab/film.html, the site's church paintings as photos, generic names) at 144 × 256,
// 5 fps, and writes animated WebPs to xmas/public/art/film/previews/<style>.webp (Pillow).
//
//   python -m http.server 8766   (repo root, another terminal)
//   node xmas/tools/film_previews.mjs [only=tree,globe]
//   node xmas/tools/film_previews.mjs photos=family    → previews-family/ (the landing: fictional sample families,
//                                                          brightened so the film reads on a phone; labelled Sample)

import { launch, sleep } from './cdp.mjs';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = k => (process.argv.find(a => a.startsWith(k + '=')) || '').split('=')[1];
const PHOTOS = arg('photos') || 'church', FAMILY = PHOTOS === 'family';
const OUT = join(ROOT, 'xmas', 'public', 'art', 'film', FAMILY ? 'previews-family' : 'previews'); mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:8766';
const LIFT = FAMILY ? [1.22, 1.08, 1.12] : [1, 1, 1];   // brightness, contrast, colour
const STYLES = (arg('only') || 'tree,garland,polaroid,carousel,stars,advent,globe,train,lanterns,book,dinner').split(',');
const T0 = 7.6, SECS = 3, FPS = 5, PW = 144, PH = 256;   // 5 fps, quality 45: ~50 KB a preview
process.env.CHROME_ARGS = (process.env.CHROME_ARGS || '') + ' --use-angle=swiftshader --enable-unsafe-swiftshader';

const b = await launch(9500 + (process.pid % 200));
await b.send('Page.enable'); await b.goto(`${BASE}/xmas/public/lab/film.html?photos=${PHOTOS}&n=3`);
for (let i = 0; i < 600 && !(await b.eval('!!window.__ready')); i++) await sleep(200);
const tmp = join(tmpdir(), 'film-prev-' + process.pid); mkdirSync(tmp, { recursive: true });
for (const st of STYLES) {
  await b.eval(`window.__style(${JSON.stringify(st)})`);
  const dir = join(tmp, st); mkdirSync(dir, { recursive: true });
  for (let f = 0; f < SECS * FPS; f++) {
    const t = +(T0 + f / FPS).toFixed(2);
    const png = await b.eval(`(() => { window.__shot(${t}); const k = document.createElement('canvas'); k.width = ${PW}; k.height = ${PH}; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(document.querySelector('#cv'), 0, 0, ${PW}, ${PH}); return k.toDataURL('image/png'); })()`);
    writeFileSync(join(dir, String(f).padStart(3, '0') + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  }
  const py = `import glob,sys\nfrom PIL import Image, ImageEnhance as E\nL=${JSON.stringify(LIFT)}\nfr=[E.Color(E.Contrast(E.Brightness(Image.open(p).convert('RGB')).enhance(L[0])).enhance(L[1])).enhance(L[2]) for p in sorted(glob.glob(sys.argv[1]+'/*.png'))]\nfr[0].save(sys.argv[2],save_all=True,append_images=fr[1:],duration=${1000 / FPS},loop=0,quality=45,method=6)`;
  const r = spawnSync('python', ['-I', '-c', py, dir, join(OUT, st + '.webp')], { encoding: 'utf8' });
  if (r.status) throw new Error(r.stderr);
  console.log('ok', st);
}
rmSync(tmp, { recursive: true, force: true }); b.close();
const ls = spawnSync('python', ['-I', '-c', `import os,sys\nd=sys.argv[1]\nt=0\nfor f in sorted(os.listdir(d)):\n  s=os.path.getsize(os.path.join(d,f)); t+=s; print(f, s//1024, 'KB')\nprint('total', t//1024, 'KB')`, OUT], { encoding: 'utf8' });
console.log(ls.stdout); process.exit(0);
