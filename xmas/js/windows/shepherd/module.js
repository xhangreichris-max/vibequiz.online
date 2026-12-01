// Shepherds window: tap the clouds apart; angels appear (The First Noel). Verse: Luke 2:14.
import { VERSES } from '../../verses.js';

const V = VERSES.luke2_14;
export const id = 'shepherd';
export const label = 'Shepherds';
export const type = 'clouds';
export const winClass = 'sky';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ GLORY IN THE HIGHEST ✦';
export const msg = 'May the peace the angels sang about fill your home this Christmas and all through the new year.';
export const plain = 'May peace and joy fill your home this Christmas and all through the new year.';
// The First Noel (traditional English, public domain): 6 notes per cloud, the rest on reveal
export const tune = [329.6, 293.7, 261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 493.9, 440, 392, 440, 493.9, 523.3, 493.9, 440, 392, 440, 493.9, 523.3, 392, 349.2, 329.6];
export const hint = '<b>Tap the clouds</b> to part the sky ☁️';
export const after = '<i class="after">“The first Noel the angels did say…”</i>';

// Painted background: night sky, hillside, sheep and shepherds are "bgart".
// Clouds, angels and the golden glory stay code-drawn.
export const bg = { lightAt: 0.2, lightDur: 2.4, parallax: 8 };
export const sfx = [];

export function scene(id = 'h', allLit = false) {
  let st = '';
  for (let i = 0; i < 30; i++) st += `<circle class="${i % 3 ? '' : 'tw'}" cx="${(i * 59 + 11) % 244}" cy="${(i * 31 + 7) % 150}" r="${(i % 3) * 0.3 + 0.5}" fill="#fff" opacity=".8"/>`;
  const ang = (x, y, s, i) => `<g class="ang${allLit ? ' show' : ''}" data-a="${i}" transform="translate(${x} ${y}) scale(${s})"><circle r="28" fill="#fff3c4" opacity=".25"/><ellipse cx="-14" cy="2" rx="13" ry="6" fill="#fff6d6" transform="rotate(-30 -14 2)"/><ellipse cx="14" cy="2" rx="13" ry="6" fill="#fff6d6" transform="rotate(30 14 2)"/><circle cy="-10" r="5" fill="#fffbe8"/><ellipse cy="-17" rx="6" ry="1.8" fill="none" stroke="#ffd86a" stroke-width="1.4"/><path d="M-7 -4h14l6 26h-26z" fill="#fffbe8"/></g>`;
  const cloud = (x, y, i, dx) => `<g class="cloud" data-c="${i}" data-dx="${dx}"><g transform="translate(${x} ${y})"><circle cx="-26" cy="6" r="20" fill="#2b3456"/><circle cx="0" cy="-6" r="28" fill="#323c62"/><circle cx="28" cy="4" r="22" fill="#2b3456"/><circle cx="6" cy="14" r="22" fill="#283050"/><ellipse cx="0" cy="22" rx="56" ry="12" fill="#262e4c"/></g></g>`;
  const sheep = (x, y) => `<g transform="translate(${x} ${y})"><ellipse rx="10" ry="6.5" fill="#e9e4d8"/><circle cx="-10" cy="-2" r="3.6" fill="#1c1a22"/><rect x="-6" y="5" width="1.6" height="5" fill="#1c1a22"/><rect x="4" y="5" width="1.6" height="5" fill="#1c1a22"/></g>`;
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><linearGradient id="hs${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050a20"/><stop offset="1" stop-color="#1b2a55"/></linearGradient>
<radialGradient id="hg${id}" cx="50%" cy="20%" r="70%"><stop offset="0" stop-color="#fff6d6" stop-opacity=".95"/><stop offset=".45" stop-color="#f6d87a" stop-opacity=".45"/><stop offset="1" stop-color="#f6d87a" stop-opacity="0"/></radialGradient></defs>
<g class="bgart"><rect width="244" height="296" fill="url(#hs${id})"/>${st}</g>
<g class="glory"><rect width="244" height="296" fill="url(#hg${id})"/><g fill="#fff3c4" opacity=".22"><polygon points="122,40 20,200 50,200"/><polygon points="122,40 100,220 140,220"/><polygon points="122,40 200,200 230,200"/></g></g>
${ang(58, 82, 0.95, 0)}${ang(122, 58, 1.15, 1)}${ang(186, 82, 0.95, 2)}${ang(122, 120, 0.8, 3)}
${cloud(56, 84, 0, -160)}${cloud(186, 84, 2, 160)}${cloud(122, 56, 1, 0)}${cloud(122, 124, 3, 0)}
<g class="bgart"><path d="M0 214q70-40 140-26t104-8v116H0z" fill="#0f1d24"/><path d="M0 246q80-24 160-14t84 4v60H0z" fill="#132830"/>
${sheep(150, 228)}${sheep(176, 236)}${sheep(132, 246)}${sheep(200, 248)}${sheep(110, 232)}
<g fill="#05080c"><circle cx="46" cy="214" r="6"/><path d="M38 220h16l4 40h-24z"/><path d="M58 196q6-4 6 4v66h-2v-66q0-3-4 0z"/><circle cx="80" cy="222" r="5.5"/><path d="M73 228h14l3 34h-20z"/></g></g></svg>`;
}

let fi = 0;

export function init(ctx) {
  const { gsap, audio } = ctx;
  const clouds = ctx.$$('.cloud', ctx.scene);
  let gone = 0; fi = 0;

  const clear = c => {
    if (c.dataset.gone) return;
    c.dataset.gone = '1'; c.style.pointerEvents = 'none'; gone++;
    const dx = +c.dataset.dx;
    gsap.to(c, { x: dx, y: dx ? -20 : -160, autoAlpha: 0, duration: 1.6, ease: 'power1.in' });
    const a = ctx.scene.querySelector(`.ang[data-a="${c.dataset.c}"]`);
    gsap.delayedCall(0.4, () => a && a.classList.add('show'));
    ctx.sounds.play('whoosh');
    for (let i = 0; i < 6 && fi < tune.length; i++, fi++) audio.bell(tune[fi], i * 0.38);
    const r = c.getBoundingClientRect(); ctx.sparkle(r.left + r.width / 2, r.top + r.height / 2, 14);
    if (gone >= clouds.length) gsap.delayedCall(2.2, ctx.complete);
  };
  clouds.forEach(c => c.addEventListener('pointerdown', e => { e.preventDefault(); audio.unlock(); clear(c); }));

  ctx.fallback('or tap here to part the sky', () => {
    clouds.forEach((c, i) => gsap.delayedCall(i * 0.5, () => clear(c)));
  });
}

export function reveal(ctx) {
  const { gsap, audio } = ctx;
  const tl = gsap.timeline();
  tl.call(() => {
    ctx.scene.classList.add('lit'); ctx.scene.querySelector('svg').classList.add('lit');
    audio.choir(); ctx.sparkleAt(ctx.win, 70);
  }, null, 0.2);
  tl.call(() => { const rest = tune.slice(fi); if (rest.length) audio.playTune(rest.slice(0, 20)); }, null, 0.4);
  tl.to({}, { duration: 0.01 }, 4.2);
  return tl;
}
