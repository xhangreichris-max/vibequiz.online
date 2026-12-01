// Candle window: press and hold the wick; the flame grows; lanterns and travellers appear (O Come All Ye Faithful). Verse: John 8:12.
import { VERSES } from '../../verses.js';

const V = VERSES.john8_12;
export const id = 'candle';
export const label = 'Candle';
export const type = 'candle';
export const winClass = 'cnd';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ A LIGHT IN THE WINDOW ✦';
export const msg = 'We have left a light on for you. Wherever this Christmas finds you, there is always a warm place for you here.';
export const plain = 'We have left a light on for you. Wherever this Christmas finds you, there is always a warm place for you here.';
// O Come, All Ye Faithful (18th century, public domain)
export const tune = [392, 392, 293.7, 392, 440, 293.7, 493.9, 440, 493.9, 523.3, 493.9, 440, 392, 392, 370, 329.6, 370, 392, 440, 493.9, 370, 329.6, 293.7];
export const hint = '<b>Press and hold</b> the wick to light the candle 🕯️';
export const after = '<i class="after">“O come, all ye faithful…”</i>';

// Painted background: the snowy lane outside and the dark wall under the sill are "bgart".
// Window bars, sill, candle, flame, lanterns and travellers stay code-drawn.
export const bg = { lightAt: 0.1, lightDur: 2.8, parallax: 8 };
export const sfx = ['match'];

export function scene(id = 'c', allLit = false) {
  let st = '';
  for (let i = 0; i < 24; i++) st += `<circle class="${i % 3 ? '' : 'tw'}" cx="${(i * 61 + 9) % 244}" cy="${(i * 29 + 5) % 90}" r="${(i % 3) * 0.3 + 0.5}" fill="#fff" opacity=".8"/>`;
  let lans = '';
  [[30, 196], [62, 186], [96, 178], [132, 172], [168, 166]].forEach((p, i) => {
    lans += `<circle class="lanG" cx="${p[0]}" cy="${p[1]}" r="9" fill="#ffd27a" style="transition-delay:${0.4 + i * 0.45}s"/><rect class="lan" x="${p[0] - 2.5}" y="${p[1] - 4}" width="5" height="7" rx="1" style="transition-delay:${0.4 + i * 0.45}s"/><rect x="${p[0] - 0.6}" y="${p[1] + 3}" width="1.2" height="10" fill="#1a1626"/>`;
  });
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><linearGradient id="cs${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#060b22"/><stop offset="1" stop-color="#22305e"/></linearGradient>
<radialGradient id="cw${id}" cx="50%" cy="58%" r="60%"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".75"/><stop offset=".5" stop-color="#ff9e3d" stop-opacity=".25"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient>
<radialGradient id="cf${id}" cx="50%" cy="70%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd24a"/><stop offset="1" stop-color="#ff7a1a"/></radialGradient></defs>
<g class="bgart"><rect width="244" height="215" fill="url(#cs${id})"/>${st}
<path d="M0 182q60-22 122-16t122 2v47H0z" fill="#dfe7f2"/><path d="M0 200q70-10 140-2t104 0v17H0z" fill="#eef3fa"/>
<path d="M20 214q40-22 90-34t134-18" stroke="#c9d4e4" stroke-width="10" fill="none" opacity=".6"/>
<rect x="0" y="226" width="244" height="70" fill="#1a110b"/></g>
${lans}
<g class="trav" fill="#0b0f1e"><g transform="translate(150 150)"><circle cx="6" cy="8" r="3.4"/><path d="M2 12h8l2 16h-12z"/><rect x="11" y="6" width="1.5" height="24"/>
<path d="M18 24q2-6 10-6h12q6 0 7 6l2 6h-3l-1-3h-17l-2 5h-3z"/><path d="M45 20l5-6 3 2-4 6z"/><circle cx="30" cy="12" r="3.2"/><path d="M26 16h8l2 8h-12z"/></g></g>
<g class="warm"><rect width="244" height="296" fill="url(#cw${id})"/></g>
<path d="M0 72H244M0 144H244M81 0V215M163 0V215" stroke="#3a2414" stroke-width="5"/>
<rect x="0" y="212" width="244" height="14" fill="#5a3a22"/>
<g class="warm"><ellipse cx="122" cy="232" rx="90" ry="22" fill="#ffcf6b" opacity=".25"/></g>
<ellipse cx="122" cy="222" rx="24" ry="5" fill="#b8913f"/><path d="M104 222q18 10 36 0l-4 -6h-28z" fill="#d4a94e"/>
<rect x="111" y="176" width="22" height="44" rx="3" fill="#f6efe0"/><path d="M111 180q4 3 0 8z" fill="#ebe1cc"/>
<rect x="121.2" y="168" width="1.6" height="9" fill="#2a2018"/>
<g class="cflame" style="--f:${allLit ? 1 : 0}"><g class="fl"><circle cx="122" cy="160" r="20" fill="#ffcf6b" opacity=".25"/><path d="M122 140q10 14 6 24q-2 6-6 6t-6-6q-4-10 6-24z" fill="url(#cf${id})"/><path d="M122 154q4 6 2 10q-1 3-2 3t-2-3q-2-4 2-10z" fill="#fff"/></g></g>
<circle class="ring" cx="122" cy="162" r="28" fill="none" stroke="#ffe08a" stroke-width="2.5" stroke-dasharray="176" stroke-dashoffset="176" transform="rotate(-90 122 162)" opacity="${allLit ? 0 : 0.9}"/>
<circle class="hit" cx="122" cy="180" r="46" fill="transparent"/></svg>`;
}

let svgEl = null;

export function init(ctx) {
  const { gsap, audio } = ctx;
  const svg = svgEl = ctx.scene.querySelector('svg');
  const fl = svg.querySelector('.cflame'), ring = svg.querySelector('.ring'), hit = svg.querySelector('.hit');
  let prog = 0, holding = false, milestone = 0;

  const start = e => {
    e.preventDefault();
    if (ctx.done) return;
    audio.unlock(); holding = true;
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    ctx.sounds.play('match');
  };
  hit.addEventListener('pointerdown', start);
  fl.addEventListener('pointerdown', start);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => svg.addEventListener(ev, () => { holding = false; }));

  // Per-frame: the flame grows while held (~1.9 s to full) and dies down when released.
  const tick = (time, deltaTime) => {
    const dt = Math.min(0.05, deltaTime / 1000);
    prog = holding ? Math.min(1, prog + dt / 1.9) : Math.max(0, prog - dt / 0.9);
    fl.style.setProperty('--f', prog < 0.02 ? 0 : (0.15 + prog * 0.85).toFixed(3));
    ring.setAttribute('stroke-dashoffset', (176 * (1 - prog)).toFixed(1));
    const m = Math.floor(prog * 4);
    if (holding && m > milestone) { audio.tone(392 * (1 + m * 0.25), 0, 0.5, 'sine', 0.05); milestone = m; }
    if (!holding) milestone = Math.floor(prog * 4);
    if (prog >= 1) { gsap.ticker.remove(tick); ring.style.opacity = 0; ctx.complete(); }
  };
  gsap.ticker.add(tick);

  ctx.fallback('or tap here to light it', () => { holding = true; });
}

export function reveal(ctx) {
  const { gsap, audio } = ctx;
  const tl = gsap.timeline();
  tl.call(() => {
    svgEl.classList.add('lit'); ctx.scene.classList.add('lit');
    audio.playTune(tune, { start: 0.3, step: 0.44, isLong: i => [6, 12, 22].includes(i) });
    audio.choir();
    ctx.sparkleAt(ctx.win, 60);
  }, null, 0);
  tl.to({}, { duration: 0.01 }, 4.6);
  return tl;
}
