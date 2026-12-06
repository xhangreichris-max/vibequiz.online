// render_wish_images.mjs: saves the /xmas/wishes/images/ pictures from lab/wish-images.html.
//   python -m http.server 8766 --directory xmas/public      (in another terminal)
//   node xmas/tools/render_wish_images.mjs
// Writes xmas/public/art/wishes/<theme>.webp (1080x1920), <theme>-preview.webp (540x960), <theme>-square.jpg (1200x1200),
// <theme>-poster.webp (360x640, <= 60 KB: the SEO pages' tool poster).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'art', 'wishes');
const URL_ = (process.env.BASE || 'http://localhost:8766') + '/lab/wish-images.html';
mkdirSync(OUT, { recursive: true });

const b = await launch(9334);
await b.send('Page.enable'); await b.send('Runtime.enable');
await b.goto(URL_);
for (let i = 0; i < 360; i++) { if (await b.eval('document.body.dataset.done || ""')) break; await sleep(500); }
const state = await b.eval('document.body.dataset.done');
if (state !== '1') { console.error('render failed:', state, await b.eval('document.body.innerText.slice(-300)')); b.close(); process.exit(1); }
const out = JSON.parse(await b.eval('JSON.stringify(window.OUT)'));
const save = (name, dataUrl) => { const buf = Buffer.from(dataUrl.split(',')[1], 'base64'); writeFileSync(join(OUT, name), buf); return buf.length; };
for (const [id, v] of Object.entries(out)) {
  const kb = [save(`${id}.webp`, v.tall), save(`${id}-preview.webp`, v.preview), save(`${id}-square.jpg`, v.square), save(`${id}-poster.webp`, v.poster)].map(n => Math.round(n / 1024));
  console.log(`${id}: tall ${kb[0]} KB · preview ${kb[1]} KB · square ${kb[2]} KB · poster ${kb[3]} KB`);
}
b.close();
process.exit(0);
