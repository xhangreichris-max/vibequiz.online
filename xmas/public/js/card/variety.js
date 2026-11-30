// variety.js: the variety engine. Picks a card "recipe" from a seed (see references/variety-engine.md).
// Same names + window + variant → same card on every device.
//
// IMPORTANT after launch: only ever ADD items at the END of a list, and never change the order
// of the r() calls in recipe(). Otherwise old links would show a different card.
// Hero + region are NOT seeded: the sender's device picks them once and stores them in the link (payload v2).

import { hash, rng, pick, weighted } from '../core/seed.js';

/** Each palette lists the layers it allows, so every combination looks good. */
export const PALETTES = [
  { id: 'burgundy-gold', ink: '#3a1a10', accent: '#b8862a', accent2: '#f3cf72', rib: ['#3a0404', '#8e1414', '#c0302e'], paper: '#f6efe0', leaf: '#1d4a2a', berry: '#b3121a', bauble: '#c9a24a',
    allow: { ribbons: ['velvet', 'satin'], florals: ['pine-berries', 'holly', 'baubles', 'cedar-cones'], papers: ['linen', 'cotton', 'watercolor'], borders: ['double-foil', 'deckled', 'none'] } },
  { id: 'plaid-red-green', ink: '#2a1a10', accent: '#b8862a', accent2: '#f3cf72', rib: ['#4a0606', '#b3191a', '#d9393a'], paper: '#f4ecd8', leaf: '#0f3a24', berry: '#c0181f', bauble: '#b3191a',
    allow: { ribbons: ['tartan', 'velvet'], florals: ['pine-berries', 'holly', 'cedar-cones', 'baubles'], papers: ['linen', 'kraft', 'cotton'], borders: ['double-foil', 'none', 'deckled'] } },
  { id: 'emerald-velvet', ink: '#14301f', accent: '#b8862a', accent2: '#f0d27a', rib: ['#0c2e1a', '#1a5232', '#2f7a4a'], paper: '#f5efe2', leaf: '#1a5232', berry: '#b3121a', bauble: '#d4a640',
    allow: { ribbons: ['velvet', 'satin'], florals: ['pine-berries', 'mistletoe', 'baubles', 'poinsettia'], papers: ['linen', 'cotton'], borders: ['double-foil', 'lace'] } },
  { id: 'midnight-silver', ink: '#1c2540', accent: '#8f9bb3', accent2: '#eef2f8', rib: ['#0c1430', '#1e2f60', '#3a4f8a'], paper: '#f3f4f6', leaf: '#2a4a3a', berry: '#9fb0cc', bauble: '#b9c3d6',
    allow: { ribbons: ['satin', 'velvet'], florals: ['cedar-cones', 'mistletoe', 'baubles'], papers: ['cotton', 'watercolor', 'linen'], borders: ['double-foil', 'lace', 'none'] } },
  { id: 'cream-gold', ink: '#3a2a1c', accent: '#b8862a', accent2: '#f3dfb0', rib: ['#a07a3a', '#d9b870', '#f3dfb0'], paper: '#faf5ea', leaf: '#3a5a3a', berry: '#a8161c', bauble: '#d9b870',
    allow: { ribbons: ['satin', 'burlap'], florals: ['cedar-cones', 'mistletoe', 'holly', 'pine-berries'], papers: ['cotton', 'linen', 'watercolor'], borders: ['none', 'double-foil', 'deckled'] } },
  { id: 'kerala-white-gold', ink: '#3a2a10', accent: '#b8862a', accent2: '#f6e3a8', rib: ['#b8955a', '#e8cf8a', '#fff6dc'], paper: '#fdfbf4', leaf: '#2f6a3a', berry: '#c0181f', bauble: '#e3c070',
    allow: { ribbons: ['satin'], florals: ['poinsettia', 'baubles', 'mistletoe'], papers: ['cotton', 'linen'], borders: ['double-foil', 'lace'] } },
  { id: 'ne-pine-blue', ink: '#14243a', accent: '#b8903a', accent2: '#f0d48a', rib: ['#0c2440', '#1d4a6a', '#2f6a8a'], paper: '#f2efe6', leaf: '#1d4a3a', berry: '#b3121a', bauble: '#2f6a8a',
    allow: { ribbons: ['velvet', 'tartan', 'burlap'], florals: ['pine-berries', 'cedar-cones', 'holly'], papers: ['linen', 'kraft', 'watercolor'], borders: ['deckled', 'none', 'double-foil'] } },
  { id: 'rose-gold', ink: '#4a2430', accent: '#b9826e', accent2: '#f6d6c4', rib: ['#7a2e3e', '#c76a7a', '#e8a0a8'], paper: '#fcf4f0', leaf: '#3a5a46', berry: '#c94a5a', bauble: '#e3b4a0',
    allow: { ribbons: ['satin', 'velvet'], florals: ['poinsettia', 'baubles', 'mistletoe', 'holly'], papers: ['cotton', 'watercolor'], borders: ['lace', 'double-foil', 'none'] } },
];

export const LAYOUTS = ['side-ribbon', 'top-garland', 'hero-panel'];
export const FLORALS = ['pine-berries', 'holly', 'baubles', 'cedar-cones', 'mistletoe', 'poinsettia'];
export const RIBBONS = ['velvet', 'satin', 'tartan', 'burlap'];
export const SEALS = ['tree', 'star', 'dove', 'bell', 'candle', 'holly', 'cross', 'monogram'];
/** Only fonts we already self-host. Cormorant comes later as an optional pair. */
export const TYPE_PAIRS = [
  { id: 'pinyon-fell', greet: 'script' },
  { id: 'cinzel-fell', greet: 'caps' },
  { id: 'fell-cinzel', greet: 'fell' },
];
export const GREET_FX = ['goldfoil', 'letterpress', 'emboss'];
export const PAPERS = ['linen', 'watercolor', 'kraft', 'cotton'];
export const BORDERS = ['double-foil', 'deckled', 'lace', 'none'];
export const AMBIENT = ['snow', 'golddust', 'bokeh', 'sparkle'];
export const RARITY = [{ k: 'common', w: 89 }, { k: 'rare', w: 10 }, { k: 'legendary', w: 1 }];

const norm = s => String(s || '').trim().toLowerCase();

/** The card recipe. hero = manifest id chosen by the sender (or null). */
/** Design seed from names + window + variant. A v2 link may carry its own seed instead (see payload.js). */
export const designSeed = (to, from, windowId, variant = 0) => hash(`${norm(to)}|${norm(from)}|${windowId}|${variant | 0}`);

export function recipe(to, from, windowId, variant = 0, { hero = null, region = 'global', seed: fixedSeed = null } = {}) {
  const seed = Number.isInteger(fixedSeed) ? fixedSeed >>> 0 : designSeed(to, from, windowId, variant);
  const r = rng(seed);
  // ---- order of r() calls is frozen (append new picks at the end only) ----
  const palette = pick(r, PALETTES);
  const layout = pick(r, LAYOUTS);
  const florals = pick(r, palette.allow.florals);
  const ribbon = pick(r, palette.allow.ribbons);
  const seal = pick(r, SEALS);
  const type = pick(r, TYPE_PAIRS);
  let greetFx = pick(r, GREET_FX);
  const paper = pick(r, palette.allow.papers);
  const border = pick(r, palette.allow.borders);
  const ambient = pick(r, AMBIENT);
  const rarity = weighted(r, RARITY).k;
  const decor = Math.floor(r() * 4294967296) >>> 0;   // sub-seed for positions (ambient, deckle)
  // readability rules (no extra r() calls): gold foil vanishes on kraft paper
  if (paper === 'kraft' && greetFx === 'goldfoil') greetFx = 'letterpress';
  return {
    seed, variant: variant | 0, windowId, region, hero,
    palette, layout, florals, ribbon, seal, type, greetFx, paper, border, ambient, rarity, decor,
    monogram: (String(from || '').trim().charAt(0) || '✦').toUpperCase(),
  };
}

/** Short summary for the lab pages. */
export const describe = rc =>
  [rc.palette.id, rc.layout, rc.ribbon, rc.florals, `seal:${rc.seal}`, rc.type.id, rc.greetFx, rc.paper, rc.border, rc.ambient, rc.rarity].join(' · ');

// ---------------- hero library (manifest) ----------------

let manifestP = null;
export function loadManifest() {
  if (!manifestP) {
    manifestP = fetch(new URL('../../assets/art/manifest.json', import.meta.url))
      .then(r => (r.ok ? r.json() : []))
      .catch(() => []);
  }
  return manifestP;
}

/** Which hero set each window uses. For now every window's card uses the photoreal church set.
 *  Later: give a window its own set, e.g. HERO_SET.stable = 'stable'. */
export const HERO_SET = { default: 'church' };

export function heroPool(manifest, windowId) {
  const set = HERO_SET[windowId] || HERO_SET.default;
  return (manifest || []).filter(e => e.group === 'hero' && e.window === set);
}

export const heroEntry = (manifest, id) => (manifest || []).find(e => e.id === id) || null;

/** Sender's device: India time zone → "india", else "global". Stored in the link, never re-guessed. */
export function detectRegion() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return /^Asia\/(Kolkata|Calcutta)$/.test(tz) ? 'india' : 'global';
  } catch (e) { return 'global'; }
}

/** Sender's device: pick a hero once (3 in 4 from the sender's own region when available). */
export function chooseHero(manifest, windowId, region, r = Math.random) {
  const pool = heroPool(manifest, windowId);
  if (!pool.length) return null;
  const own = pool.filter(e => e.region === region);
  const from = own.length && r() < 0.75 ? own : pool;
  return from[Math.floor(r() * from.length)];
}
