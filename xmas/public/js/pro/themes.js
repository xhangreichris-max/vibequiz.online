// themes.js: Pro card art. Loads art/themes/themes.json and, lazily, the images per theme:
// only the chosen theme + the envelope at first; other themes on demand (loadTheme(id)).

const ROOT = new URL('../../', import.meta.url);   // = public/
const url = p => new URL(p, ROOT).href;

export const THEME_IDS = ['velvet', 'goldnight', 'snowy', 'kraft', 'nativity'];
export const DEFAULT_THEME = 'velvet';

/**
 * Per-theme layout. dark = intro background; the rest is the MEASURED SAFE ZONE (lab/pro-safe.html, solved
 * with lab/pro-solve.html): every text box has 0 px overlap with the corner + frame art (alpha > 40, all tilts
 * and sway) and the busy parts of the background, tested with long names ("Christopher Shangrei" /
 * "Chris & Family", 160-character message) AND short names ("Jake" / "Emma": full-size, tallest text),
 * at 720, 540 and 480 px wide. Gap rule: the MERRY and Christmas ink boxes never intersect.
 *   lay: text rows (share of H)   cy: photo-circle centre   fwMax: frame width cap (share of W)
 *   corner: corner art width (share of W, default 0.46)   safe: max text widths (share of W)
 * Re-run lab/pro-safe.html after changing any art or any value here.
 */
export const EXTRA = {
  velvet: { dark: '#5a1210', corner: 0.373, fwMax: 0.745,
    lay: { kick: 0.086, name: 0.112, merry: 0.587, xmas: 0.637, flour: 0.726, msg: 0.758, sig: 0.86 }, safe: { msg: 0.56, sig: 0.29 } },
  goldnight: { dark: '#0d1a3e', corner: 0.373, cy: 0.385, fwMax: 0.758,
    lay: { kick: 0.071, name: 0.097, merry: 0.586, xmas: 0.636, flour: 0.726, msg: 0.758, sig: 0.88 }, safe: { name: 0.64, msg: 0.60, sig: 0.28 } },
  snowy: { dark: '#2b4560', corner: 0.414, cy: 0.365, fwMax: 0.611,
    lay: { kick: 0.101, name: 0.127, merry: 0.5355, xmas: 0.585, flour: 0.676, msg: 0.711, sig: 0.81 }, safe: { kick: 0.37, name: 0.41, msg: 0.53, sig: 0.32 } },
  kraft: { dark: '#4a2c14', corner: 0.38, cy: 0.405, fwMax: 0.567,
    lay: { kick: 0.151, name: 0.177, merry: 0.576, xmas: 0.626, flour: 0.721, msg: 0.753, sig: 0.85 }, safe: { kick: 0.34, name: 0.44, msg: 0.48, sig: 0.35 } },
  nativity: { dark: '#4a3410', cy: 0.35, fwMax: 0.487, glow: 1,
    lay: { kick: 0.136, name: 0.152, merry: 0.4895, xmas: 0.5395, flour: 0.615, msg: 0.641, sig: 0.714 }, safe: { name: 0.62, sig: 0.56 } },
};

export function loadImage(src, { cors = false } = {}) {
  return new Promise(res => {
    const i = new Image();
    if (cors) i.crossOrigin = 'anonymous';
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
