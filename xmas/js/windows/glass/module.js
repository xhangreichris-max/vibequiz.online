// Stained-glass window: tap panes to light them; each pane plays the next note of Silent Night. Verse: John 1:5.
import { VERSES } from '../../verses.js';

const V = VERSES.john1_5;
export const id = 'glass';
export const label = 'Stained glass';
export const type = 'glass';
export const winClass = 'glass';
export const shutters = false;
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ THE TRUE LIGHT ✦';
export const msg = 'May the light of Christmas fill every corner of your year. Thank you for being a light in mine.';
export const plain = 'May the light of Christmas fill every corner of your year. Thank you for being a light in mine.';
// Silent Night (Gruber, 1818, public domain)
export const tune = [392, 440, 392, 329.6, 392, 440, 392, 329.6, 587.3, 587.3, 493.9, 523.3, 523.3, 392, 440, 440, 523.3, 493.9, 440, 392, 440, 392, 329.6, 440, 440, 523.3, 493.9, 440, 392, 440, 392, 329.6, 587.3, 587.3, 698.5, 587.3, 493.9, 523.3, 659.3, 523.3, 392, 329.6, 392, 349.2, 293.7, 261.6];
export const hint = '<b>Tap the glass</b> to let the light in ✨ — each pane plays a note';
export const after = '<i class="after">“Silent night, holy night…”</i>';

// Painted background: only the dark backing is "bgart"; the painting glows through the code-drawn panes.
export const bg = { lightAt: 0.6, lightDur: 2.6, parallax: 6, sky: false };   // sky: false = not a night scene, the fireworks use the night hill town
export const sfx = ['glass'];

const C = { b: '#1f4fa8', r: '#b3202a', g: '#1f7a4a', y: '#e3b341', p: '#6a3d9a', a: '#d9822b', s: '#7fb6e6' };

export function scene(id = 'g', allLit = false) {
  const pane = (d, c) => `<path class="pane${allLit ? ' on' : ''}" d="${d}" fill="${C[c]}" stroke="#1a1410" stroke-width="3" stroke-linejoin="round"/>`;
  let h = '';
  const cx = 122, cy = 74, r1 = 17, r2 = 50, cols = ['b', 'r', 'g', 'p', 'b', 'r', 'g', 'a'];
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2 - Math.PI / 2, a1 = ((k + 1) / 8) * Math.PI * 2 - Math.PI / 2;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    h += pane(`M${p(r1, a0)} L${p(r2, a0)} A${r2} ${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1} ${r1} 0 0 0 ${p(r1, a0)} Z`, cols[k]);
  }
  h += pane('M122 58l4 11 12 1-9 8 3 12-10-6-10 6 3-12-9-8 12-1z', 'y');
  h += pane('M8 128 L8 112 Q40 60 70 40 L70 128 Z', 's');
  h += pane('M236 128 L236 112 Q204 60 174 40 L174 128 Z', 's');
  const side = (x0, flip) => {
    const rows = ['b', 'r', 'g', 'p'];
    for (let r = 0; r < 4; r++) {
      const y = 134 + r * 40, x1 = x0 + 72, c1 = rows[r], c2 = rows[(r + 2) % 4];
      if ((r + flip) % 2) { h += pane(`M${x0} ${y} L${x1} ${y} L${x0} ${y + 38} Z`, c1); h += pane(`M${x1} ${y} L${x1} ${y + 38} L${x0} ${y + 38} Z`, c2); }
      else { h += pane(`M${x0} ${y} L${x1} ${y} L${x1} ${y + 38} Z`, c1); h += pane(`M${x0} ${y} L${x1} ${y + 38} L${x0} ${y + 38} Z`, c2); }
    }
  };
  side(6, 0); side(166, 1);
  h += pane('M84 134 L160 134 L160 162 L84 162 Z', 'a');
  h += pane('M84 166 L160 166 L160 220 L84 220 Z', 'b');
  h += `<circle class="pane${allLit ? ' on' : ''}" cx="122" cy="193" r="22" fill="${C.y}" stroke="#1a1410" stroke-width="3"/>`;
  h += pane('M90 224 L154 224 L146 252 L98 252 Z', 'a');
  h += pane('M84 256 L160 256 L160 292 L84 292 Z', 'r');
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><clipPath id="ar${id}"><path d="M0 296V122A122 122 0 0 1 244 122V296Z"/></clipPath><radialGradient id="hl${id}"><stop offset="0" stop-color="#fff8d8" stop-opacity=".9"/><stop offset="1" stop-color="#fff8d8" stop-opacity="0"/></radialGradient></defs>
<g clip-path="url(#ar${id})"><rect class="bgart" width="244" height="296" fill="#1a1410"/>${h}
<path d="M0 130H244M80 130V296M164 130V296" stroke="#1a1410" stroke-width="6" pointer-events="none"/>
<circle cx="122" cy="74" r="52" fill="none" stroke="#1a1410" stroke-width="6" pointer-events="none"/>
<circle class="glow" cx="122" cy="193" r="40" fill="url(#hl${id})" pointer-events="none"/></g></svg>`;
}

let panes = [], noteI = 0;

export function init(ctx) {
  panes = ctx.$$('.pane', ctx.scene); noteI = 0;
  let lit = 0;
  const light = q => { if (q.classList.contains('on')) return false; q.classList.add('on'); lit++; return true; };
  panes.forEach(p => p.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (ctx.done) return;
    ctx.audio.unlock();
    const got = light(p);
    const off = panes.filter(q => !q.classList.contains('on'));
    if (off.length) light(off[Math.floor(Math.random() * off.length)]);
    if (got) {
      ctx.audio.bell(tune[noteI % tune.length]); noteI++;
      const r = p.getBoundingClientRect(); ctx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 8);
    }
    if (lit / panes.length >= 0.7) ctx.complete();
  }));
  ctx.fallback('or tap here to let the light in', () => ctx.complete());
}

export function reveal(ctx) {
  const { gsap, audio, $ } = ctx;
  const off = panes.filter(p => !p.classList.contains('on'));
  const tl = gsap.timeline();
  off.forEach((p, i) => tl.call(() => p.classList.add('on'), null, i * 0.07));
  tl.call(() => {
    const rest = tune.slice(noteI % tune.length).slice(0, 24);
    audio.playTune(rest, { start: 0, isLong: i => i % 4 === 3, long: 0.62 });
  }, null, 0);
  const t1 = off.length * 0.07 + 0.3;
  tl.call(() => { ctx.scene.classList.add('lit'); $('#gcast').classList.add('on'); audio.choir(); ctx.sounds.play('glass'); ctx.sparkleAt(ctx.win, 50); }, null, t1);
  tl.fromTo('#sweep', { x: 0, xPercent: -120 }, { x: 0, xPercent: 120, duration: 2.4, ease: 'sine.inOut' }, t1);
  tl.to({}, { duration: 0.01 }, off.length * 0.07 + 2.6);
  return tl;
}
