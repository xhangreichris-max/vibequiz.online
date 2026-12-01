// Cottage window: blow or wipe the frost; fire + tree lights come on, Deck the Halls. Verse: Luke 2:10.
import { VERSES } from '../../verses.js';
import { frostInteraction, frostReveal } from '../../core/frost.js';

const V = VERSES.luke2_10;
export const id = 'cottage';
export const label = 'Cottage';
export const type = 'frost';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ GOOD TIDINGS OF GREAT JOY ✦';
export const msg = 'Wishing you a warm fire, a full table and a house full of love this Christmas.';
export const plain = 'Wishing you a warm fire, a full table and a house full of love this Christmas.';
// Deck the Halls (Welsh traditional, public domain)
export const tune = [392, 349.2, 329.6, 293.7, 261.6, 293.7, 329.6, 261.6, 293.7, 329.6, 349.2, 293.7, 329.6, 293.7, 261.6, 246.9, 261.6];
export const hint = '<b>Blow</b> on the glass 🌬️ or wipe the frost with your finger';
export const after = '<i class="after">“…and the star went before them…”</i>';

// Painted background: the whole SVG scene is "bgart". The painting is the lit room (fire + tree lights on).
export const bg = { lightAt: 0.5, lightDur: 2.4, parallax: 10, sky: false };   // sky: false = not a night scene, the fireworks use the night hill town
export const sfx = ['frost'];

const BC =['#ffd34d', '#ff6b5b', '#7fd1ff', '#9cff8a'];

export function scene(id = 'k', allLit = false) {
  let b = '';
  [[150, 118], [170, 140], [140, 150], [160, 168], [184, 170], [134, 190], [156, 196], [178, 198], [200, 198], [146, 214], [192, 216]]
    .forEach((p, i) => { b += `<circle class="tbulb" cx="${p[0]}" cy="${p[1]}" r="3.4" style="--c:${BC[i % 4]};animation-delay:${i * 0.12}s;transition-delay:${i * 0.12}s"/>`; });
  let g = '';
  for (let i = 0; i < 10; i++) g += `<circle class="tbulb" cx="${12 + i * 24}" cy="${22 + Math.sin(i / 9 * Math.PI) * 12}" r="3" style="--c:${BC[(i + 1) % 4]};transition-delay:${1 + i * 0.1}s"/>`;
  return `<svg viewBox="0 0 244 296" class="${allLit ? 'lit' : ''}"><defs><radialGradient id="kg${id}" cx="28%" cy="80%" r="70%"><stop offset="0" stop-color="#ffb35c" stop-opacity=".7"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
<radialGradient id="kf${id}" cx="50%" cy="80%"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffb43a"/><stop offset="1" stop-color="#e2541c"/></radialGradient></defs><g class="bgart">
<rect width="244" height="296" fill="#2a1a12"/><rect width="244" height="296" fill="#6b4630" class="cotF"/>
<g class="cotF" fill="rgba(255,220,170,.12)">${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i % 8) * 32 + 10}" cy="${Math.floor(i / 8) * 40 + 50}" r="2.4"/>`).join('')}</g>
<rect class="cotF" width="244" height="296" fill="url(#kg${id})"/>
<path d="M0 6q122 34 244 0" stroke="#2d6a4f" stroke-width="5" fill="none"/>${g}
<rect x="0" y="246" width="244" height="50" fill="#3b2416"/>
<rect x="14" y="150" width="96" height="98" fill="#7b3a28"/><rect x="6" y="142" width="112" height="10" fill="#4a2a18"/><path d="M34 248v-46q0-20 28-20t28 20v46z" fill="#120a06"/>
<g class="cotF"><path d="M50 248q4-30 12-36q8 14 12 36z" fill="url(#kf${id})"/><path d="M44 248q6-18 10-22q4 10 6 22z" fill="#ffb43a"/><path d="M66 248q4-14 8-18q4 8 4 18z" fill="#ffcf6b"/></g>
<rect x="30" y="126" width="8" height="16" fill="#f6efe0"/><rect x="86" y="128" width="8" height="14" fill="#f6efe0"/>
<g class="cotF"><ellipse cx="34" cy="122" rx="3" ry="5" fill="#ffbe3d"/><ellipse cx="90" cy="124" rx="3" ry="5" fill="#ffbe3d"/></g>
<path d="M166 96l46 120h-92z" fill="#1e4a37"/><path d="M166 96l34 80h-68z" fill="#25593f"/><path d="M166 96l22 50h-44z" fill="#2d6a4f"/><rect x="160" y="216" width="12" height="30" fill="#4a2c18"/>
<path d="M166 84l3.5 9 9.5.4-7.5 6 2.7 9.3-8.2-5.4-8.2 5.4 2.7-9.3-7.5-6 9.5-.4z" fill="#ffd34d" class="cotF"/>${b}
<rect x="124" y="226" width="22" height="20" fill="#c8392c"/><rect x="133" y="226" width="4" height="20" fill="#ffd34d"/><rect x="188" y="230" width="20" height="16" fill="#2b6cb0"/><rect x="196" y="230" width="4" height="16" fill="#ffd34d"/></g></svg>`;
}

export function init(ctx) {
  frostInteraction(ctx, { label: ctx.card.to });
}

export function reveal(ctx) {
  return frostReveal(ctx, { tune, longs: [7, 16] });
}
