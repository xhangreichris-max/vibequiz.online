// make_wallpapers.mjs: the phone wallpapers for /newyear/wallpapers/ (1080×1920 JPG) and their page previews (400 px WebP).
// Every card in cards.json: the plain card art + the same art with "Happy New Year 2027" in that card's foil colours.
// Extra designs (data/wallpapers.json "extra") are plain only, from tools/make_textures.py (_src/<id>.png).
//   npm i --no-save @napi-rs/canvas && node newyear/tools/make_wallpapers.mjs   (then build again)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newYear } from '../public/js/foil.js';
const NY = join(dirname(fileURLToPath(import.meta.url)), '..'), PUB = join(NY, 'public'), OUT = join(PUB, 'wallpapers');
const { createCanvas, loadImage, GlobalFonts } = createRequire(join(process.cwd(), 'x.js'))('@napi-rs/canvas');
const FONTS = join(NY, '..', 'xmas', 'public', 'fonts');
GlobalFonts.registerFromPath(join(FONTS, 'cinzel-latin.woff2'), 'Cinzel'); GlobalFonts.registerFromPath(join(FONTS, 'great-vibes-latin.woff2'), 'Great Vibes');
const W = 1080, H = 1920, cards = JSON.parse(readFileSync(join(PUB, 'cards', 'cards.json'), 'utf8')).cards;
const extra = JSON.parse(readFileSync(join(NY, 'data', 'wallpapers.json'), 'utf8')).extra;
for (const d of ['files', 'preview']) mkdirSync(join(OUT, d), { recursive: true });
const POS = JSON.parse(readFileSync(join(NY, 'data', 'wallpapers.json'), 'utf8')).text_at || {};
async function save(cv, name) {
  let q = 92, b; do { b = await cv.encode('jpeg', q); q -= 4; } while (b.length > 700 * 1024 && q >= 80);
  writeFileSync(join(OUT, 'files', name + '.jpg'), b);
  const p = createCanvas(400, 711), x = p.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, 400, 711);
  const w = await p.encode('webp', 76); writeFileSync(join(OUT, 'preview', name + '.webp'), w);
  console.log(name, Math.round(b.length / 1024) + ' KB', 'preview', Math.round(w.length / 1024) + ' KB');
}
for (const c of cards) {
  const im = await loadImage(join(PUB, 'cards', c.image)), cv = createCanvas(W, H), x = cv.getContext('2d');
  x.drawImage(im, 0, 0, W, H); await save(cv, `${c.id}-plain`);
  newYear(x, W, H, { foil: c.text.foil, emb: c.text.emb, light: /fff/i.test(c.text.tsh || ''), ...(POS[c.id] || {}), mk: createCanvas });
  await save(cv, `${c.id}-happy-new-year-2027`);
}
for (const e of extra) {
  const im = await loadImage(join(NY, 'tools', '_src', e.id + '.png')), cv = createCanvas(W, H); cv.getContext('2d').drawImage(im, 0, 0, W, H); await save(cv, e.id);
}
