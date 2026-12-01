// Stable window: blow (mic) or wipe the frost; the star brightens, choir. Verse: Luke 2:11.
import { VERSES } from '../../verses.js';
import { frostInteraction, frostReveal } from '../../core/frost.js';

const V = VERSES.luke2_11;
export const id = 'stable';
export const label = 'Stable';
export const type = 'frost';
export const verse = V.lines;
export const ref = V.ref;
export const kicker = '✦ GOOD TIDINGS ✦';
export const msg = 'Wishing you a Christmas full of quiet wonder, warm light, and the peace that only He can give. So grateful for you this year.';
export const plain = 'Wishing you a Christmas full of quiet wonder, warm light and good people. So grateful for you this year.';
export const tune = null; // choir only
export const hint = '<b>Blow</b> on the glass 🌬️ or wipe the frost with your finger';
export const after = '<i class="after">“…and the star went before them…”</i>';
// Painted background: the whole SVG scene is "bgart" (replaced by bg.webp when present).
export const bg = { lightAt: 0.5, lightDur: 2.4, parallax: 10 };
export const sfx = ['frost'];

export function scene(id = 'a', allLit = false) {
  let stars = '';
  for (let i = 0; i < 34; i++) stars += `<circle class="${i % 3 ? '' : 'tw'}" cx="${(i * 53) % 244}" cy="${(i * 37) % 130}" r="${(i % 4) * 0.35 + 0.5}" fill="#fff" style="animation-delay:${i * 0.13}s"/>`;
  return `<svg viewBox="0 0 244 296" preserveAspectRatio="xMidYMid slice" class="${allLit ? 'lit' : ''}"><defs>
<linearGradient id="sk${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d24"/><stop offset="1" stop-color="#1e2f60"/></linearGradient>
<radialGradient id="st${id}"><stop offset="0" stop-color="#fff9e0"/><stop offset=".35" stop-color="#f6d87a" stop-opacity=".8"/><stop offset="1" stop-color="#f6d87a" stop-opacity="0"/></radialGradient>
<radialGradient id="gl${id}"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
<linearGradient id="bm${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs><g class="bgart">
<rect width="244" height="296" fill="url(#sk${id})"/>${stars}
<polygon class="beam" points="118,50 126,50 160,214 86,214" fill="url(#bm${id})"/>
<g class="starG"><circle cx="122" cy="46" r="34" fill="url(#st${id})"/><path d="M122 18l4 22 20 6-20 6-4 22-4-22-20-6 20-6z" fill="#fff6d6"/><path d="M122 34l2 10 10 2-10 2-2 10-2-10-10-2 10-2z" fill="#fff"/></g>
<path d="M0 240q60-26 122-14t122-6v76H0z" fill="#0c1430"/>
<path d="M-10 262q80-20 140-4t130-2v40H-10z" fill="#141d3c"/>
<g><polygon points="46,160 122,112 198,160" fill="#2a1a10"/><polygon points="46,160 122,112 198,160" fill="none" stroke="#e8eef6" stroke-width="4" stroke-linejoin="round" opacity=".85"/>
<rect x="56" y="158" width="8" height="78" fill="#2a1a10"/><rect x="180" y="158" width="8" height="78" fill="#2a1a10"/>
<rect x="64" y="160" width="116" height="76" fill="#120a06"/>
<circle class="glow" cx="122" cy="214" r="60" fill="url(#gl${id})"/>
<path d="M98 214l48 0-8 20-32 0z" fill="#3a2414"/><ellipse class="glow" cx="122" cy="212" rx="16" ry="5" fill="#fff1c4"/>
<g fill="#06040a"><circle cx="84" cy="186" r="9"/><path d="M70 236q2-38 14-44q12 6 14 44z"/><path d="M76 180q8-10 16 0l2 12-20 0z"/>
<circle cx="160" cy="176" r="9"/><path d="M146 236q0-46 14-50q14 4 14 50z"/><rect x="176" y="168" width="3" height="68"/>
<path d="M190 222q0-12 12-12h18q8 0 10 8l2 14h-6l-2-6h-24l-2 6h-6z"/><ellipse cx="38" cy="226" rx="16" ry="9"/><circle cx="24" cy="222" r="5"/></g></g>
<g fill="#fff" opacity=".7"><circle cx="20" cy="150" r="1.4"/><circle cx="220" cy="140" r="1.2"/><circle cx="200" cy="90" r="1"/><circle cx="40" cy="100" r="1.2"/></g></g></svg>`;
}

export function init(ctx) {
  frostInteraction(ctx, { label: ctx.card.to });
}

export function reveal(ctx) {
  return frostReveal(ctx, { tune });
}
