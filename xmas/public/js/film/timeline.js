// timeline.js: the film's clock and easing (pure functions, no DOM, no Math.random).
// Port of the approved reference (xmas/_ref/film-reference/index.html). Every frame is a function of tr
// (0..30 s); t = ST(tr) is the "story time" that pauses for GAP seconds while the memories play.

export const W = 720, H = 1280, GAP = 8.0, DUR = 30;
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, s, d) => cl((t - s) / d);
export const io = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const oc = x => 1 - Math.pow(1 - cl(x), 3);
export const ic = x => cl(x) ** 2;
export const sOut = x => { x = cl(x); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const spring = x => { x = cl(x); return 1 - Math.exp(-6 * x) * Math.cos(10 * x); };
export const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
export const ST = t => t < 10.7 ? t : Math.max(10.7, t - GAP);

/** The memories "orbit" runs 6.7..18.6 s. orbToT(o) = the time the orbit reaches o (0..1). */
const ORBT = [];
export function orbToT(o) {
  if (!ORBT.length) for (let i = 0; i <= 400; i++) { const tr = 6.7 + i / 400 * 11.9, oL = prog(tr, 6.7, 11.9); ORBT.push([lerp(oL, io(oL), .35), tr]); }
  for (let i = 1; i < ORBT.length; i++) if (ORBT[i][0] >= o) return ORBT[i][1];
  return 18.6;
}
export const orbAt = tr => { const oL = prog(tr, 6.7, 11.9); return lerp(oL, io(oL), .35); };

/** Garland peg spacing and polaroid table spacing (they set where each photo sits on the orbit). */
export const SPc = 2.45, PSP = 2.7;
/** Orbit position of photo k of n in a style. */
export function puOf(st, k, n) {
  const u = n > 1 ? k / (n - 1) : .5;
  if (st === 'tree') return lerp(.1, .92, u);
  if (st === 'garland') return (k * SPc + 1.3) / ((n - 1) * SPc + 2.6);
  if (st === 'polaroid') return (k * PSP + 1.6) / ((n - 1) * PSP + 3.2);
  return n > 1 ? .06 + .8 * u : .5;
}
/** The standard orbit spot of photo k (most styles). */
export const puStd = (k, n) => n > 1 ? .06 + .8 * k / (n - 1) : .5;
/** Arrival time of each photo (transition, hit, counter, doodle, whoosh). */
export const TKs = (st, n) => Array.from({ length: n }, (_, k) => orbToT(Math.max(0, puOf(st, k, n) - .07)));

/** Seeded PRNG for audio noise (so the MP4 soundtrack is the same every time). */
export function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
