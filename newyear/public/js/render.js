// render.js: the card drawn on a canvas at any moment of its timeline: for the Status video (MP4), the card image
// (PNG), the GIF and the teaser. Same art, colours and words as the live card (card.js), laid out the same way.
//
//   const R = await prepare(card, cfg, photoSrc)        loads the art, photo, twinkle points and fonts
//   drawCard(ctx, W, H, R, t, { video, compact })       t in seconds: 0–1 wrapped, ribbon off at 1.0, words from 1.5,
//                                                        fireworks, end frame "Make yours" in the last 1.5 s (video)
//   drawTeaser(ctx, W, H, R, t)                          the wrapped gift only (never the surprise)
//   drawOpen(ctx, W, H, R, t)                            the opened card, looping shimmer (GIF), t ≥ 0
import { asset, twinkle } from './cards.js';

export const VIDEO_SECONDS = 10, REVEAL = 1.0;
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
  R.bursts = BOOMS.map(([tb, xf, yf, b]) => ({ tb, xf, yf, c: r() < 0.5 ? '247,214,140' : '255,240,205', p: Array.from({ length: Math.round(70 * b) }, (_, i) => { const ang = i / Math.round(70 * b) * 6.283 + r() * 0.1; const s = (2.2 + r() * 1.6) * b; return { vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, d: 0.009 + r() * 0.006, r: 1.1 + r() * 1.2 }; }) }));
  R.dust = Array.from({ length: 140 }, () => { const a = r() * 6.283, s = r() * 6; return { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, d: 0.006 + r() * 0.012, r: 0.6 + r() * 2.2, c: r() < 0.2 ? '255,250,235' : '240,205,130' }; });
  R.tws = R.tw.map(p => ({ x: p[0], y: p[1], r: p[2], b: p[3], s: 0.8 + r() * 1.6, ph: r() * 6.28 }));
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
function twinkles(c, R, W, H, t) {
  const s = sprite(); c.save(); c.globalCompositeOperation = 'lighter';
  // the art is drawn 'cover' into W×H: map the 9:16 art coordinates into this frame
  const k = Math.max(W / 1080, H / 1920), ox = (W - 1080 * k) / 2, oy = (H - 1920 * k) / 2;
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
  const s = R.text.scrim || '', light = /radial/.test(s), m = /#([0-9a-f]{6})/i.exec(s), col = m ? m[1] : '000000';
  const rgb = [0, 2, 4].map(i => parseInt(col.slice(i, i + 2), 16)).join(',');
  c.save(); c.globalAlpha = a;
  if (light) { const g = c.createRadialGradient(W / 2, H * 0.38, 0, W / 2, H * 0.38, W * 0.9); g.addColorStop(0, `rgba(${rgb},.8)`); g.addColorStop(0.6, `rgba(${rgb},.5)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; }
  else { const g = c.createLinearGradient(0, 0, 0, H * 0.85); g.addColorStop(0, `rgba(${rgb},.8)`); g.addColorStop(0.55, `rgba(${rgb},.6)`); g.addColorStop(0.78, `rgba(${rgb},.4)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; }
  c.fillRect(0, 0, W, H); c.restore();
}
function wrapLines(c, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines.slice(0, 6);
}

/** the words (2027, Happy New Year, photo, name, message, from); each part's progress comes from t (Infinity = all shown) */
// the whole block (2027 → from-line) is centred in the card's safe area (top 6% … bottom 90%: the watermark and the
// decorations below stay clear); a short message gets a 15% larger photo. Same rules as the live card (ny.css .msg).
export const SAFE = [0.06, 0.9];
const isShort = cfg => String(cfg.note || '').length <= 70;
const photoD = (R, U, compact) => (compact ? 0.24 : 0.32) * U * (isShort(R.cfg) ? 1.15 : 1);
function blockHeight(c, R, U, compact) {
  const s = 0.86 * U / 760, ms = (R.ph ? 0.046 : 0.054) * U;
  c.save(); c.font = `italic 500 ${ms}px "Cormorant Garamond", serif`; const n = wrapLines(c, R.cfg.note, 0.78 * U).length; c.restore();
  return 0.2 * U + 0.01 * U + 130 * s + 0.01 * U + (R.ph ? photoD(R, U, compact) + 0.01 * U : 0.02 * U)
    + 0.03 * U + 0.05 * U * 1.3 + 0.015 * U + ms * (0.4 + n * 1.35) + (R.cfg.from ? 0.01 * U + 0.07 * U * 1.25 : 0);
}
function words(c, R, W, H, t, { compact = false } = {}) {
  const T = R.text, cfg = R.cfg, all = cfg.who === 'all', U = W;      // sizes follow the card width, as in the CSS
  const top = SAFE[0] * H, avail = (SAFE[1] - SAFE[0]) * H;
  let y = top + Math.max(0, (avail - blockHeight(c, R, U, compact)) / 2);
  c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  // 2027: four stamped digits with a moving foil shine
  const fs = 0.2 * U; c.font = `700 ${fs}px Cinzel, serif`;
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
  const hs = 96 * (0.86 * U / 760), hp = clamp((t - 2.2) / 2.0);
  if (hp > 0) {
    const yb = y + 100 * (0.86 * U / 760);                  // the baseline, as in the live card's SVG
    c.save(); c.beginPath(); c.rect(W / 2 - 0.47 * U, yb - hs * 1.15, 0.94 * U * ease(hp), hs * 1.6); c.clip();
    c.font = `${hs}px "Great Vibes", cursive`; c.fillStyle = T.t1 || '#f6e2ad'; c.fillText('Happy New Year', W / 2, yb); c.restore();
  }
  y += 130 * (0.86 * U / 760) + 0.01 * U;
  // photo in a gold ring
  if (R.ph) {
    const d = photoD(R, U, compact), p = clamp((t - 3.4) / 0.9);
    if (p > 0) {
      const sc = 0.6 + 0.4 * backOut(p), cx = W / 2, cy = y + d / 2, r = d / 2 * sc;
      c.save(); c.globalAlpha = clamp(p * 1.5);
      const rg = c.createConicGradient ? c.createConicGradient(t * 1.05, cx, cy) : null;
      if (rg) { [R.foil[0], R.foil[1], R.foil[2], R.foil[1], R.foil[0]].forEach((col, i) => rg.addColorStop(i / 4, col)); c.fillStyle = rg; } else c.fillStyle = R.foil[1];
      c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.fillStyle = '#0b0a0b'; c.beginPath(); c.arc(cx, cy, r * 0.92, 0, 7); c.fill();
      c.beginPath(); c.arc(cx, cy, r * 0.88, 0, 7); c.clip();
      const k = Math.max(2 * r * 0.88 / R.ph.width, 2 * r * 0.88 / R.ph.height); c.drawImage(R.ph, cx - R.ph.width * k / 2, cy - R.ph.height * k / 2, R.ph.width * k, R.ph.height * k);
      c.restore();
    }
    y += d + 0.01 * U;
  } else y += 0.02 * U;
  const up = (t0, dur) => { const p = clamp((t - t0) / dur); return [ease(p), (1 - ease(p)) * 12 * U / 300]; };
  const base = R.ph ? 0 : -0.6;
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
export function drawCard(c, W, H, R, t, { video = false, compact = false } = {}) {
  const z = 1 + 0.04 * clamp(t / VIDEO_SECONDS);
  cover(c, R.bg, W, H, z);
  const open = clamp((t - REVEAL - 0.2) / 1.2);
  if (open < 1) { c.fillStyle = `rgba(0,0,0,${0.3 * (1 - open)})`; c.fillRect(0, 0, W, H); }
  twinkles(c, R, W, H, t);
  scrim(c, R, W, H, clamp((t - REVEAL - 0.35) / 1.4));
  words(c, R, W, H, t, { compact });
  particles(c, R, W, H, t);
  sweep(c, W, H, (t - REVEAL - 0.35) / 1.4);
  sweep(c, W, H, (t - 6.5) / 1.4);
  ribbon(c, R, W, H, clamp((t - REVEAL) / 1.1), 0);
  watermark(c, W, H);
  if (video) endFrame(c, W, H, clamp((t - (VIDEO_SECONDS - 1.5)) / 0.6));
}
export function drawOpen(c, W, H, R, t, { compact = false, loop = 3.5 } = {}) {
  cover(c, R.bg, W, H);
  twinkles(c, R, W, H, t * (6.283 / loop) / 1.6 * 1.6);
  scrim(c, R, W, H, 1);
  words(c, R, W, H, 99, { compact });
  sweep(c, W, H, t / loop * 1.25 - 0.1);
  watermark(c, W, H);
}
export function drawTeaser(c, W, H, R, t) {
  cover(c, R.bg, W, H); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 0, W, H);
  twinkles(c, R, W, H, t);
  ribbon(c, R, W, H, 0, 2 * Math.sin(t * 2.6));
  sweep(c, W, H, ((t - 0.6) % 2.6) / 2.6);
  const all = R.cfg.who === 'all';
  c.save(); c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = W * 0.03;
  c.fillStyle = '#f6e2ad'; c.font = `500 ${W * 0.05}px Cinzel, serif`; c.fillText(`FOR ${all ? 'YOU' : (R.cfg.to || '').toUpperCase()}`, W / 2, H * 0.86);
  c.fillStyle = '#e9dcc0'; c.font = `italic 500 ${W * 0.045}px "Cormorant Garamond", serif`; c.fillText('a New Year gift is waiting · tap the link', W / 2, H * 0.9);
  c.restore(); watermark(c, W, H);
}
