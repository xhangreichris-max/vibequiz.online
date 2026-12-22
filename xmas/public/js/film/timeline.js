// timeline.js: the film's clock and easing (pure functions, no DOM, no Math.random).
// Port of the approved reference (xmas/_ref/film-reference/index.html). Every frame is a function of tr
// (0..30 s); t = ST(tr) is the "story time" that pauses for GAP seconds while the memories play.

export const W = 720, H = 1280, GAP = 8.0, DUR = 30;
/** Longest name the film shows (the same as a Pro link's names, payload.js PRO_MAX_NAME). */
export const NAME_MAX = 24;
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, s, d) => cl((t - s) / d);
export const io = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const oc = x => 1 - Math.pow(1 - cl(x), 3);
export const ic = x => cl(x) ** 2;
// ease-out-back: overshoots above 1 but never below 0; at x = 0 the formula gives -6.7e-15 by rounding, and a negative
// radius makes ctx.arc() throw (the train style's ticket punch, kits.js), so it is clamped at 0
export const sOut = x => { x = cl(x); const c1 = 1.7, c3 = c1 + 1; return Math.max(0, 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)); };
export const spring = x => { x = cl(x); return 1 - Math.exp(-6 * x) * Math.cos(10 * x); };
export const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
export const ST = t => t < 10.7 ? t : Math.max(10.7, t - GAP);

/** The memories "orbit" runs 6.7..18.6 s (raw r = 0..1). Each photo k sits at its own orbit spot puOf(st, k, n); the
 *  orbit HOLDS on every photo (the camera stays on it, see focusAt) and makes a quick move to the next one:
 *    r 0..P            approach the first photo
 *    hs[k]..he[k]      hold photo k (≈1.5 s each with 6 photos)
 *    he[k]..hs[k+1]    move to the next photo (≈0.3 s, under the style's whip transition)
 *    E..1              the pull back to the whole picture
 *  orbAt(tr, st, n) = the orbit at time tr; orbToT(o, st, n) = the first time the orbit reaches o. Everything (photo
 *  positions, captions, hits, sounds) is driven by these two, so it all stays in step. */
const MP = { P: .05, M: .025, E: .94 }, PLANS = {};
export function memPlan(st, n) {
  n = Math.max(1, n | 0); const key = st + '|' + n; if (PLANS[key]) return PLANS[key];
  const A = Array.from({ length: n }, (_, k) => puOf(st, k, n)), Hd = (MP.E - MP.P - (n - 1) * MP.M) / n;
  const hs = A.map((_, k) => MP.P + k * (Hd + MP.M)), he = hs.map(x => x + Hd);
  return (PLANS[key] = { A, hs, he, n, hold: Hd * 11.9 });
}
export function orbAt(tr, st = '', n = 1) {
  const r = prog(tr, 6.7, 11.9), { A, hs, he } = memPlan(st, n), L = A.length - 1;
  if (r <= MP.P) return lerp(0, A[0], io(r / MP.P));
  for (let k = 0; k <= L; k++) {
    if (r <= he[k]) return A[k];
    if (k < L && r < hs[k + 1]) return lerp(A[k], A[k + 1], io((r - he[k]) / (hs[k + 1] - he[k])));
  }
  return lerp(A[L], 1, (r - MP.E) / (1 - MP.E));
}
const ORBT = {};
export function orbToT(o, st = '', n = 1) {
  const key = st + '|' + n, T = ORBT[key] || (ORBT[key] = Array.from({ length: 1191 }, (_, i) => [orbAt(6.7 + i / 100, st, n), 6.7 + i / 100]));
  for (let i = 1; i < T.length; i++) if (T[i][0] >= o) return T[i][1];
  return 18.6;
}
/** The camera's focus during the memories: photo k (blending to k2 by f while it moves) with strength w (0 before the
 *  first approach and after the pull starts, 1 in between). */
export function focusAt(tr, st, n) {
  const r = prog(tr, 6.7, 11.9), { hs, he } = memPlan(st, n), L = hs.length - 1;
  const w = io(prog(tr, 6.9, .5)) * (1 - io((r - MP.E) / (1 - MP.E)));   // in once the first photo has popped up
  for (let k = 0; k <= L; k++) {
    if (r <= he[k]) return { k, k2: k, f: 0, w };
    if (k < L && r < hs[k + 1]) return { k, k2: k + 1, f: io((r - he[k]) / (hs[k + 1] - he[k])), w };
  }
  return { k: L, k2: L, f: 0, w };
}

/** Garland peg spacing and polaroid table spacing (they set where each photo sits on the orbit). */
export const SPc = 2.45, PSP = 2.7;
/** Orbit position of photo k of n in a style (the same as the style's own F.PU[k]). */
export function puOf(st, k, n) {
  const u = n > 1 ? k / (n - 1) : .5;
  if (st === 'tree') return lerp(.1, .92, u);
  if (st === 'garland') return (k * SPc + 1.3) / ((n - 1) * SPc + 2.6);
  if (st === 'polaroid') return (k * PSP + 1.6) / ((n - 1) * PSP + 3.2);
  if (st === 'carousel') return n > 1 ? .08 + .84 * u : .5;
  return n > 1 ? .06 + .8 * u : .5;
}
/** The standard orbit spot of photo k (most styles). */
export const puStd = (k, n) => n > 1 ? .06 + .8 * k / (n - 1) : .5;
/** Arrival time of each photo (transition, hit, counter, doodle, whoosh): shortly before its hold starts. */
export const TKs = (st, n) => Array.from({ length: n }, (_, k) => orbToT(Math.max(0, puOf(st, k, n) - .07), st, n));

/** Seeded PRNG for audio noise (so the MP4 soundtrack is the same every time). */
export function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
