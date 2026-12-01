// Starry-night window: connect 8 stars into the Star of Bethlehem (We Three Kings), then the wise men ride. Verse: Matthew 2:10.
import { VERSES } from '../../verses.js';

const V = VERSES.matt2_10;
export const id = 'stars';
export const label = 'Starry night';
export const type = 'stars';
export const winClass = 'sky';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ FOLLOW THE STAR ✦';
export const msg = 'May this Christmas lead you to every good thing, and may you always find your way home to the people who love you.';
export const plain = 'May this Christmas lead you to every good thing, and may you always find your way home to the people who love you.';
// We Three Kings (Hopkins, 1857, public domain): one note per connection, then the full phrase on reveal
const KINGS = [493.9, 440, 392, 329.6, 370, 392, 370, 329.6];
export const tune = [493.9, 440, 392, 329.6, 370, 392, 370, 329.6, 392, 392, 440, 493.9, 493.9, 587.3, 493.9, 440, 392];
export const hint = '<b>Connect the stars</b> — tap or drag to the glowing one ✨';
export const after = '<i class="after">“…and, lo, the star went before them…”</i>';

// Painted background: sky, dunes and town are "bgart"; stars, lines, the Star and the wise men stay code-drawn.
export const bg = { lightAt: 0.2, lightDur: 2.4, parallax: 8 };
export const sfx = ['glass'];

const SPTS =[[122, 40], [140, 92], [178, 110], [140, 128], [122, 206], [104, 128], [66, 110], [104, 92]];
const NS = 'http://www.w3.org/2000/svg';

export function scene(id = 's', allLit = false) {
  let bg = '';
  for (let i = 0; i < 46; i++) {
    const x = (i * 67 + 13) % 244, y = (i * 41 + 7) % 190;
    bg += `<circle class="${i % 3 ? '' : 'tw'}" cx="${x}" cy="${y}" r="${(i % 3) * 0.35 + 0.5}" fill="#fff" opacity=".8" style="animation-delay:${i * 0.11}s"/>`;
  }
  const poly = SPTS.map(p => p.join(',')).join(' ');
  const lines = allLit ? SPTS.map((p, i) => { const q = SPTS[(i + 1) % 8]; return `<line class="sline" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`; }).join('') : '';
  const dots = SPTS.map((p, i) => `<circle class="sdot${allLit ? ' done' : ''}" data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="4.5"/>`).join('');
  const camel = (x, s) => `<g transform="translate(${x} 0) scale(${s})" fill="#05060c"><path d="M0 0q4-14 12-14q6 0 8 6q4-8 10-8q8 0 10 10l6-4q4 0 4 4l-6 10v10h-3v-10h-4v10h-3v-12h-22v12h-3v-12h-4v12h-3z" transform="translate(0 262)"/><circle cx="20" cy="240" r="3.5"/><path d="M16 244l8 0 2 10-12 0z"/></g>`;
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><linearGradient id="ns${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040820"/><stop offset=".7" stop-color="#14204a"/><stop offset="1" stop-color="#2a2a4a"/></linearGradient>
<radialGradient id="sg${id}"><stop offset="0" stop-color="#fffbe6"/><stop offset=".4" stop-color="#f6d87a" stop-opacity=".7"/><stop offset="1" stop-color="#f6d87a" stop-opacity="0"/></radialGradient>
<linearGradient id="sf${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#e8b84a"/></linearGradient>
<linearGradient id="sb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs>
<g class="bgart"><rect width="244" height="296" fill="url(#ns${id})"/>${bg}</g>
<g class="bstar"><polygon points="114,206 130,206 170,262 74,262" fill="url(#sb${id})"/><circle cx="122" cy="118" r="80" fill="url(#sg${id})"/><polygon points="${poly}" fill="url(#sf${id})"/></g>
<g class="slines">${lines}</g>${dots}
<g class="bgart"><path d="M0 250q50-14 100-6t144-10v62H0z" fill="#1a1626"/>
<g fill="#0a0912"><rect x="150" y="232" width="14" height="14"/><path d="M168 246v-16q8-10 16 0v16z"/><rect x="186" y="236" width="10" height="10"/><rect x="198" y="228" width="12" height="18"/><path d="M212 246v-12q6-8 12 0v12z"/><rect x="157" y="222" width="2" height="10"/></g>
<path d="M0 270q60-12 122-4t122-4v34H0z" fill="#241d30"/></g>
<g class="kings">${camel(0, 1)}${camel(34, 0.92)}${camel(64, 0.86)}</g></svg>`;
}

export function init(ctx) {
  const { gsap, audio } = ctx;
  const svg = ctx.scene.querySelector('svg'), lg = svg.querySelector('.slines'), dots = ctx.$$('.sdot', svg);
  let cur = 0, nxt = 1, down = false;
  dots[0].classList.add('done'); dots[1].classList.add('next');

  const toSvg = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };

  function connect() {
    if (nxt > 8) return;
    const a = SPTS[cur], b = SPTS[nxt % 8];
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('class', 'sline');
    ['x1', 'x2'].forEach(k => l.setAttribute(k, a[0])); ['y1', 'y2'].forEach(k => l.setAttribute(k, a[1]));
    lg.appendChild(l);
    gsap.to(l, { attr: { x2: b[0], y2: b[1] }, duration: 0.22, ease: 'power1.out' });
    audio.bell(KINGS[(nxt - 1) % 8]);
    dots[nxt % 8].classList.remove('next');
    cur = nxt % 8; dots[cur].classList.add('done');
    const r = dots[cur].getBoundingClientRect(); ctx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 10);
    nxt++;
    if (nxt > 8) { gsap.delayedCall(0.35, ctx.complete); return; }
    dots[nxt % 8].classList.add('next');
  }

  const tryHit = e => {
    if (ctx.done || nxt > 8) return;
    const p = toSvg(e), t = SPTS[nxt % 8];
    if (Math.hypot(p.x - t[0], p.y - t[1]) < 26) connect();
  };
  svg.addEventListener('pointerdown', e => {
    e.preventDefault(); audio.unlock(); down = true;
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    tryHit(e);
  });
  svg.addEventListener('pointermove', e => { if (down) tryHit(e); });
  ['pointerup', 'pointercancel'].forEach(ev => svg.addEventListener(ev, () => { down = false; }));

  ctx.fallback('or tap here to draw it', () => {
    const tl = gsap.timeline();
    for (let i = nxt; i <= 8; i++) tl.call(connect, null, (i - nxt) * 0.26);
  });
}

export function reveal(ctx) {
  const { gsap, audio } = ctx;
  const tl = gsap.timeline();
  tl.call(() => {
    ctx.scene.classList.add('lit');
    audio.playTune(tune, { start: 0.2, isLong: i => i % 4 === 3, long: 0.6 });
    audio.choir();
    ctx.sparkleAt(ctx.win, 70);
  }, null, 0);
  tl.to({}, { duration: 0.01 }, 4.2);
  return tl;
}
