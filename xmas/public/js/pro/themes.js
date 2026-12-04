// themes.js: Pro card art. Loads art/themes/themes.json and, lazily, the images per theme:
// only the chosen theme + the envelope at first; other themes on demand (loadTheme(id)).

const ROOT = new URL('../../', import.meta.url);   // = public/
const url = p => new URL(p, ROOT).href;

export const THEME_IDS = ['velvet', 'goldnight', 'snowy', 'kraft', 'nativity'];
export const DEFAULT_THEME = 'velvet';

/** Per-theme tweaks from the approved demo: intro background colour + nativity's layout. */
export const EXTRA = {
  velvet: { dark: '#5a1210' },
  goldnight: { dark: '#0d1a3e' },
  snowy: { dark: '#2b4560', safe: { kick: 0.5 } },
  // corner: corner art width as a share of W (default 0.46).
  // safe: max text widths (share of W) where the background itself has painted decoration near the text.
  kraft: { dark: '#4a2c14', corner: 0.38, safe: { name: 0.44, kick: 0.34, sig: 0.40 } },
  nativity: { dark: '#4a3410', cy: 0.35, fwMax: 0.72, glow: 1, lay: { name: 0.112, merry: 0.566, xmas: 0.604, flour: 0.69, msg: 0.716, sig: 0.80 } },
};

export function loadImage(src) {
  return new Promise(res => {
    const i = new Image();
    i.decoding = 'async';
    i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => res(i));
    i.onerror = () => res(null);
    i.src = src;
  });
}

let jsonP = null;
export const themesJson = () => (jsonP ||= fetch(url('art/themes/themes.json')).then(r => r.json()));

const cache = new Map();
/** → { key, name, bg, fr, co, frame:{cx,cy,d}, colors, goldShadow, extra } */
export function loadTheme(id) {
  if (!THEME_IDS.includes(id)) id = DEFAULT_THEME;
  if (!cache.has(id)) {
    cache.set(id, (async () => {
      const [tj, bg, fr, co] = await Promise.all([
        themesJson(), ...['bg', 'frame', 'corner'].map(n => loadImage(url(`art/themes/${id}/${n}.webp`))),
      ]);
      return { key: id, bg, fr, co, ...tj[id], extra: EXTRA[id] };
    })());
  }
  return cache.get(id);
}

let envP = null;
/** → { closed, seal, liner, seal:{...} as sealC, flapTip } */
export function loadEnvelope() {
  return (envP ||= (async () => {
    const [tj, closed, seal, liner] = await Promise.all([
      themesJson(), ...['closed', 'seal', 'liner'].map(n => loadImage(url(`art/envelope/${n}.webp`))),
    ]);
    return { closed, seal, liner, sealC: tj.envelope.seal, flapTip: tj.envelope.flapTip };
  })());
}

// ---------- default photo reel: the church paintings ----------

let manP = null;
const manifest = () => (manP ||= fetch(url('assets/art/manifest.json')).then(r => (r.ok ? r.json() : [])).catch(() => []));

/** Seeded pick of n church paintings. Returns an array of promises (the first one loads first). */
export async function churchPhotos(seed, n = 3) {
  const pool = (await manifest()).filter(e => e.group === 'hero' && e.window === 'church');
  let a = seed >>> 0;
  const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const list = pool.slice();
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list.slice(0, n).map(e => e.file);
}
