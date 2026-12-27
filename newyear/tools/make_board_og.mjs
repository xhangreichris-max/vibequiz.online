// make_board_og.mjs: the link-preview images (1200×630 JPG) of /newyear/wallpapers/ and /newyear/vision-board/.
//   npm i --no-save @napi-rs/canvas && node newyear/tools/make_board_og.mjs   (after make_wallpapers.mjs / make_printables.py)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { foilText, FONT, GOLD, BRONZE } from '../public/js/foil.js';
const PUB = join(dirname(fileURLToPath(import.meta.url)), '..', 'public'), F = join(PUB, '..', '..', 'xmas', 'public', 'fonts');
const { createCanvas, loadImage, GlobalFonts } = createRequire(join(process.cwd(), 'x.js'))('@napi-rs/canvas');
for (const [f, n] of [['cinzel-latin', 'Cinzel'], ['great-vibes-latin', 'Great Vibes'], ['cormorant-garamond-italic-latin', 'Cormorant Garamond']]) GlobalFonts.registerFromPath(join(F, f + '.woff2'), n);
const W = 1200, H = 630, mk = createCanvas;
function base() { const cv = mk(W, H), c = cv.getContext('2d'), g = c.createRadialGradient(360, 130, 0, 360, 130, 1000); g.addColorStop(0, '#2f2317'); g.addColorStop(1, '#0b0908'); c.fillStyle = g; c.fillRect(0, 0, W, H); return [cv, c]; }
function words(c, x, small, a, b, sub, size = 66) {
  c.textAlign = 'center'; c.fillStyle = '#e7c983'; c.font = '500 19px Cinzel'; c.fillText(small, x, 168);
  foilText(c, a, { x, y: 272, size: 78, font: FONT.script, foil: GOLD, mk }); foilText(c, b, { x, y: 372, size, foil: GOLD, track: 0.03, mk });
  c.fillStyle = '#efe3c9'; c.font = 'italic 500 33px "Cormorant Garamond"'; sub.forEach((t, i) => c.fillText(t, x, 440 + i * 42));
}
async function pic(c, file, cx, cy, w, h, deg, r = 18) {
  const im = await loadImage(join(PUB, file)); c.save(); c.translate(cx, cy); c.rotate(deg * Math.PI / 180);
  c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 40; c.shadowOffsetY = 18; c.fillStyle = '#000'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r); c.fill(); c.shadowColor = 'transparent';
  c.save(); c.clip(); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); c.strokeStyle = 'rgba(231,201,131,.45)'; c.lineWidth = 1.5; c.stroke(); c.restore();
}
{
  const [cv, c] = base(), d = 'wallpapers/files/';
  await pic(c, d + '02-champagne-pearl-happy-new-year-2027.jpg', 140, 330, 228, 405, -9); await pic(c, d + '06-midnight-stars-plain.jpg', 540, 330, 228, 405, 9);
  await pic(c, d + '03-emerald-frost-happy-new-year-2027.jpg', 243, 318, 248, 441, -3); await pic(c, d + '01-black-gold-crystal-happy-new-year-2027.jpg', 405, 315, 262, 466, 3);
  words(c, 925, 'FREE · IPHONE AND ANDROID', 'New Year', 'WALLPAPERS', ['18 designs for 2027,', 'plain or in gold foil']);
  writeFileSync(join(PUB, 'og', 'wallpapers.jpg'), await cv.encode('jpeg', 88));
}
{
  const [cv, c] = base();
  await pic(c, 'vision-board/preview/loom-cards.webp', 150, 340, 330, 467, -8, 4); await pic(c, 'vision-board/preview/word-sheet.webp', 375, 325, 380, 538, 4, 4);
  words(c, 890, 'FREE TO PRINT AND SAVE', '2027', 'VISION BOARD', ['Words to cut out, short quotes', 'and your own word in gold'], 58);
  writeFileSync(join(PUB, 'og', 'vision-board.jpg'), await cv.encode('jpeg', 88));
}
