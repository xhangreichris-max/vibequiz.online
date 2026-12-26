// cards.js: the card manifest (cards/cards.json) and the page background that follows the selected card.
// Adding a card = drop its image through tools/make_card.py (writes the files + one JSON entry). Nothing else.
export const CARDS_BASE = new URL('../cards/', import.meta.url);
let manifest = null;
const tw = new Map();

export async function loadCards() {
  if (!manifest) manifest = fetch(new URL('cards.json', CARDS_BASE)).then(r => r.json()).then(m => m.cards || []).catch(() => []);
  return manifest;
}
export const asset = p => new URL(p, CARDS_BASE).href;

/** the card's twinkle points [x, y, r, b] (0..1), cached; [] if missing */
export function twinkle(card) {
  if (!card || !card.twinkle) return Promise.resolve([]);
  if (!tw.has(card.id)) tw.set(card.id, fetch(asset(card.twinkle)).then(r => r.json()).catch(() => []));
  return tw.get(card.id);
}

/** CSS custom properties for a card's words (text block of the manifest) */
export function cardVars(card) {
  const t = card.text || {}, f = t.foil || ['#8a6526', '#f7e4a8', '#c79a4c', '#fff6d8', '#b98d43'];
  const stops = f.map((c, i) => `${c} ${Math.round(i / (f.length - 1) * 100)}%`).join(',');
  return {
    '--t1': t.t1 || '#f6e2ad', '--t2': t.t2 || '#e7c983', '--t3': t.t3 || '#f4ead2', '--emb': t.emb || '#3b2a0e',
    '--tsh': t.tsh || '0 2px 10px #000', '--scrim': t.scrim || 'linear-gradient(180deg,#000a,#0006 60%,transparent 85%)',
    '--foil': `linear-gradient(100deg,${stops})`, '--r1': f[0], '--r2': f[1], '--r3': f[2] || f[0],
  };
}

/** page background → the card's theme.bg → theme.bg2 (0.6 s crossfade) + the phone's browser bar colour */
let bgEl = null, bgKey = '';
export function applyTheme(card) {
  if (!card || !card.theme) return;
  const { bg, bg2 } = card.theme, key = bg + bg2;
  if (key === bgKey) return; bgKey = key;
  if (!bgEl) { bgEl = document.createElement('div'); bgEl.className = 'ny-bg'; bgEl.setAttribute('aria-hidden', 'true'); document.body.prepend(bgEl); }
  const layer = document.createElement('i');
  layer.style.setProperty('--a', bg); layer.style.setProperty('--b', bg2); layer.style.opacity = '0';
  bgEl.append(layer);
  requestAnimationFrame(() => requestAnimationFrame(() => { layer.style.opacity = '1'; }));
  setTimeout(() => { while (bgEl.children.length > 1) bgEl.firstChild.remove(); }, 700);
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.append(meta); }
  meta.content = bg;
}

export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
