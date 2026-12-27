// scene.js: the living parts of a realistic scene card (cards.json kind "scene"), drawn on a canvas over the photo-real
// art: lantern / candle glow that flickers, steam over hot drinks, drifting fog, falling snow, and per scene an aurora
// wave, a waterfall, water shimmer, fireflies, a sunrise glow or champagne bubbles. Everything is a pure function of the
// time t (seconds), so the live card (card.js) and every export (render.js: video, teaser, GIF, image) draw the same.
//   drawScene(c, W, H, S, t, z)    S = the card's scene block; z = the Ken Burns zoom (sceneZoom) of the art
// Points are in 0..1 of the art; the art covers the card and zooms around its centre (both card.js and render.js).
// Coordinates: photo [left, top, width] (4:5), ty (top of the words), glow [x, y, r, a] (r of the width), steam [x, y],
// fog [y, h, opacity], fw [x0, x1, y0, y1] (fireworks corner), snow n (+ snowBox), aurora [[x, y]…],
// water / falls / flies [x0, y0, x1, y1], sun [x, y, r], bubbles [[x, ytop, ybottom, halfwidth]].

const fract = v => v - Math.floor(v);
const hash = (i, k = 0) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const sprites = new Map();
/** a soft round glow of one colour (drawn once, then scaled) */
function sprite(rgb) {
  if (sprites.has(rgb)) return sprites.get(rgb);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.45, `rgba(${rgb},.45)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); sprites.set(rgb, c); return c;
}
const blob = (c, s, x, y, rx, ry, a) => { if (a <= 0.003) return; c.globalAlpha = Math.min(1, a); c.drawImage(s, x - rx, y - ry, rx * 2, ry * 2); };

/** the slow Ken Burns zoom: 1.0 → 1.045 over 26 s and back (ease in-out) */
export const sceneZoom = t => 1 + 0.045 * (0.5 - 0.5 * Math.cos(Math.PI * (t % 52) / 26));
/** art point → card px (the art covers W × H and zooms by z around the centre) */
export const mapper = (W, H, z = 1) => {
  const k = Math.max(W / 1080, H / 1920) * z, ox = (W - 1080 * k) / 2, oy = (H - 1920 * k) / 2;
  return { X: x => ox + x * 1080 * k, Y: y => oy + y * 1920 * k, U: 1080 * k };
};
/** the fireworks of a scene burst in its own small sky corner: a 0..1 position → that corner */
export const fwAt = (S, xf, yf) => {
  const [x0, x1, y0, y1] = S.fw || [0.6, 0.95, 0.05, 0.3];
  return [x0 + (x1 - x0) * xf, y0 + (y1 - y0) * Math.min(1, yf / 0.25)];
};
/** the candle / lantern flicker (0.79 … 1.06), each light on its own phase */
const flick = (t, i) => 0.85 + 0.1 * Math.sin(t * 9.3 + i * 1.7) + 0.06 * Math.sin(t * 15.7 + i * 2.9) + 0.05 * Math.sin(t * 3.1 + i);

export function drawScene(c, W, H, S, t, z = 1, { still = false, lite = false } = {}) {   // lite: the GIF (fog held, gentler flicker: smaller file)
  if (!S) return;
  const { X, Y, U } = mapper(W, H, z), T = still ? 0 : t;
  c.save();
  c.globalCompositeOperation = 'lighter';
  // the low sun: a warm breathing glow
  if (S.sun) { const [x, y, r] = S.sun, s = sprite('255,196,120'); blob(c, s, X(x), Y(y), r * U * (1 + 0.04 * Math.sin(T * 0.7)), r * U * 0.8, 0.28 + 0.08 * Math.sin(T * 0.5)); }
  // aurora: a band of soft green / violet light along its curve, a wave of brightness running through it
  if (S.aurora) {
    const pts = S.aurora, g = sprite('90,255,170'), v = sprite('190,110,255');
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 6; j++) {
      const f = j / 6, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, n = i + f;
      const wave = 0.5 + 0.5 * Math.sin(n * 1.3 - T * 0.9), sway = Math.sin(n * 0.9 + T * 0.35) * 0.012;
      blob(c, g, X(x + sway), Y(y), U * 0.07, U * 0.16, 0.05 + 0.1 * wave);
      blob(c, v, X(x + sway), Y(y - 0.06), U * 0.06, U * 0.09, 0.03 + 0.05 * (1 - wave));
    }
  }
  // lantern and candle light
  const warm = sprite('255,185,95');
  (S.glow || []).forEach(([x, y, r, a = 1], i) => { const f = still ? 1 : lite ? 1 + (flick(T, i) - 1) * 0.3 : flick(T, i); blob(c, warm, X(x), Y(y), r * U * f, r * U * f, 0.42 * a * f); });
  // waterfall: thin streaks of white falling fast through its box
  if (S.falls) {
    const [x0, y0, x1, y1] = S.falls; c.strokeStyle = 'rgba(235,245,255,1)'; c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const x = x0 + (x1 - x0) * (0.08 + 0.84 * hash(i, 1)), u = fract(hash(i, 2) + T * (0.5 + 0.4 * hash(i, 3))), y = y0 + (y1 - y0) * u, l = (y1 - y0) * 0.12;
      c.globalAlpha = 0.16 * Math.sin(u * Math.PI); c.lineWidth = Math.max(1, U * 0.003); c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x), Y(Math.min(y1, y + l))); c.stroke();
    }
  }
  // water shimmer: short bright glints that come and go on the surface
  if (S.water) {
    const [x0, y0, x1, y1] = S.water; c.strokeStyle = 'rgba(255,236,200,1)';
    for (let i = 0; i < 46; i++) {
      const a = Math.pow(Math.max(0, Math.sin(T * (0.8 + hash(i, 5)) + hash(i, 6) * 6.28)), 6); if (a < 0.03) continue;
      const x = x0 + (x1 - x0) * hash(i, 7) + Math.sin(T * 0.4 + i) * 0.004, y = y0 + (y1 - y0) * hash(i, 8), w = U * (0.008 + 0.016 * hash(i, 9));
      c.globalAlpha = 0.55 * a; c.lineWidth = Math.max(1, U * 0.0022); c.beginPath(); c.moveTo(X(x) - w, Y(y)); c.lineTo(X(x) + w, Y(y)); c.stroke();
    }
  }
  // fireflies: little warm lights drifting and blinking
  if (S.flies) {
    const [x0, y0, x1, y1] = S.flies, fy = sprite('255,236,140');
    for (let i = 0; i < 20; i++) {
      const x = x0 + (x1 - x0) * fract(hash(i, 10) + 0.03 * Math.sin(T * 0.21 + i)), y = y0 + (y1 - y0) * fract(hash(i, 11) + 0.04 * Math.sin(T * 0.17 + i * 2));
      blob(c, fy, X(x), Y(y), U * 0.011, U * 0.011, 0.9 * Math.pow(Math.max(0, Math.sin(T * (0.9 + hash(i, 12)) + i)), 2));
    }
  }
  // champagne bubbles rising in the glasses
  if (S.bubbles) {
    c.fillStyle = 'rgba(255,248,225,1)';
    S.bubbles.forEach(([x, yt, yb, hw], g) => { for (let i = 0; i < 9; i++) {
      const u = fract(hash(i, 20 + g) + T * (0.22 + 0.15 * hash(i, 21))), bx = x + (hash(i, 22 + g) - 0.5) * 2 * hw * 0.8 + Math.sin(u * 9 + i) * hw * 0.08;
      c.globalAlpha = 0.65 * Math.sin(u * Math.PI); c.beginPath(); c.arc(X(bx), Y(yb - (yb - yt) * u), Math.max(0.8, U * 0.0025), 0, 6.283); c.fill();
    } });
  }
  c.globalCompositeOperation = 'source-over';
  // fog: wide soft banks drifting slowly sideways
  if (S.fog) {
    const fg = sprite('214,210,228');
    S.fog.forEach(([y, h, o], i) => { for (let j = 0; j < 4; j++) {
      const x = fract(hash(j, 30 + i) + (lite ? 0 : T) * (0.006 + 0.003 * i) * (i % 2 ? -1 : 1)) * 1.4 - 0.2;
      blob(c, fg, X(x), Y(y), U * 0.42, h * 1920 / 1080 * U * 0.62, o * (0.55 + 0.25 * hash(j, 31)));
    } });
  }
  // steam over hot drinks
  if (S.steam && !still) {
    const st = sprite('255,250,245');
    for (const [mx, my] of S.steam) for (let j = 0; j < 5; j++) {
      const u = fract(T * 0.25 + j / 5 + mx * 7), y = my - u * 0.09 * 1080 / 1920 * 1.8, x = mx + Math.sin(u * 6 + T + j) * 0.018 * u, r = U * (0.012 + u * 0.03);
      blob(c, st, X(x), Y(y), r, r * 1.2, 0.3 * (1 - u) * Math.min(1, u * 5));
    }
  }
  // falling snow (inside snowBox when the snow only falls outside a window)
  if (S.snow && !still) {
    const [x0, y0, x1, y1] = S.snowBox || [0, 0, 1, 1]; c.fillStyle = 'rgba(255,255,255,1)';
    for (let i = 0; i < S.snow; i++) {
      const y = y0 + (y1 - y0) * fract(hash(i, 40) + T * (0.02 + 0.05 * hash(i, 41)) * (1 / (y1 - y0))), x = x0 + (x1 - x0) * fract(hash(i, 42) + 0.02 * Math.sin(T * 0.7 + i));
      c.globalAlpha = 0.55; c.beginPath(); c.arc(X(x), Y(y), (0.6 + 1.8 * hash(i, 43)) * U / 400, 0, 6.283); c.fill();
    }
  }
  c.restore();
}

/** the photo spot of a scene in card px: [left, top, width, height] (4:5) */
export const photoSpot = (S, W, H) => { const [l, t, w] = S.photo; return [l * W, t * H, w * W, w * W * 1.25]; };
/** the soft dark scrim behind the words: a radial patch around the text band */
export function sceneScrim(c, S, W, H, a, layout) {
  if (a <= 0) return;
  const cy = layout === 'scene' || layout === 'none' ? (S.ty + 0.12) * H : layout === 'full' ? 0.55 * H : 0.5 * H;
  const ry = layout === 'scene' || layout === 'none' ? 0.17 * H : 0.3 * H;
  c.save(); c.globalAlpha = a; c.translate(W / 2, cy); c.scale(W * 0.5, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(7,8,26,.8)'); g.addColorStop(0.55, 'rgba(7,8,26,.55)'); g.addColorStop(1, 'rgba(7,8,26,0)');
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
