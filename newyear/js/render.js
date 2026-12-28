// render.js: the card drawn on a canvas at any moment of its timeline: for the Status video (MP4), the card image
// (PNG), the GIF and the teaser. Same art, colours and words as the live card (card.js), laid out the same way.
//
//   const R = await prepare(card, cfg, photoSrc)        loads the art, photo, twinkle points and fonts
//   drawCard(ctx, W, H, R, t, { video, compact })       t in seconds: 0–1 wrapped, ribbon off at 1.0, words from 1.5,
//                                                        fireworks, end frame "Make yours" in the last 1.5 s (video)
//   drawTeaser(ctx, W, H, R, t)                          the wrapped gift (a cloth bundle unfolds at 3 s onto the bare
//                                                        art: never the words or the photo)
//   a cloth bundle draws its unfold from unfold.js pose(), the same timeline the live card plays
//   drawOpen(ctx, W, H, R, t)                            the opened card, looping shimmer (GIF), t ≥ 0
import { asset, twinkle } from './cards.js';
import { photoRect } from './photo.js';
import { drawScene, sceneZoom, fwAt, photoSpot, sceneScrim } from './scene.js';
import { U, FLAPS, DRAW_ORDER, UPRIGHT_SIDE, strips, pose, RUSTLES } from './unfold.js';
import { sharedCloth } from './cloth.js';

export const VIDEO_SECONDS = 10, REVEAL = 1.0;
// seconds the card opens later than with the satin ribbon (the cloth bundle unfolds four flaps, the curtain parts);
// the bundle's comes from unfold.js, the same timeline the live card plays (card.js OPEN_MS)
export const WRAP_EXTRA = { ribbon: 0, foil: 0, curtain: 0.5, bundle: U.open - 0.35 };
export const TEASER_UNFOLD = 3.0;                              // the teaser: the closed bundle, then it unfolds at 3.0 s
/** the cloth rustles of the unfold, for a soundtrack, when the reveal starts at `at` seconds */
export const rustleCues = at => RUSTLES.map(([t, ...r]) => [at + t, ...r]);
const BOOMS = [[2.9, 0.3, 0.17, 1.1], [3.5, 0.75, 0.13, 1], [4.2, 0.5, 0.08, 0.8], [5.3, 0.2, 0.22, 0.9], [6.0, 0.8, 0.2, 0.9]];
export const boomTimes = BOOMS.map(b => b[0]);

const load = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => 1 - Math.pow(1 - clamp(t), 3);
const backOut = t => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export async function prepare(card, cfg, photoSrc) {
  const [bg, ph, tw] = await Promise.all([load(asset(card.image)), load(photoSrc), twinkle(card)]);
  if (document.fonts) {
    await Promise.all(['700 40px Cinzel', '500 40px Cinzel', '40px "Great Vibes"', 'italic 500 40px "Cormorant Garamond"'].map(f => document.fonts.load(f).catch(() => {})));
  }
  const t = card.text || {}, R = { card, cfg, bg, ph, tw: tw || [], text: t, foil: t.foil || ['#8a6526', '#f7e4a8', '#c79a4c', '#fff6d8', '#b98d43'], rib: card.ribbon };
  // fireworks: fixed particles per burst (the same video every time for the same card)
  const r = rng(7);
  R.scene = card.kind === 'scene' && card.scene ? card.scene : null;
  const booms = R.scene ? [...BOOMS, [7.3, 0.35, 0.1, 0.8], [8.4, 0.7, 0.18, 0.9]].map(([tb, xf, yf, b]) => [tb, ...fwAt(R.scene, xf, yf), b * 0.75]) : BOOMS;   // a scene: its own small sky corner, and it keeps going
  R.bursts = booms.map(([tb, xf, yf, b]) => ({ tb, xf, yf, c: r() < 0.5 ? '247,214,140' : '255,240,205', p: Array.from({ length: Math.round(70 * b) }, (_, i) => { const ang = i / Math.round(70 * b) * 6.283 + r() * 0.1; const s = (2.2 + r() * 1.6) * b; return { vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, d: 0.009 + r() * 0.006, r: 1.1 + r() * 1.2 }; }) }));
  R.dust = Array.from({ length: 140 }, () => { const a = r() * 6.283, s = r() * 6; return { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, d: 0.006 + r() * 0.012, r: 0.6 + r() * 2.2, c: r() < 0.2 ? '255,250,235' : '240,205,130' }; });
  R.tws = R.tw.map(p => ({ x: p[0], y: p[1], r: p[2], b: p[3], s: 0.8 + r() * 1.6, ph: r() * 6.28 }));
  // the wrapping (Festive Loom textures only when needed) and how much later the card opens behind it
  R.wrap = cfg.mode || 'ribbon';
  if (R.wrap === 'ribbon' && cfg.ribbon === 'loom') [R.bow, R.th, R.tv] = await Promise.all(['bow', 'tile-h', 'tile-v'].map(n => load(`/newyear/loom/${n}.webp`)));
  if (R.wrap === 'bundle' || R.wrap === 'curtain') R.fab = await load(`/newyear/loom/fabric-${(R.wrap === 'bundle' ? ['heritage', 'sunrise', 'ember'] : ['sunrise', 'ember']).includes(cfg.fabric) ? cfg.fabric : (R.wrap === 'curtain' ? 'ember' : 'sunrise')}.webp`);
  R.upright = R.wrap === 'bundle' && cfg.fabric === 'heritage';      // Raivat Heritage: motifs upright on all four flaps
  if (R.wrap === 'bundle' && cfg.fabric === 'heritage') R.knot = await Promise.all(['knot', 'knot-l', 'knot-r'].map(n => load(`/newyear/loom/${n}.webp`)));   // the real knot + its two tassels
  R.extra = WRAP_EXTRA[R.wrap] || 0;
  return R;
}

/* ---------- pieces ---------- */
function cover(c, img, W, H, z = 1) {
  if (!img) { const g = c.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, H * 0.7); g.addColorStop(0, '#3a2c16'); g.addColorStop(1, '#0d0a07'); c.fillStyle = g; c.fillRect(0, 0, W, H); return; }
  const k = Math.max(W / img.width, H / img.height) * z, w = img.width * k, h = img.height * k;
  c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}
let glow = null;
function sprite() {
  if (glow) return glow; glow = document.createElement('canvas'); glow.width = glow.height = 64;
  const x = glow.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.25, 'rgba(255,230,170,.55)'); g.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glow;
}
function twinkles(c, R, W, H, t, z = 1) {
  const s = sprite(); c.save(); c.globalCompositeOperation = 'lighter';
  // the art is drawn 'cover' into W×H (zoomed by z around the centre): map the 9:16 art coordinates into this frame
  const k = Math.max(W / 1080, H / 1920) * z, ox = (W - 1080 * k) / 2, oy = (H - 1920 * k) / 2;
  for (const p of R.tws) {
    const a = p.b * (0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(t * p.s + p.ph)), 3)); if (a < 0.02) continue;
    const r = Math.max(3, p.r * 1080 * k * 2.2) * (0.85 + 0.3 * a);
    c.globalAlpha = Math.min(1, a); c.drawImage(s, ox + p.x * 1080 * k - r, oy + p.y * 1920 * k - r, r * 2, r * 2);
  }
  c.restore();
}
function sweep(c, W, H, p) {                                  // shimmer: a light band across the card, p 0..1
  if (p <= 0 || p >= 1) return;
  const x = -0.7 * W + p * 2.4 * W; c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = Math.sin(p * Math.PI);
  const g = c.createLinearGradient(x - W * 0.25, 0, x + W * 0.25, H * 0.5); g.addColorStop(0, 'rgba(255,243,214,0)'); g.addColorStop(0.5, 'rgba(255,243,214,.9)'); g.addColorStop(1, 'rgba(255,243,214,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
}
function scrim(c, R, W, H, a) {
  if (a <= 0) return;
  if (R.scene) return sceneScrim(c, R.scene, W, H, a, layoutOf(R));
  const s = R.text.scrim || '', light = /radial/.test(s), m = /#([0-9a-f]{6})/i.exec(s), col = m ? m[1] : '000000';
  const rgb = [0, 2, 4].map(i => parseInt(col.slice(i, i + 2), 16)).join(',');
  c.save(); c.globalAlpha = a;
  // Full photo: the shading starts lower (from 26% down, soft top edge) so the photo stays bright (ny.css .pl-full)
  const full = layoutOf(R) === 'full', y0 = full ? H * 0.26 : 0, cy = full ? H * 0.6 : H * 0.38;
  if (light) { const g = c.createRadialGradient(W / 2, cy, 0, W / 2, cy, W * 0.9); g.addColorStop(0, `rgba(${rgb},.8)`); g.addColorStop(0.6, `rgba(${rgb},.5)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; }
  else {
    const g = c.createLinearGradient(0, y0, 0, y0 + (H - y0) * 0.85);
    if (full) { g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.12, `rgba(${rgb},.8)`); } else g.addColorStop(0, `rgba(${rgb},.8)`);
    g.addColorStop(0.55, `rgba(${rgb},.6)`); g.addColorStop(0.78, `rgba(${rgb},.4)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g;
  }
  c.fillRect(0, y0, W, H - y0); c.restore();
}
function wrapLines(c, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines.slice(0, 6);
}

/** the words (2027, Happy New Year, photo, name, message, from); each part's progress comes from t (Infinity = all shown) */
// the whole block (2027 → from-line) is centred in the card's safe area (top 6% … bottom 90%: the watermark and the
// decorations below stay clear; safe area top 6% … bottom 86%). Photo layouts, same sizes as ny.css: full (top 52%, text from 38% down), arch (52%
// wide, 4:5, rounded top), polaroid (50% wide, cream frame tilted -4°, caption); a short message gets a bigger frame.
export const SAFE = [0.06, 0.86];
const isShort = cfg => String(cfg.note || '').length <= 70;
const isLong = cfg => String(cfg.note || '').length > 80;        // a long message: a smaller frame (ny.css .long)
const layoutOf = R => { if (!R.ph) return 'none'; const L = R.cfg.layout || 'full'; return L === 'scene' && !R.scene ? 'full' : L; };
function geo(R, U, compact) {
  const L = layoutOf(R), short = isShort(R.cfg), long = isLong(R.cfg), k = compact ? 0.8 : 1;
  const g = { L, fs: (R.scene ? 0.15 : L === 'full' ? 0.17 : L === 'none' ? 0.2 : 0.15) * U, hw: (L === 'arch' || L === 'polaroid' ? 0.72 : R.scene ? 0.8 : 0.86) * U, fw: 0, fh: 0 };
  if (L === 'arch') { g.fw = (short ? 0.58 : long ? 0.44 : 0.52) * U * k; g.fh = g.fw * 1.25; }
  if (L === 'polaroid') { g.fw = (short ? 0.56 : long ? 0.42 : 0.5) * U * k; g.pad = 0.05 * U * k; g.inner = g.fw - 2 * g.pad; g.cap = 0.1 * U * k; g.fh = g.pad + g.inner + g.cap; }
  return g;
}
function blockHeight(c, R, U, compact) {
  const g = geo(R, U, compact), s = g.hw / 760, ms = (R.ph ? 0.046 : 0.054) * U;
  c.save(); c.font = `italic 500 ${ms}px "Cormorant Garamond", serif`; const n = wrapLines(c, R.cfg.note, 0.78 * U).length; c.restore();
  return g.fs + 0.01 * U + 130 * s + 0.01 * U + (g.fh ? g.fh + 0.03 * U : 0.02 * U)
    + 0.03 * U + 0.05 * U * 1.3 + 0.015 * U + ms * (0.4 + n * 1.35) + (R.cfg.from ? 0.01 * U + 0.07 * U * 1.25 : 0);
}
/** the Full photo layer: the top 52% of the card, soft radial fade (corner decorations stay visible) */
let fullCv = null;
function fullPhoto(c, R, W, H, alpha) {
  if (layoutOf(R) !== 'full' || alpha <= 0) return;
  const h = Math.round(H * 0.52); fullCv ||= document.createElement('canvas');
  if (fullCv.width !== W || fullCv.height !== h) { fullCv.width = W; fullCv.height = h; }
  const x = fullCv.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, h);
  const r = photoRect(W, h, R.ph.width, R.ph.height, R.cfg); x.drawImage(R.ph, r.x, r.y, r.w, r.h);
  x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(W * 0.5, h * 0.24); x.scale(W * 0.66, h * 0.95);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0.4, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(-2, -2, 4, 4); x.restore();
  c.save(); c.globalAlpha = alpha; c.drawImage(fullCv, 0, 0); c.restore();
}
/** the Scene photo: a big photo in the scene's calm sky, soft feathered edges (radial mask), no frame */
let sceneCv = null;
function scenePhoto(c, R, W, H, p) {
  if (layoutOf(R) !== 'scene' || p <= 0) return;
  const [l, t, w, h] = photoSpot(R.scene, W, H), cw = Math.round(w), ch = Math.round(h); sceneCv ||= document.createElement('canvas');
  if (sceneCv.width !== cw || sceneCv.height !== ch) { sceneCv.width = cw; sceneCv.height = ch; }
  const x = sceneCv.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, cw, ch);
  const r = photoRect(cw, ch, R.ph.width, R.ph.height, R.cfg); x.drawImage(R.ph, r.x, r.y, r.w, r.h);
  x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(cw / 2, ch / 2); x.scale(cw / 2, ch / 2);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0.58, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
  const e = ease(p), sc = 1.06 - 0.06 * e;
  c.save(); c.globalAlpha = e; c.translate(l + w / 2, t + h / 2); c.scale(sc, sc); c.drawImage(sceneCv, -w / 2, -h / 2, w, h); c.restore();
}
function framedPhoto(c, R, U, g, cx, y, p) {              // arch / polaroid, popping in (p 0..1)
  if (p <= 0) return;
  const sc = 0.6 + 0.4 * backOut(p);
  c.save(); c.globalAlpha = clamp(p * 1.5); c.translate(cx, y + g.fh / 2); if (g.L === 'polaroid') c.rotate(-4 * Math.PI / 180); c.scale(sc, sc);
  const w = g.fw, h = g.fh, x0 = -w / 2, y0 = -h / 2;
  if (g.L === 'arch') {
    const ry = 0.38 * h, path = new Path2D();
    path.moveTo(x0, y0 + h); path.lineTo(x0, y0 + ry); path.ellipse(0, y0 + ry, w / 2, ry, 0, Math.PI, 2 * Math.PI); path.lineTo(x0 + w, y0 + h); path.closePath();
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = U * 0.05; c.shadowOffsetY = U * 0.02; c.fillStyle = '#0b0a0b'; c.fill(path); c.restore();
    c.save(); c.clip(path); const r = photoRect(w, h, R.ph.width, R.ph.height, R.cfg); c.drawImage(R.ph, x0 + r.x, y0 + r.y, r.w, r.h); c.restore();
    c.lineWidth = Math.max(1.5, U * 0.005); c.strokeStyle = R.foil[1]; c.stroke(path);
  } else {
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = U * 0.05; c.shadowOffsetY = U * 0.02; c.fillStyle = '#fbf6ea'; c.fillRect(x0, y0, w, h); c.restore();
    c.save(); c.beginPath(); c.rect(x0 + g.pad, y0 + g.pad, g.inner, g.inner); c.clip();
    const r = photoRect(g.inner, g.inner, R.ph.width, R.ph.height, R.cfg); c.drawImage(R.ph, x0 + g.pad + r.x, y0 + g.pad + r.y, r.w, r.h); c.restore();
    if (R.cfg.caption) { c.fillStyle = '#4a3a28'; c.font = `${U * 0.055}px "Great Vibes", cursive`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(R.cfg.caption, 0, y0 + g.pad + g.inner + g.cap / 2); }
    c.save(); c.rotate(7 * Math.PI / 180); const tg = c.createLinearGradient(-w * 0.17, 0, w * 0.17, 0); tg.addColorStop(0, 'rgba(233,207,143,.85)'); tg.addColorStop(0.5, 'rgba(247,228,168,.9)'); tg.addColorStop(1, 'rgba(217,180,104,.85)');
    c.fillStyle = tg; c.fillRect(-w * 0.17, y0 - h * 0.05, w * 0.34, h * 0.08); c.restore();
  }
  c.restore();
}
function words(c, R, W, H, t, { compact = false } = {}) {
  const T = R.text, cfg = R.cfg, all = cfg.who === 'all', U = W;      // sizes follow the card width, as in the CSS
  const g = geo(R, U, compact), top = SAFE[0] * H, avail = (SAFE[1] - SAFE[0]) * H;
  let y = R.scene && (g.L === 'scene' || g.L === 'none') ? H * R.scene.ty : g.L === 'full' ? H * 0.38 : top + Math.max(0, (avail - blockHeight(c, R, U, compact)) / 2);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  // 2027: four stamped digits with a moving foil shine
  const fs = g.fs; c.font = `700 ${fs}px Cinzel, serif`;
  const digits = ['2', '0', '2', '7'], ws = digits.map(d => c.measureText(d).width), tot = ws.reduce((a, b) => a + b, 0) + fs * 0.04 * 3;
  let x = W / 2 - tot / 2; const shine = ((t - 1.6) % 5) / 5;
  const fg = c.createLinearGradient(W / 2 - tot / 2 - tot * (1 - shine) * 2, 0, W / 2 + tot / 2 + tot * shine * 2, 0);
  R.foil.forEach((col, i) => fg.addColorStop(i / (R.foil.length - 1), col));
  digits.forEach((d, i) => {
    const p = clamp((t - 1.5 - i * 0.12) / 0.7);
    if (p > 0) {
      const sc = 1.5 - 0.5 * backOut(p), dy = -0.3 * fs * (1 - ease(p));
      c.save(); c.globalAlpha = clamp(p / 0.6); c.translate(x + ws[i] / 2, y + fs * 0.85 + dy); c.scale(sc, sc);
      c.fillStyle = T.emb || '#3b2a0e'; c.fillText(d, 0, fs * 0.02); c.fillStyle = fg; c.fillText(d, 0, 0); c.restore();
    }
    x += ws[i] + fs * 0.04;
  });
  y += fs + 0.01 * U;
  // Happy New Year: written left to right
  const hk = g.hw / 760, hs = 96 * hk, hp = clamp((t - 2.2) / 2.0);
  if (hp > 0) {
    const yb = y + 100 * hk;                                  // the baseline, as in the live card's SVG
    c.save(); c.beginPath(); c.rect(W / 2 - g.hw * 0.55, yb - hs * 1.15, g.hw * 1.1 * ease(hp), hs * 1.6); c.clip();
    c.font = `${hs}px "Great Vibes", cursive`; c.fillStyle = T.t1 || '#f6e2ad'; c.fillText('Happy New Year', W / 2, yb); c.restore();
  }
  y += 130 * hk + 0.01 * U;
  // the framed photo (arch / polaroid)
  if (g.fh) { framedPhoto(c, R, U, g, W / 2, y + 0.015 * U, clamp((t - 3.4) / 0.9)); y += g.fh + 0.03 * U; }
  else y += 0.02 * U;
  const up = (t0, dur) => { const p = clamp((t - t0) / dur); return [ease(p), (1 - ease(p)) * 12 * U / 300]; };
  const base = g.fh ? 0 : -0.6;
  // name
  let [a, dy] = up(3.9 + base, 1); const ns = 0.05 * U;
  if (a > 0) { c.globalAlpha = a; c.font = `500 ${ns}px Cinzel, serif`; c.fillStyle = T.t2 || '#e7c983'; const nm = all ? 'WISHING YOU ALL' : (cfg.to || '').toUpperCase(); c.fillText(nm.split('').join(String.fromCharCode(8202)), W / 2, y + 0.03 * U + ns + dy); }
  y += 0.03 * U + ns * 1.3;
  // message
  [a, dy] = up(4.3 + base, 1.2); const ms = (R.ph ? 0.046 : 0.054) * U;
  c.font = `italic 500 ${ms}px "Cormorant Garamond", serif`;
  const lines = wrapLines(c, cfg.note, 0.78 * U);
  if (a > 0) {
    c.globalAlpha = a; c.fillStyle = T.t3 || '#f4ead2';
    const dark = !/fff/i.test(T.tsh || '');
    if (dark) { c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = ms * 0.3; c.shadowOffsetY = ms * 0.05; }
    lines.forEach((l, i) => c.fillText(l, W / 2, y + 0.015 * U + ms * (1 + i * 1.35) + dy));
    c.shadowColor = 'transparent';
  }
  y += 0.015 * U + ms * (0.4 + lines.length * 1.35);
  // from
  [a, dy] = up(5.0 + base, 1); const frs = 0.07 * U;
  if (a > 0 && cfg.from) { c.globalAlpha = a; c.font = `${frs}px "Great Vibes", cursive`; c.fillStyle = T.t2 || '#e7c983'; c.fillText(all ? `from ${cfg.from}` : `with love, ${cfg.from}`, W / 2, y + 0.01 * U + frs + dy); }
  c.restore();
}

/* ---------- the ribbon (same shapes as the live card's SVG, drawn with Path2D) ---------- */
const BOW = ['M440 815 C 420 900, 370 980, 330 1080 L 372 1098 L 360 1050 L 395 1090 C 420 990, 452 900, 462 830 Z',
  'M460 815 C 480 900, 530 980, 572 1076 L 530 1096 L 542 1048 L 506 1088 C 482 990, 450 900, 440 830 Z',
  'M440 800 C 380 700, 250 690, 245 770 C 240 850, 370 860, 440 800 Z', 'M460 800 C 520 700, 650 690, 655 770 C 660 850, 530 860, 460 800 Z'];
function ribbon(c, R, W, H, p, sway = 0) {                    // p: 0 tied … 1 gone
  if (p >= 1) return;
  const rb = R.rib || { band: ['#050506', '#2b2a2f', '#0e0e10', '#3a3940', '#0b0b0c'], edge: ['#8a6526', '#f6e2a4', '#9a7230'], bow: ['#3d3c44', '#101012', '#2c2b31', '#050506'] };
  const sx = W / 900, sy = H / 1600, e = ease(p), fly = 1000 * e;
  c.save(); c.scale(sx, sy); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 20; c.shadowOffsetY = 10;
  const band = (x, y, w, h, vertical) => {
    const g = vertical ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h);
    rb.band.forEach((col, i) => g.addColorStop([0, 0.2, 0.45, 0.65, 1][i], col)); c.fillStyle = g; c.fillRect(x, y, w, h);
    const ge = vertical ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(0, y, 0, y + h); ge.addColorStop(0, rb.edge[0]); ge.addColorStop(0.5, rb.edge[1]); ge.addColorStop(1, rb.edge[2]);
    c.fillStyle = ge; if (vertical) { c.fillRect(x + 4, y, 3, h); c.fillRect(x + w - 7, y, 3, h); } else { c.fillRect(x, y + 4, w, 3); c.fillRect(x, y + h - 7, w, 3); }
  };
  band(405, -20 - fly, 90, 790, true); band(405, 830 + fly, 90, 790, true);
  band(-20 - fly, 755, 440, 90, false); band(480 + fly, 755, 440, 90, false);
  // bow: falls and fades with the reveal; sways a little in the teaser
  c.save(); c.globalAlpha = 1 - e; c.translate(450, 800 + 900 * e); c.rotate((38 * e + sway) * Math.PI / 180); c.scale(1 - 0.3 * e, 1 - 0.3 * e); c.translate(-450, -800);
  const lg = c.createLinearGradient(240, 690, 660, 1100); rb.bow.forEach((col, i) => lg.addColorStop([0, 0.35, 0.6, 1][i], col));
  const eg = c.createLinearGradient(240, 0, 660, 0); eg.addColorStop(0, rb.edge[0]); eg.addColorStop(0.5, rb.edge[1]); eg.addColorStop(1, rb.edge[2]);
  BOW.forEach(d => { const pth = new Path2D(d); c.fillStyle = lg; c.fill(pth); c.shadowColor = 'transparent'; c.lineWidth = 3; c.strokeStyle = eg; c.stroke(pth); });
  c.beginPath(); c.ellipse(450, 802, 42, 38, 0, 0, 7); const kg = c.createRadialGradient(450, 802, 0, 450, 802, 42); kg.addColorStop(0, rb.bow[0]); kg.addColorStop(0.7, rb.bow[1]); kg.addColorStop(1, rb.bow[3]); c.fillStyle = kg; c.fill(); c.strokeStyle = eg; c.stroke();
  c.restore(); c.restore();
}
function particles(c, R, W, H, t) {
  c.save(); c.globalCompositeOperation = 'lighter'; const k = W / 400;
  const at = (q, f, x0, y0, g) => { const m = (1 - Math.pow(0.985, f)) / 0.015; return [x0 + q.vx * k * m, y0 + q.vy * k * m + g * k * (f * m - m) * 0.5]; };
  const fd = (t - REVEAL - 0.35) * 60;                         // the burst of dust when the card opens
  if (fd > 0 && fd < 200) R.dust.forEach(q => { const l = 1 - q.d * fd; if (l <= 0) return; const [x, y] = at(q, fd, W / 2, H / 2, 0.03); c.fillStyle = `rgba(${q.c},${l})`; c.beginPath(); c.arc(x, y, q.r * (l + 0.3) * k, 0, 6.283); c.fill(); });
  R.bursts.forEach(b => {
    const f = (t - b.tb) * 60; if (f <= 0 || f > 120) return;
    b.p.forEach(q => { const l = 1 - q.d * f; if (l <= 0) return; const [x, y] = at(q, f, W * b.xf, H * b.yf, 0.035); const a = l * (0.6 + 0.4 * Math.sin(l * 40)); c.fillStyle = `rgba(${b.c},${a})`; c.beginPath(); c.arc(x, y, q.r * k, 0, 6.283); c.fill(); });
  });
  c.restore();
}
function watermark(c, W, H) {                                  // a small gold line on a dark pill, inside the bottom 4%
  const fs = Math.round(W * 0.032), txt = 'vibequiz.online/newyear';
  c.save(); c.font = `500 ${fs}px Cinzel, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(txt).width + fs * 1.4, h = Math.min(fs * 1.7, H * 0.034), cy = H - H * 0.02;
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath();
  if (c.roundRect) c.roundRect(W / 2 - w / 2, cy - h / 2, w, h, h / 2); else c.rect(W / 2 - w / 2, cy - h / 2, w, h);
  c.fill(); c.fillStyle = 'rgba(243,220,160,.95)'; c.fillText(txt, W / 2, cy + fs * 0.04); c.restore();
}
function endFrame(c, W, H, a) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = a;
  const g = c.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.6); g.addColorStop(0, 'rgba(42,32,20,.94)'); g.addColorStop(1, 'rgba(11,9,8,.97)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.textAlign = 'center'; c.fillStyle = '#f3d99a'; c.font = `${W * 0.13}px "Great Vibes", cursive`; c.fillText('Make yours', W / 2, H * 0.44);
  c.fillStyle = '#fff4dc'; c.font = `500 ${W * 0.05}px Cinzel, serif`; c.fillText('VIBEQUIZ.ONLINE/NEWYEAR', W / 2, H * 0.5);
  c.fillStyle = '#e9dcc0'; c.font = `italic 500 ${W * 0.045}px "Cormorant Garamond", serif`; c.fillText('free · 30 seconds', W / 2, H * 0.545);
  c.restore();
}

/* ---------- frames ---------- */
/* ---------- the other wrappings (same looks as the live card: ny.css Festive Loom) ---------- */
function drawTag(c, W, x, y, name, rot = -8) {                 // the gold "FOR {name}" tag
  const w = W * 0.27, h = W * 0.13;
  c.save(); c.translate(x, y); c.rotate(rot * Math.PI / 180);
  c.strokeStyle = '#b68e47'; c.lineWidth = Math.max(1.5, W * 0.004); c.beginPath(); c.moveTo(w * 0.12, 0); c.lineTo(w * 0.05, -h * 0.4); c.stroke();
  c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = W * 0.03; c.fillStyle = '#0d0c0e';
  c.beginPath(); if (c.roundRect) c.roundRect(0, 0, w, h, W * 0.016); else c.rect(0, 0, w, h); c.fill(); c.shadowColor = 'transparent';
  c.strokeStyle = '#d9b468'; c.stroke();
  c.textAlign = 'center'; c.fillStyle = '#e7c983'; c.font = `500 ${W * 0.028}px Cinzel, serif`; c.fillText('FOR', w / 2, h * 0.36);
  c.fillStyle = '#f6e2ad'; c.font = `${W * 0.06}px "Great Vibes", cursive`; c.fillText(name, w / 2, h * 0.84); c.restore();
}
const tagName = R => (R.cfg.who === 'all' ? 'You' : (R.cfg.to || 'You'));
function coverImg(c, img, x, y, w, h) { const k = Math.max(w / img.width, h / img.height), iw = img.width * k, ih = img.height * k; c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
function loomRibbon(c, R, W, H, p, sway) {                    // woven bands (tile repeated along each) + the bow image
  if (p >= 1 || !R.th) return;
  const e = ease(p), T = W * 0.12, k = T / R.th.height, fly = 1.3 * e;
  const band = (img, x, y, w, h, vertical, dx, dy, rot) => {
    c.save(); c.translate(x + w / 2 + dx, y + h / 2 + dy); c.rotate(rot * e * Math.PI / 180);
    const pat = c.createPattern(img, 'repeat'); pat.setTransform(new DOMMatrix().scale(vertical ? T / img.width : k));
    c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = W * 0.04; c.shadowOffsetY = W * 0.02; c.fillStyle = pat;
    c.translate(-w / 2, -h / 2); c.fillRect(0, 0, w, h); c.restore();
  };
  band(R.tv, W * 0.44, -H * 0.02, T, H * 0.52, true, 0, -H * fly, -4); band(R.tv, W * 0.44, H * 0.5, T, H * 0.52, true, 0, H * fly, 5);
  band(R.th, -W * 0.02, H / 2 - T / 2, W * 0.52, T, false, -W * fly, 0, 6); band(R.th, W * 0.5, H / 2 - T / 2, W * 0.52, T, false, W * fly, 0, -5);
  const bw = W * 0.52, bh = bw * R.bow.height / R.bow.width, bx = W * 0.24, by = H / 2 - W * 0.29;
  c.save(); c.globalAlpha = 1 - e; c.translate(bx + bw / 2, by + bh * 0.4 + bh * 1.6 * e); c.rotate((38 * e + sway) * Math.PI / 180); c.scale(1 - 0.3 * e, 1 - 0.3 * e);
  c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = W * 0.04; c.shadowOffsetY = W * 0.025; c.drawImage(R.bow, -bw / 2, -bh * 0.4, bw, bh); c.restore();
  if (e < 1) { c.save(); c.globalAlpha = 1 - e; drawTag(c, W, W * 0.55, H / 2 + W * 0.16 + H * e, tagName(R), -8 + 38 * e); c.restore(); }
}
/** Raivat Heritage: the knot picture (480x753, knot middle at 50% / 23.5%) with the tassels cut at 51.5%, each swinging
 *  on its cord (37% / 63%), as in ny.css .hk / .hkh / .ht. K: unfold.js pose().knot (null = tied, idle sway) — the
 *  knot's two halves pull apart and turn out, the tassels drop and swing (the same as the live card) */
function heritageKnot(c, R, W, ky, K, sway) {
  const [k, tl, tr] = R.knot, kw = W * 0.44, kh = kw * 753 / 480, x0 = W / 2 - kw / 2, y0 = ky - kh * 0.235, ty = y0 + kh * 0.515, R_ = Math.PI / 180;
  c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = W * 0.04; c.shadowOffsetY = W * 0.024;
  for (const [img, px, ox, ph, sd] of [[tl, 0.37, 0, 0, -1], [tr, 0.63, 0.5, 0.6, 1]]) {
    const ang = (K ? K.swing * Math.cos(ph * 3) : 1.6 * Math.sin(sway * 1.85 + ph * 5)) * R_;
    c.save(); c.translate(x0 + kw * px + (K ? sd * K.apart * 0.6 * W : 0), ty + (K ? K.drop * W : 0)); c.rotate(ang);
    c.drawImage(img, x0 + kw * ox - (x0 + kw * px), 0, kw / 2, kh * 0.485); c.restore();
  }
  for (const sd of [-1, 1]) {                                   // the two halves of the knot
    c.save(); c.translate(W / 2 + (K ? sd * K.apart * W : 0), ky); c.rotate((K ? sd * K.turn : 0) * R_); c.translate(-W / 2, -ky);
    const sx = sd < 0 ? 0 : k.width / 2; c.drawImage(k, sx, 0, k.width / 2, k.height * 0.515, x0 + (sd < 0 ? 0 : kw / 2), y0, kw / 2, kh * 0.515); c.restore();
  }
  c.restore();
}

// the affine map taking source triangle s to destination triangle d (both [[x,y]×3]) → [a,b,c,d,e,f] for ctx.transform
function triMap(s, d) {
  const [[x0, y0], [x1, y1], [x2, y2]] = s, [[u0, v0], [u1, v1], [u2, v2]] = d;
  const den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(den) < 1e-9) return null;
  const a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / den, cc = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / den;
  const b = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / den, dd = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / den;
  return [a, b, cc, dd, u0 - a * x0 - cc * y0, v0 - b * x0 - dd * y0];
}
// a triangle grown by px (so the two halves of a strip meet without a hairline)
const grow = (tri, px) => {
  const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
  return tri.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) / l * px, y + (y - cy) / l * px]; });
};
let scratch = null;
/** the cloth in card coordinates: upright (Raivat Heritage everywhere, every top / bottom flap), or the weave turned
 *  90° on the Sunrise / Ember side flaps (ny.css does the same) */
function clothFill(c, R, W, H, id) {
  const side = FLAPS[id].ax === 'x';
  if (side && !R.upright) { c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 2); coverImg(c, R.fab, -H / 2, -W / 2, H, W); c.restore(); }
  else if (side) { const [S, ix, iy] = UPRIGHT_SIDE[id]; c.drawImage(R.fab, ix * W, iy * H, S * W, S * H); }
  else coverImg(c, R.fab, 0, 0, W, H);
}
/** one flap: its 3 strips turned up about their hinges toward the viewer (fp: unfold.js flap pose; null = lying
 *  flat), seen in the same perspective as the live card (perspective U.persp × W from the card's middle) */
function drawFlap(c, R, W, H, id, fp) {
  const f = FLAPS[id], S = strips(id), ax = f.ax === 'y', len = ax ? H : W, pz = U.persp * W, RAD = Math.PI / 180;
  const along = d => (ax ? [W / 2, f.h * H + f.sg * d] : [f.h * W + f.sg * d, H / 2]);      // a point d px from the hinge
  const grad = (x, d0, d1, stops) => { const [p0, p1] = [along(d0), along(d1)], g = x.createLinearGradient(p0[0], p0[1], p1[0], p1[1]); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const statA = d => 0.4 * clamp((d / (f.L * len) - 0.536) / 0.464);                     // the closed flap's depth shade
  if (!fp || fp.a.every(v => v === 0)) {                                                    // closed: the flat triangle
    const p = new Path2D(), [h0, h1] = ax ? [[0, f.h * H], [W, f.h * H]] : [[f.h * W, 0], [f.h * W, H]];
    p.moveTo(...h0); p.lineTo(...h1); p.lineTo(f.tip[0] * W, f.tip[1] * H); p.closePath();
    c.save(); c.clip(p); clothFill(c, R, W, H, id); c.fillStyle = grad(c, 0, f.L * len, [[0, `rgba(0,0,0,${statA(0)})`], [1, `rgba(0,0,0,${statA(f.L * len)})`]]); c.fill(p); c.restore();
    return;
  }
  if (fp.op <= 0.002) return;
  scratch ||= document.createElement('canvas');
  if (scratch.width !== W || scratch.height !== H) { scratch.width = W; scratch.height = H; }
  const x = scratch.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
  // the chain of strips in 3D (pos: along the flap's axis, z: toward the viewer), then the perspective projection
  let pos = f.h * len, z = 0;
  const proj = (al, lat, zz) => { const k = pz / (pz - zz); return ax ? [W / 2 + (lat - W / 2) * k, H / 2 + (al - H / 2) * k] : [W / 2 + (al - W / 2) * k, H / 2 + (lat - H / 2) * k]; };
  S.forEach((st, i) => {
    const th = fp.a[i] * RAD, d0 = st.d0 * len, d1 = st.d1 * len, ln = d1 - d0, src = st.pts.map(([px, py]) => [px * W, py * H]);
    const dst = src.map(([px, py], j) => { const lat = ax ? px : py, dd = j < 2 ? 0 : ln; return proj(pos + f.sg * dd * Math.cos(th), lat, z + dd * Math.sin(th)); });
    const tris = i < 2 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];                              // the last strip is the tip triangle
    for (const tr of tris) {
      const m = triMap(tr.map(j => src[j]), tr.map(j => dst[j])); if (!m) continue;
      const g = grow(tr.map(j => dst[j]), 0.7);
      x.save(); x.beginPath(); x.moveTo(...g[0]); x.lineTo(...g[1]); x.lineTo(...g[2]); x.closePath(); x.clip(); x.transform(...m); clothFill(x, R, W, H, id); x.restore();
    }
    // the shading, once over the whole strip: depth shade, crease + turn shade, and the light riding over the bend
    const m = triMap([src[0], src[1], src[2]], [dst[0], dst[1], dst[2]]);
    if (m) {
      x.save(); x.beginPath(); dst.forEach((p, j) => (j ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.clip(); x.transform(...m);
      x.fillStyle = grad(x, d0, d1, [[0, `rgba(0,0,0,${statA(d0)})`], [1, `rgba(0,0,0,${statA(d1)})`]]); x.fillRect(-W, -H, W * 3, H * 3);
      x.globalAlpha = fp.dark[i]; x.fillStyle = grad(x, d0, d1, [[0, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,.27)']]); x.fillRect(-W, -H, W * 3, H * 3);
      const lc = d0 + ln * fp.pos[i], bw = ln * 0.24;
      x.globalAlpha = fp.lit[i]; x.fillStyle = grad(x, lc - bw, lc + bw, [[0, 'rgba(255,241,208,0)'], [0.5, 'rgba(255,241,208,1)'], [1, 'rgba(255,241,208,0)']]); x.fillRect(-W, -H, W * 3, H * 3);
      x.restore();
    }
    pos += f.sg * ln * Math.cos(th); z += ln * Math.sin(th);
  });
  c.save(); c.globalAlpha *= fp.op; c.drawImage(scratch, 0, 0); c.restore();
}
function foldLines(c, W, H, a) {                                    // the closed bundle's fold lines (ny.css .folds)
  if (a <= 0.002) return;
  const segs = [[[0, 0], [50, 56], [100, 0]], [[0, 100], [43.5, 51.3]], [[42, 50], [100, 100]]];
  const path = () => { c.beginPath(); for (const s of segs) s.forEach(([x, y], i) => (i ? c.lineTo(x * W / 100, y * H / 100) : c.moveTo(x * W / 100, y * H / 100))); };
  c.save(); c.globalAlpha *= a; c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = W * 0.016; path(); c.stroke();
  c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = W * 0.005; path(); c.stroke();
  c.strokeStyle = 'rgba(255,246,220,.5)'; c.lineWidth = Math.max(1, W * 0.0026); c.translate(0, -H * 0.0025); path(); c.stroke();
  c.restore();
}

function bundleWrap(c, R, W, H, t, sway) {                    // t: seconds since the reveal began (< 0 = still tied); unfold.js
  if (!R.fab) return;
  const P = t >= 0 ? pose(t) : null;
  if (P && t >= U.total) return;
  c.save();
  if (P && P.shadow.op > 0.002) {                              // the cloth's soft shadow on the card, lifting away
    c.save(); c.globalAlpha = P.shadow.op; c.translate(W / 2, H / 2); c.scale(P.shadow.sc, P.shadow.sc); c.translate(-W / 2, -H / 2);
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.5); g.addColorStop(0, 'rgba(0,0,0,.19)'); g.addColorStop(1, 'rgba(0,0,0,.72)');
    c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  }
  if (P) c.translate(P.wobble[0] * W, P.wobble[1] * W);
  // the flaps: the WebGL cloth mesh (cloth.js, the live card's renderer) while they move; 2D strips without WebGL
  const gl = P ? sharedCloth() : null;
  if (gl) { const m = c.getTransform(); gl.draw(t, W, H, Math.max(1, Math.hypot(m.a, m.b)), R.fab, { upright: R.upright }); c.drawImage(gl.gl.canvas, 0, 0, W, H); }
  else for (const id of DRAW_ORDER) drawFlap(c, R, W, H, id, P ? P.flaps[id] : null);
  foldLines(c, W, H, P ? P.folds : 1);
  const K = P ? P.knot : null, ky = H / 2, op = K ? K.op : 1;
  if (op > 0.002) {
    c.save(); c.globalAlpha *= op;
    if (K) { c.translate(W / 2, ky + K.ty * W); c.scale(K.sc, K.sc); c.translate(-W / 2, -ky); }
    if (R.knot) heritageKnot(c, R, W, ky, K, sway);
    else {
      const kx = W / 2, kr = W * 0.09, R_ = Math.PI / 180;
      for (const [ox, ph, sd] of [[-0.46, 0, -1], [0.54, 0.6, 1]]) {         // the tassels: drop and swing once untied
        const ang = (K ? K.swing * Math.cos(ph * 3) : 4 * Math.sin(sway * 2 + ox * 3)) * R_;
        c.save(); c.translate(W * (0.5 + ox * 0.17) + (K ? sd * K.apart * 0.6 * W : 0), ky + W * 0.02 + (K ? K.drop * W : 0)); c.rotate(ang);
        c.strokeStyle = '#d9b468'; c.lineWidth = Math.max(1.5, W * 0.004); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, W * 0.2); c.stroke();
        const tw = W * 0.045, th = W * 0.09; for (let i = 0; i < 6; i++) { c.fillStyle = ['#b3242b', '#e9cf8f', '#1e3a72', '#e9cf8f', '#b3242b', '#1e3a72'][i]; c.fillRect(-tw / 2 + i * tw / 6, W * 0.2, tw / 6, th); }
        c.restore();
      }
      c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = W * 0.04;
      for (const [ex, rot, sd] of [[-kr, -0.42, -1], [kr, 0.42, 1]]) {      // the two loops pull apart
        c.save(); c.translate(kx + ex + (K ? sd * K.apart * W : 0), ky); c.rotate(rot + (K ? sd * K.turn * R_ : 0)); c.beginPath(); c.ellipse(0, 0, kr * 0.62, kr * 0.42, 0, 0, 7); c.clip(); coverImg(c, R.fab, -kr, -kr, kr * 2, kr * 2); c.restore();
      }
      c.beginPath(); c.arc(kx, ky, kr, 0, 7); c.clip(); coverImg(c, R.fab, kx - kr * 3, ky - kr * 3, kr * 6, kr * 6);
      const sh = c.createRadialGradient(kx - kr * 0.3, ky - kr * 0.35, 0, kx, ky, kr); sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = sh; c.fillRect(kx - kr, ky - kr, kr * 2, kr * 2);
      c.restore();
    }
    c.restore();
  }
  const tg = P ? P.tag : 1;
  if (tg > 0.002) { c.save(); c.globalAlpha *= tg; drawTag(c, W, R.knot ? W * 0.66 : W * 0.56, ky + (R.knot ? W * 0.2 : W * 0.12), tagName(R), -8); c.restore(); }
  c.restore();
}
function curtainWrap(c, R, W, H, p, sway) {                    // two halves part with a cloth wave; warm light floods
  if (p >= 1 || !R.fab) return;
  const e = ease(p), dx = e * W * 0.62, sk = Math.sin(p * Math.PI) * 0.03 + (p ? 0 : 0.006 * Math.sin(sway * 1.5)), sx = 1 - 0.22 * e;
  if (p === 0) { const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.05); g.addColorStop(0, 'rgba(255,227,160,.95)'); g.addColorStop(1, 'rgba(255,179,77,0)'); c.save(); c.scale(1, H / (W * 0.1)); c.fillStyle = g; c.fillRect(W * 0.44, 0, W * 0.12, W * 0.1); c.restore(); }
  for (const side of [-1, 1]) {
    c.save(); c.globalAlpha = 1 - 0.8 * clamp((p - 0.7) / 0.3);
    const hx = side < 0 ? 0 : W; c.translate(hx + side * -0 + (side < 0 ? -dx : dx), 0); c.transform(sx, side * sk, 0, 1, 0, 0);
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = W * 0.05;
    const sw = R.fab.width / 2, x0 = side < 0 ? 0 : -W * 0.505;
    c.drawImage(R.fab, side < 0 ? 0 : sw, 0, sw, R.fab.height, x0, 0, W * 0.505, H);
    c.restore();
  }
  if (p > 0) { const a = Math.sin(clamp(p / 0.9) * Math.PI), g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.7); g.addColorStop(0, `rgba(255,241,204,${a})`); g.addColorStop(0.4, `rgba(255,207,122,${0.6 * a})`); g.addColorStop(1, 'rgba(255,207,122,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (p < 0.2) { c.save(); c.globalAlpha = 1 - p / 0.2; drawTag(c, W, W * 0.37, H / 2 - W * 0.08, tagName(R), -3); c.restore(); }
}
function foilWrap(c, R, W, H, p) {
  if (p >= 1) return;
  c.save(); c.globalAlpha = 1 - ease(p);
  const g = c.createLinearGradient(0, 0, W, H); [['#7a5a22', 0], ['#e9cf8f', 0.25], ['#b48a42', 0.45], ['#fbecc0', 0.6], ['#9a7230', 0.8], ['#e3c27e', 1]].forEach(([col, o]) => g.addColorStop(o, col));
  c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(70,45,12,.85)'; c.textAlign = 'center';
  c.font = `${W * 0.05}px Cinzel, serif`; c.fillText(R.cfg.who === 'all' ? 'A WISH FOR' : 'A GIFT FOR', W / 2, H * 0.4);
  c.font = `${W * 0.13}px "Great Vibes", cursive`; c.fillText(tagName(R), W / 2, H * 0.5); c.restore();
}
/** the closed wrapping (t < REVEAL) and its opening, by kind; sway = a gentle idle movement (teaser) */
function drawWrap(c, R, W, H, t, sway = 0) {
  const s0 = t - REVEAL;
  if (R.wrap === 'bundle') return bundleWrap(c, R, W, H, s0 < 0 ? -1 : s0, sway);
  if (R.wrap === 'curtain') return curtainWrap(c, R, W, H, s0 < 0 ? 0 : clamp(s0 / 1.1), sway);
  if (R.wrap === 'foil') return foilWrap(c, R, W, H, s0 < 0 ? 0 : clamp(s0 / 0.8));
  if (R.cfg.ribbon === 'loom' && R.th) return loomRibbon(c, R, W, H, clamp(s0 / 1.1), sway);
  return ribbon(c, R, W, H, clamp(s0 / 1.1), sway);
}

export function drawCard(c, W, H, R, t, { video = false, compact = false } = {}) {
  let z = R.scene ? sceneZoom(t) : 1 + 0.04 * clamp(t / VIDEO_SECONDS); const tc = t - (R.extra || 0);    // tc: the card's own time (after its wrapping)
  if (R.wrap === 'bundle') z *= pose(t - REVEAL).card / 0.97;    // the card under the cloth scales 0.97 → 1 as it lifts (as live)
  cover(c, R.bg, W, H, z);
  const open = clamp((tc - REVEAL - 0.2) / 1.2);
  if (open < 1) { c.fillStyle = `rgba(0,0,0,${0.3 * (1 - open)})`; c.fillRect(0, 0, W, H); }
  if (R.scene) drawScene(c, W, H, R.scene, t, z);
  fullPhoto(c, R, W, H, clamp((tc - REVEAL - 0.4) / 1.0));
  if (R.scene) scenePhoto(c, R, W, H, clamp((tc - REVEAL - 0.3) / 2.2));
  twinkles(c, R, W, H, t, R.scene ? z : 1);
  scrim(c, R, W, H, clamp((tc - REVEAL - 0.35) / 1.4));
  words(c, R, W, H, tc, { compact });
  particles(c, R, W, H, tc);
  sweep(c, W, H, (tc - REVEAL - 0.35) / 1.4);
  sweep(c, W, H, (t - 6.8) / 1.4);
  drawWrap(c, R, W, H, t, 0);
  watermark(c, W, H);
  if (video) endFrame(c, W, H, clamp((t - (VIDEO_SECONDS - 1.5)) / 0.6));
}
export function drawOpen(c, W, H, R, t, { compact = false, loop = 3.5, gif = false } = {}) {
  cover(c, R.bg, W, H);
  if (R.scene) drawScene(c, W, H, R.scene, t, 1, { lite: gif });
  fullPhoto(c, R, W, H, 1);
  if (R.scene) scenePhoto(c, R, W, H, 1);
  twinkles(c, R, W, H, t);
  scrim(c, R, W, H, 1);
  words(c, R, W, H, 99, { compact });
  sweep(c, W, H, t / loop * 1.25 - 0.1);
  watermark(c, W, H);
}
export function drawTeaser(c, W, H, R, t) {
  cover(c, R.bg, W, H); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, W, H);
  if (R.scene) drawScene(c, W, H, R.scene, t);
  twinkles(c, R, W, H, t);
  // the closed wrapping, gently moving; a cloth bundle then unfolds at TEASER_UNFOLD with the live card's timing
  // (only the card art shows under it: the words and the photo stay for the real link)
  const un = R.wrap === 'bundle' && t >= TEASER_UNFOLD;
  drawWrap(c, R, W, H, un ? REVEAL + t - TEASER_UNFOLD : 0, R.wrap === 'ribbon' ? 2 * Math.sin(t * 2.6) : t);
  sweep(c, W, H, ((t - 0.6) % 2.6) / 2.6);
  const all = R.cfg.who === 'all';
  c.save(); c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = W * 0.03;
  c.fillStyle = '#f6e2ad'; c.font = `500 ${W * 0.05}px Cinzel, serif`; c.fillText(`FOR ${all ? 'YOU' : (R.cfg.to || '').toUpperCase()}`, W / 2, H * 0.86);
  c.fillStyle = '#e9dcc0'; c.font = `italic 500 ${W * 0.045}px "Cormorant Garamond", serif`; c.fillText('a New Year gift is waiting · tap the link', W / 2, H * 0.9);
  c.restore(); watermark(c, W, H);
}
