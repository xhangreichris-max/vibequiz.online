// City window: swipe across the buildings to light the windows (Jingle Bells). Verse: 2 Corinthians 9:15.
import { VERSES } from '../../verses.js';

const V = VERSES.cor2_9_15;
export const id = 'city';
export const label = 'City';
export const type = 'city';
export const winClass = 'sky';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ THE GREATEST GIFT ✦';
export const msg = 'From my window to yours: Merry Christmas! This city is brighter with you in it.';
export const plain = 'From my window to yours: Merry Christmas! This city is brighter with you in it.';
// Jingle Bells (Pierpont, 1857, public domain): one note per lit window
export const tune = [329.6, 329.6, 329.6, 329.6, 329.6, 329.6, 329.6, 392, 261.6, 293.7, 329.6, 349.2, 349.2, 349.2, 349.2, 349.2, 329.6, 329.6, 329.6, 329.6, 293.7, 293.7, 329.6, 293.7, 392];
export const hint = '<b>Swipe across the buildings</b> to switch the lights on 🏙️';
export const after = '<i class="after">“Jingle bells, jingle bells…”</i>';

// Painted background: sky, moon and the far skyline are "bgart".
// The four front buildings, their windows, the garland and the street lamp stay code-drawn.
export const bg = { lightAt: 0.3, lightDur: 2.4, parallax: 6 };
export const sfx = [];

const BC =['#ffd34d', '#ff6b5b', '#7fd1ff', '#9cff8a'];

export function scene(id = 'y', allLit = false) {
  const W2 = [[0, 60, 180], [64, 120, 232], [124, 184, 204], [188, 244, 160]];
  const WC = ['#ffd27a', '#ffb85c', '#ffe9a8', '#ffcf6b'];
  let bl = '', wn = '', k = 0;
  W2.forEach(([x0, x1, h]) => {
    const top = 266 - h;
    bl += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${h}" fill="#10162a"/>`;
    for (let y = top + 14; y < 252; y += 22) for (let c = 0; c < 3; c++) {
      const x = x0 + 7 + c * ((x1 - x0 - 14) / 3);
      wn += `<rect class="cw${allLit ? ' on' : ''}" x="${x.toFixed(1)}" y="${y}" width="10" height="13" rx="1" style="--c:${WC[k++ % 4]}"/>`;
    }
  });
  let gl = '';
  for (let i = 0; i < 11; i++) gl += `<circle class="tbulb" cx="${8 + i * 23}" cy="${16 + Math.sin(i / 10 * Math.PI) * 14}" r="3" style="--c:${BC[i % 4]};transition-delay:${i * 0.08}s"/>`;
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><linearGradient id="ys${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140d2e"/><stop offset="1" stop-color="#3a2f5e"/></linearGradient></defs>
<g class="bgart"><rect width="244" height="296" fill="url(#ys${id})"/><circle cx="196" cy="48" r="16" fill="#fff6dc" opacity=".9"/>
<g fill="#1c2240">${[[0, 70], [30, 90], [70, 60], [110, 96], [150, 74], [200, 88]].map(([x, h]) => `<rect x="${x}" y="${266 - h - 120}" width="40" height="${h + 120}"/>`).join('')}</g></g>
${bl}${wn}<rect x="0" y="264" width="244" height="32" fill="#e8eef6"/><rect x="30" y="230" width="3" height="36" fill="#222"/><circle cx="31.5" cy="230" r="5" fill="#ffd27a"/>
<path d="M0 6q122 30 244 0" stroke="#2d6a4f" stroke-width="4" fill="none"/>${gl}</svg>`;
}

let ji = 0;

export function init(ctx) {
  const { audio } = ctx;
  const svg = ctx.scene.querySelector('svg'), all = ctx.$$('.cw', svg);
  let n = 0, down = false; ji = 0;

  const hit = e => {
    if (ctx.done) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el || !el.classList || !el.classList.contains('cw') || el.classList.contains('on')) return;
    el.classList.add('on'); n++;
    audio.bell(tune[ji % tune.length]); ji++;
    if (n / all.length >= 0.6) ctx.complete();
  };
  svg.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); down = true; hit(e); });
  svg.addEventListener('pointermove', e => { if (down) hit(e); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => svg.addEventListener(ev, () => { down = false; }));

  ctx.fallback('or tap here to light the city', () => ctx.complete());
}

export function reveal(ctx) {
  const { gsap, audio } = ctx;
  const off = ctx.$$('.cw:not(.on)', ctx.scene);
  const tl = gsap.timeline();
  off.forEach((p, i) => tl.call(() => p.classList.add('on'), null, i * 0.04));
  tl.call(() => {
    ctx.scene.classList.add('lit'); ctx.scene.querySelector('svg').classList.add('lit');
    audio.choir(); ctx.sparkleAt(ctx.win, 70);
  }, null, off.length * 0.04 + 0.2);
  tl.call(() => {
    const rest = tune.slice(ji % tune.length).concat(tune).slice(0, 25);
    audio.playTune(rest.slice(0, 20));
  }, null, 0.6);
  tl.to({}, { duration: 0.01 }, Math.max(4.2, off.length * 0.04 + 0.4));
  return tl;
}
