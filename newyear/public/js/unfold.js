// unfold.js: the Cloth bundle "cloth unfold" reveal, as ONE timeline that the live card (card.js) and the exports
// (render.js: MP4 + teaser) both read, so they draw the same frames.
//
//   pose(t)         t = seconds since the reveal began → every moving part at that moment (see the return value)
//   clothPoint(...) where one point of a flap's cloth is at that moment (the WebGL mesh, cloth.js, uses it per vertex)
//   FLAPS           the four flaps: hinge edge, tip (where the four corners were tied, in the middle of the card)
//   U               the timings: the knot unties 0–0.8 s; the flaps peel top → right → bottom → left, 180 ms apart,
//                   1.1 s each; the cloth's shadow lifts and the card scales 0.97 → 1; the card opens at U.open
//
// How the cloth moves (a handkerchief bundle): the four corners were tied at the centre. Once the knot is undone each
// flap PEELS from its tip back towards its own edge: the cloth rolls over a cylinder (radius ~0.08–0.11 W, so ~30–45 px
// on a phone), the fold line is curved (the middle of the flap leads, the sides lag, with a slight travelling ripple),
// the turned-back part shows the fabric's back (a little darker) and rides on top with a soft sag, the free edges
// wave a little, the curl wobbles as it settles, then the whole flap drapes off the card edge and fades.
// Geometry: card fractions (x of W, y of H) for the layout; clothPoint works in card px.
// Without WebGL the flaps fall back to 3 hinged CSS strips per flap (pose().flaps, the earlier look).

export const U = { knot: 0.8, start: 0.75, stagger: 0.18, flap: 1.1, order: ['ft', 'flr', 'fb', 'fll'], lift: [1.95, 2.55], open: 2.55, total: 2.7, persp: 3.33 };
export const RM_FADE = 0.4;                                     // prefers-reduced-motion: the bundle just fades (s)
const N_SEG = 3, EXTRA = [0, 18, 32];                           // fallback strips: each turns a bit more than the one before

// ax: 'y' = a top/bottom flap (its edge is horizontal), 'x' = a side flap; h: the edge's coordinate, L: the tip's
// distance from the edge, sg: +1 the flap lies toward +axis from its edge
export const FLAPS = {
  ft: { ax: 'y', h: 0, L: 0.56, sg: 1, tip: [0.5, 0.56] },
  flr: { ax: 'x', h: 1, L: 0.58, sg: -1, tip: [0.42, 0.5] },
  fb: { ax: 'y', h: 1, L: 0.56, sg: -1, tip: [0.5, 0.44] },
  fll: { ax: 'x', h: 0, L: 0.58, sg: 1, tip: [0.58, 0.5] },
};
export const DRAW_ORDER = ['fll', 'fb', 'flr', 'ft'];          // bottom → top (the last folded is the first opened)
// Raivat Heritage keeps its motifs upright on all four flaps (never turned 90°): the side flaps show the same upright
// cloth, a little larger and offset by about half a motif row, so the folds still read. [size, x, y] in card units.
// (Sunrise / Ember side flaps keep the weave turned 90°.)
export const UPRIGHT_SIDE = { fll: [1.08, -0.02, -0.012], flr: [1.08, -0.06, -0.068] };
// the fold lines of the closed bundle (0..100 of the card), as they show with this stacking
export const FOLD_PATH = 'M0 0L50 56L100 0M0 100L43.5 51.3M42 50L100 100';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
// cubic-bezier(x1,y1,x2,y2): solve x(s) = p for s (Newton, then bisection), return y(s)
function bez(p, x1 = 0.22, y1 = 0.8, x2 = 0.25, y2 = 1) {
  p = clamp(p); if (p === 0 || p === 1) return p;
  const X = s => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
  const Y = s => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
  let s = p;
  for (let i = 0; i < 6; i++) { const dx = 3 * (1 - s) * (1 - s) * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2); if (Math.abs(dx) < 1e-6) break; s = clamp(s - (X(s) - p) / dx); }
  let a = 0, b = 1; for (let i = 0; i < 20 && Math.abs(X(s) - p) > 1e-5; i++) { if (X(s) < p) a = s; else b = s; s = (a + b) / 2; }
  return Y(s);
}
export const easeCloth = bez;
const peelEase = p => bez(p, 0.45, 0.05, 0.5, 0.95);            // the peel starts softly, travels evenly, then settles

/** fallback strips of one flap: corner points in card fractions [edge-side left, edge-side right, far right, far left]
 *  (the last strip ends in the tip). d0/d1: distance from the edge (card fractions along the flap's axis). */
export function strips(id) {
  const f = FLAPS[id], out = [];
  for (let k = 0; k < N_SEG; k++) {
    const d0 = f.L * k / N_SEG, d1 = f.L * (k + 1) / N_SEG;
    const half = d => 0.5 * (1 - d / f.L);
    const P = (d, u) => (f.ax === 'y' ? [0.5 + u, f.h + f.sg * d] : [f.h + f.sg * d, 0.5 + u]);
    out.push({ k, d0, d1, pts: [P(d0, -half(d0)), P(d0, half(d0)), P(d1, half(d1)), P(d1, -half(d1))] });
  }
  return out;
}
/** fallback (no WebGL): one flap as 3 hinged strips at its progress p: angles (°), shading, fade */
function stripPose(p) {
  if (p <= 0) return { a: [0, 0, 0], rel: [0, 0, 0], dark: [0, 0, 0], lit: [0, 0, 0], pos: [0, 0, 0], op: 1 };
  const e = bez(p), over = 8 * Math.pow(Math.sin(Math.PI * clamp((p - 0.42) / 0.58)), 2), base = 66 * e + over;
  const curl = 0.6 + 0.8 * Math.sin(Math.PI * clamp(p / 0.9));
  const a = EXTRA.map(x => base + x * curl * Math.min(1, p * 6)), rel = a.map((v, k) => (k ? v - a[k - 1] : v)), R = Math.PI / 180;
  return {
    a, rel, op: 1 - smooth((p - 0.74) / 0.26),
    dark: a.map((v, k) => Math.min(0.85, 0.55 * (1 - Math.cos(v * R)) + (k ? 0.5 * clamp(rel[k] / 28) : 0.25 * clamp(v / 30)))),
    lit: a.map(v => 0.42 * Math.sin(clamp(v / 90) * Math.PI)), pos: a.map(v => clamp(v / 80)),
  };
}

/** one flap's cloth at its own progress p (0..1), for clothPoint: fold position (fraction of the flap's length, from
 *  the edge; starts at the tip, ends past the edge), curl radius (fraction of W), sag, ripple, wave, fade */
function clothFlap(p, t) {
  if (p <= 0) return { p: 0, s: 1, off: 0, r: 0.09, sag: 0, rip: 0, wave: 0, op: 1, t };
  const settle = 0.12 * Math.sin(p * Math.PI * 7) * smooth((p - 0.55) / 0.2) * (1 - p);     // the curl wobbles as it settles
  const r = (0.09 + 0.025 * smooth(p / 0.6)) * (1 + settle);                                 // ~35 → 45 px on a phone
  // s: the fold, tip (1) → edge (0) over the first ~85% of the flap's time; off: then it rolls off the card edge
  return { p, s: 1 - peelEase(clamp(p / 0.86)), off: smooth((p - 0.78) / 0.22), r, sag: smooth((p - 0.25) / 0.6), rip: Math.sin(Math.PI * clamp(p * 1.1)), wave: smooth(p / 0.15) * (1 - smooth((p - 0.85) / 0.15)), op: 1 - smooth((p - 0.88) / 0.12), t };
}

/** where a point of flap `id` is (card px [x, y, z, shade], z toward the viewer, shade: the curl's shadow on it 0..1). u: its rest distance from the flap's edge
 *  (px), lat: its rest position across (px, along the edge), cp: clothFlap pose, W/H: the card in px.
 *  The cloth left of the fold lies flat; past it the cloth rolls over the cylinder and comes back on top, back up. */
export function clothPoint(id, cp, u, lat, W, H, out = [0, 0, 0]) {
  const f = FLAPS[id], ax = f.ax === 'y', len = ax ? H : W, span = ax ? W : H, Lp = f.L * len;
  let up = u, z = 0, occ = 0;
  if (cp.p > 0) {
    const r = cp.r * W, lf = lat / span - 0.5;                                  // -0.5 … 0.5 across the flap
    // the fold line: from the tip (s = 1) to past the edge (s = 0 minus the roll and a margin) — curved: the middle
    // of the flap leads, the sides lag behind, plus a gentle travelling ripple
    const s = cp.s * Lp - cp.off * (Math.PI * r + 0.08 * W) + (lf * lf * 4) * 0.1 * W * cp.rip + 0.012 * W * Math.sin(lf * 9 + cp.t * 5) * cp.rip;
    const a = u - s;
    if (a <= 0 && a > -1.4 * r) occ = 0.55 * (1 - -a / (1.4 * r)) * Math.min(1, cp.p * 8);   // the curl's soft shadow on the flat cloth
    if (a > 0) {
      if (a < Math.PI * r) { const ph = a / r; up = s + r * Math.sin(ph); z = r * (1 - Math.cos(ph)); }
      else {                                                                     // turned back: rides on top, sags
        const d = a - Math.PI * r;
        up = s - d;
        z = 2 * r + d * (0.1 - 0.22 * cp.sag) + 0.006 * W * Math.sin(lf * 14 + cp.t * 6) * Math.min(1, d / (0.1 * W));
        z = Math.max(z, r * 0.6);
      }
    }
  }
  const al = f.h * len + f.sg * up;
  if (ax) { out[0] = lat; out[1] = al; } else { out[0] = al; out[1] = lat; }
  out[2] = z; out[3] = occ; return out;
}

/** everything that moves, t seconds after the reveal began (t < 0: still tied) */
export function pose(t) {
  const flaps = {}, cloth = {};
  U.order.forEach((id, i) => { const p = (t - U.start - i * U.stagger) / U.flap; flaps[id] = stripPose(p); cloth[id] = clothFlap(p, t); });
  const q = Math.max(0, t), lift = (U.lift[1] - U.lift[0]);
  return {
    flaps, cloth,
    // the knot UNTIES: its two ends pull apart sideways and turn out, the tassels drop with a swing, then it lifts and fades
    knot: {
      apart: 0.085 * smooth(q / 0.45), turn: 16 * smooth(q / 0.45),
      drop: 0.07 * smooth((q - 0.08) / 0.32), swing: 24 * Math.sin(q * 11) * Math.exp(-q * 2.2) * smooth(q / 0.08),
      ty: -0.09 * smooth((q - 0.42) / 0.38), sc: 1 - 0.1 * smooth((q - 0.42) / 0.38), op: 1 - smooth((q - 0.5) / 0.3),
    },
    tassel: t >= 0 ? 1 : 0,
    tag: 1 - smooth(q / 0.35),
    folds: 1 - smooth((q - U.start + 0.05) / 0.25),
    wobble: t >= 0 && t < 0.5 ? [0.0065 * Math.sin(t * 2 * Math.PI * 6) * (1 - t / 0.5), 0.004 * Math.sin(t * 2 * Math.PI * 5 + 1) * (1 - t / 0.5)] : [0, 0],
    shadow: { op: 1 - smooth((t - U.lift[0]) / lift), sc: 1 + 0.06 * smooth((t - U.lift[0]) / lift) },
    card: t < 0 ? 1 : 0.97 + 0.03 * bez((t - U.lift[0]) / lift),
  };
}

/** rustle cues for the sound (live and the MP4 soundtrack): [start s, length s, gain, low Hz, high Hz] */
export const RUSTLES = [[0, 0.5, 0.05, 260, 900], [0.35, 0.3, 0.035, 500, 1400], ...U.order.map((_, i) => [U.start + i * U.stagger, 0.8, 0.045 + 0.006 * (i % 2), 900, 3400])];
