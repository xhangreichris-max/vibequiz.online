// seed.js: deterministic randomness (from references/variety-engine.md).
// Same input → same numbers, on every device.

/** FNV-1a 32-bit hash of a string. */
export function hash(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** mulberry32 PRNG: returns a function giving floats in [0, 1). */
export function rng(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

/** items: [{ w: weight, ... }] */
export function weighted(r, items) {
  const sum = items.reduce((a, i) => a + i.w, 0);
  let x = r() * sum;
  for (const i of items) { if ((x -= i.w) < 0) return i; }
  return items[0];
}
