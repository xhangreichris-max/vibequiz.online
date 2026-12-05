// render.js: draw(ctx, W, H, T, t, opts): the whole Pro card at time t (ms). A pure function of
// (T, t, opts): no clock, no Math.random (seeded rnd only), no globals. The live player and the
// MP4 export (Phase C) both call this. Port of the approved demo (lab/pro-demo.html).
//
// opts: tilt {x,y} (-1..1 parallax), wm (free watermark), noParticles (reduced motion),
//       only: ['bg'|'glow'|'frame'|'corner'] draws just those card layers (safe-zone check, lab/pro-safe.html),
//       seal {angle, hint} (interactive reveal: the user's twist instead of the auto twist)

import { cinzel, cormorant, pinyon, ui } from './fonts.js';
import { rnd } from './timeline.js';

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, prog = (t, s, d) => cl((t - s) / d);
const sOut = x => { x = cl(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const oCub = x => 1 - Math.pow(1 - cl(x), 3), io = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

// ---------- sprite (built once) ----------
let STAR = null;
function star() {
  if (STAR) return STAR;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(64, 64) : Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(255,240,190,.9)'); g.addColorStop(0.5, 'rgba(255,215,120,.2)'); g.addColorStop(1, 'rgba(255,210,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = 'rgba(255,250,225,.9)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(32, 2); x.lineTo(32, 62); x.moveTo(2, 32); x.lineTo(62, 32); x.stroke();
  return (STAR = c);
}

// flourish paths (lengths measured once; 260 if the browser can't measure)
const FLOUR = ['M4 10 C40 10 52 3 72 6 C86 8 90 13 100 10 C110 7 114 3 128 6 C148 10 160 10 196 10', 'M93 10 Q100 1 107 10 Q100 19 93 10Z'];
let FP = null;
function flourishes() {
  if (FP) return FP;
  let sv = null;
  try { sv = document.createElementNS('http://www.w3.org/2000/svg', 'path'); } catch (e) {}
  return (FP = FLOUR.map(d => { let len = 260; if (sv && sv.getTotalLength) { sv.setAttribute('d', d); try { len = sv.getTotalLength(); } catch (e) {} } return { p: new Path2D(d), len }; }));
}

/** Shrink a font size until `text` fits `maxW` (canvas font set by fontFn(px)). */
function fitSize(c, text, fontFn, px, maxW) {
  c.font = fontFn(px);
  const w = c.measureText(text).width;
  return w > maxW ? px * maxW / w : px;
}

// Text safe zone (keeps text clear of the corner garlands): names max 66% of the width, signature max 60%.
const NAME_MAX = 0.66, SIG_MAX = 0.60;

// Corner art reach: for each row of the corner image, how far its opaque part sticks out
// (fraction of the image width, measured from its outer edge). Measured once per image.
const REACH = new WeakMap();
function cornerReach(img) {
  if (!img) return null;
  if (REACH.has(img)) return REACH.get(img);
  const w = 120, h = Math.max(1, Math.round(120 * img.height / img.width));
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, rows = new Float32Array(h);
  for (let r = 0; r < h; r++) { let m = 0; for (let c = w - 1; c >= 0; c--) if (d[(r * w + c) * 4 + 3] > 40) { m = (c + 1) / w; break; } rows[r] = m; }
  REACH.set(img, rows);
  return rows;
}

/**
 * Half-width that text centred on the card can use between canvas rows y0..y1 without running under
 * a corner garland (top-left corner limits the left side, bottom-right corner the right side; text is
 * centred, so the tighter side wins). `margin` = clear space, incl. the tilt parallax (max 2.5u).
 */
function safeHalf(T, W, H, y0, y1, margin) {
  const CO = T.th.co, rows = cornerReach(CO);
  if (!rows) return W / 2;
  const cw = W * (T.th.extra.corner || 0.46) * Math.min(1, CO.width / CO.height), ch = cw * CO.height / CO.width, n = rows.length;
  const tlX = -0.03 * W, tlY = -0.015 * H;                         // top-left corner at rest
  const brX = W + 0.03 * W - cw, brY = H + 0.015 * H - ch;          // bottom-right corner (rotated 180°)
  let half = W / 2;
  for (let y = y0; y <= y1; y += Math.max(1, (y1 - y0) / 12)) {
    const r1 = Math.floor((y - tlY) / ch * n);                       // top-left: row from its top
    if (r1 >= 0 && r1 < n && rows[r1] > 0) half = Math.min(half, W / 2 - (tlX + rows[r1] * cw) - margin);
    const r2 = Math.floor((1 - (y - brY) / ch) * n);                 // bottom-right: image is upside down
    if (r2 >= 0 && r2 < n && rows[r2] > 0) half = Math.min(half, (brX + cw - rows[r2] * cw) - W / 2 - margin);
  }
  return Math.max(W * 0.18, half);                                    // never squeeze text to nothing
}

// ---------- layout (memoised per T and canvas size; deterministic) ----------
const LAYOUT = new WeakMap();
function lay(T, W, H, c) {
  let m = LAYOUT.get(T);
  if (!m) LAYOUT.set(T, m = new Map());
  const key = W + 'x' + H;
  if (m.has(key)) return m.get(key);
  const L = {}, u = W / 100, k = W / 380;
  c.save();
  // name: shrink into the safe zone if long
  const M = 2.5 * u + 1.5 * u;   // clear space: tilt parallax + a little air
  L.nfs = 8.6 * u;
  const SAFE = T.th.extra.safe || {};   // per-theme caps where the background itself has painted decoration
  const nameMax = Math.min((SAFE.name || NAME_MAX) * W, 2 * safeHalf(T, W, H, H * T.y.name, H * T.y.name + 8.6 * u, M));
  c.font = cinzel(L.nfs);
  let tw = T.nameUnits.reduce((a, ch) => a + c.measureText(ch).width, 0);
  if (tw > nameMax) { L.nfs *= nameMax / tw; c.font = cinzel(L.nfs); tw = T.nameUnits.reduce((a, ch) => a + c.measureText(ch).width, 0); }
  L.nameW = T.nameUnits.map(ch => c.measureText(ch).width); L.nameX = W / 2 - tw / 2;
  { const kMax = Math.min((SAFE.kick || 1) * W, 2 * safeHalf(T, W, H, H * T.y.kick, H * T.y.kick + 4.2 * u, M)); c.font = cinzel(2.7 * u); const kw = c.measureText('A CHRISTMAS WISH FOR').width + 19 * 0.86 * u; L.kfs = kw > kMax ? 2.7 * u * kMax / kw : 2.7 * u; }
  c.font = cinzel(9.4 * u); L.merry = [...'MERRY'].map(ch => c.measureText(ch).width + 0.75 * u); L.merryX = W / 2 - L.merry.reduce((a, b) => a + b, 0) / 2 + 0.37 * u;
  c.font = pinyon(17.5 * u); L.xW = c.measureText('Christmas').width;
  // message: wrap to 70% width; shrink until it fits in max 4 lines above the signature
  const maxW = Math.min(70 * u, (SAFE.msg || 1) * W, 2 * safeHalf(T, W, H, H * T.y.msg, H * (T.y.sig + 0.01), M)), maxH = (T.y.sig - T.y.msg + 0.01) * H;   // the demo's message may touch the top of the signature area; not more
  let fs = 4.35 * u, lines, lw, sp;
  for (let tries = 0; tries < 24; tries++) {
    c.font = cormorant(fs); sp = c.measureText(' ').width * 1.25; lines = [[]]; lw = [0];
    let widest = 0;
    T.words.forEach(w => { const ww = c.measureText(w).width; widest = Math.max(widest, ww); let i = lines.length - 1; if (lw[i] + ww > maxW && lines[i].length) { lines.push([]); lw.push(0); i++; } lines[i].push({ w, ww }); lw[i] += ww + sp; });
    if ((lines.length <= 4 && lines.length * fs * 1.36 <= maxH && widest <= maxW) || fs < 2.4 * u) break;
    fs *= 0.93;
  }
  L.mfs = fs; L.msg = [];
  lines.forEach((ln, li) => { let x = W / 2 - (lw[li] - sp) / 2; ln.forEach(o => { L.msg.push({ w: o.w, x, y: H * T.y.msg + li * fs * 1.36 }); x += o.ww + sp; }); });
  L.sfs = fitSize(c, '— ' + T.from, pinyon, 11 * u, Math.min((SAFE.sig || SIG_MAX) * W, 2 * safeHalf(T, W, H, H * T.y.sig - 4 * u, H * T.y.sig + 9 * u, M))); c.font = pinyon(L.sfs); L.sigW = c.measureText('— ' + T.from).width;
  c.restore();
  // particles (seeded)
  const R = rnd(99), B = [];
  const burst = (t0, x, y, w, h, n, sp2 = 1) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, v = (R() * 2.6 + 0.6) * k; B.push({ t0, x: x + R() * w, y: y + h * (0.3 + R() * 0.4), vx: Math.cos(a) * v * sp2, vy: Math.sin(a) * v - 1.1 * k, s: (R() * 5 + 3) * k, d: 0.012 + R() * 0.01, g: 0.025 }); } };
  burst(1900, 0, 0, W * 0.4, W * 0.4, 10);
  burst(T.name + T.nameUnits.length * 65 + 500, L.nameX, H * T.y.name, W - 2 * L.nameX, L.nfs, 36);
  for (let q = 0; q < 1; q += 0.018) { const e = io(q); B.push({ t0: T.xmas + q * 1700, x: W / 2 - L.xW / 2 + L.xW * e, y: H * T.y.xmas + 17.5 * u * (0.5 + Math.sin(q * 30) * 0.12), vx: (R() - 0.5) * 0.8 * k, vy: -R() * 0.9 * k, s: (R() * 4 + 2.5) * k, d: 0.025, g: 0.025 }); }
  burst(T.sigEnd + 50, W / 2 - L.sigW / 2, H * T.y.sig, L.sigW, L.sfs, 44, 1.2);
  L.fw = [];
  if (T.pro) {
    [[0.22, 0.2, 400], [0.78, 0.16, 1150], [0.5, 0.1, 1900], [0.3, 0.28, 2700], [0.7, 0.3, 3200]].forEach(([fx, fy, dt], j) => {
      const t0 = T.end + dt, cols = ['255,215,120', '255,120,110', '255,250,235', '150,220,255'];
      L.fw.push({ t0, x: fx * W, y: fy * H });
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + R() * 0.1, v = (2.2 + R() * 1.2) * k; B.push({ t0: t0 + 380, x: fx * W, y: fy * H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: (3 + R() * 3) * k, d: 0.016 + R() * 0.006, g: 0.03, col: cols[j % 4] }); }
    });
  }
  L.B = B;
  L.fp = flourishes();
  m.set(key, L);
  return L;
}

/** Seal geometry in canvas pixels at time t (the player uses this for the twist gesture). */
export function sealGeometry(T, W, H, t) {
  const ew = W * 0.6, eh = ew, ex = W / 2 - ew / 2, ey = H * 0.53 - eh / 2 + lerp(H * 0.07, 0, oCub(prog(t, 0, 750)));
  return { x: ex + ew * T.env.flapTip.x, y: ey + eh * T.env.flapTip.y, size: ew * 0.3 };
}

// ======================================================================================
export function draw(c, W, H, T, t, o = {}) {
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (o.only) c.clearRect(0, 0, W, H); else { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
  if (T.intro && t < T.intro) drawIntro(c, W, H, T, t, o);
  else {
    drawCard(c, W, H, T, t - T.intro, o);
    if (T.intro) { const p = prog(t - T.intro, 0, 700); if (p < 1) { c.fillStyle = `rgba(255,242,205,${1 - oCub(p)})`; c.fillRect(0, 0, W, H); } }
  }
  if (o.wm && !o.only) {   // free video: the watermark stays on for the whole video, reveal included
    const fs = W * 0.032; c.font = ui(fs, 800); const txt = '✨ Made free at vibequiz.online/xmas', tw = c.measureText(txt).width;
    c.fillStyle = 'rgba(20,8,4,.72)'; c.beginPath(); c.roundRect(W / 2 - tw / 2 - fs * 0.8, H * 0.955 - fs * 1.1, tw + fs * 1.6, fs * 2, fs); c.fill();
    c.fillStyle = '#f3cf72'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, H * 0.955 - fs * 0.1);
  }
  c.restore();
}

// ---- reveal intro: envelope, twist the seal, 4 flaps open, card rises ----
function drawIntro(c, W, H, T, t, o) {
  const u = W / 100, k = W / 380, th = T.th, E = T.env;
  const g = c.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.8); g.addColorStop(0, th.extra.dark); g.addColorStop(1, '#070303'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!o.noParticles) { c.fillStyle = 'rgba(255,255,255,.7)'; T.flakes.forEach(f => { const y = ((f.y * H + f.s * W * t / 16.67) % (H + 6)) - 3; c.beginPath(); c.arc(f.x * W + Math.sin(t / 1500 + f.ph) * W * 0.02, y, f.r * W, 0, 7); c.fill(); }); }
  const ew = W * 0.6, eh = ew, ex = W / 2 - ew / 2, ey = H * 0.53 - eh / 2 + lerp(H * 0.07, 0, oCub(prog(t, 0, 750))), tx = ex + ew * E.flapTip.x, ty = ey + eh * E.flapTip.y;
  const a0 = oCub(prog(t, 0, 550)), zoom = io(prog(t, 3050, 750));
  // captions
  {
    c.save(); c.globalAlpha = a0 * (1 - prog(t, 2500, 350)); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = cinzel(3 * u); c.fillStyle = '#f3cf72'; if ('letterSpacing' in c) c.letterSpacing = `${0.6 * u}px`; c.fillText('A CHRISTMAS CARD FOR', W / 2, ey - 17 * u); if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.font = pinyon(fitSize(c, T.to, pinyon, 12 * u, NAME_MAX * W)); c.fillStyle = '#fff1cf'; c.fillText(T.to, W / 2, ey - 9 * u);
    const seg = t < 700 ? [0, '👆 Twist the seal to open'] : t < 1500 ? [700, 'Something special is inside…'] : [1500, 'From ' + T.from + ', with love ✨'];
    c.globalAlpha *= oCub(prog(t, seg[0] + (seg[0] ? 0 : 350), 300)); c.font = ui(fitSize(c, seg[1], ui, 3.5 * u, 0.9 * W));
    c.fillStyle = 'rgba(255,240,210,.9)'; c.fillText(seg[1], W / 2, ey + eh + 8 * u); c.restore();
  }
  c.globalAlpha = a0;
  // envelope body + inside liner
  c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 34 * k; c.shadowOffsetY = 16 * k; c.fillStyle = '#1a0808'; c.fillRect(ex, ey, ew, eh); c.restore();
  if (E.liner) c.drawImage(E.liner, ex, ey, ew, eh);
  { const ig = c.createRadialGradient(tx, ty, ew * 0.2, tx, ty, ew * 0.75); ig.addColorStop(0, 'rgba(0,0,0,0)'); ig.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = ig; c.fillRect(ex, ey, ew, eh); }
  // 4 flaps: top, right, bottom, left; each hinges on its outer edge
  const F = [{ ax: 'y', h: ey, p: [[ex, ey], [ex + ew, ey]] }, { ax: 'x', h: ex + ew, p: [[ex + ew, ey], [ex + ew, ey + eh]] }, { ax: 'y', h: ey + eh, p: [[ex + ew, ey + eh], [ex, ey + eh]] }, { ax: 'x', h: ex, p: [[ex, ey + eh], [ex, ey]] }];
  const S = F.map((_, i) => Math.cos(io(prog(t, 1650 + i * 200, 650)) * Math.PI * 0.86));
  const flap = (f, i) => {
    const s = S[i];
    c.save();
    if (f.ax === 'y') { c.translate(0, f.h); c.scale(1, s); c.translate(0, -f.h); } else { c.translate(f.h, 0); c.scale(s, 1); c.translate(-f.h, 0); }
    c.beginPath(); c.moveTo(f.p[0][0], f.p[0][1]); c.lineTo(f.p[1][0], f.p[1][1]); c.lineTo(tx, ty); c.closePath();
    if (s < 0.999) { c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14 * k; c.fillStyle = 'rgba(0,0,0,.25)'; c.fill(); c.restore(); }
    c.clip();
    if (s >= 0) { if (E.closed) c.drawImage(E.closed, ex, ey, ew, eh); c.fillStyle = `rgba(0,0,0,${(1 - s) * 0.3})`; c.fillRect(ex - ew, ey - eh, ew * 3, eh * 3); }
    else { if (E.liner) c.drawImage(E.liner, ex, ey, ew, eh); c.fillStyle = `rgba(0,0,0,${(1 + s) * 0.5})`; c.fillRect(ex - ew, ey - eh, ew * 3, eh * 3); }
    c.restore();
  };
  F.forEach((f, i) => { if (S[i] < 0) flap(f, i); });
  // card rises out of the open envelope, then fills the screen
  const rise = io(prog(t, 2550, 650));
  if (rise > 0) {
    const cw0 = ew * 0.6, ch0 = cw0 * 16 / 9, s = lerp(0.55, 1, rise), cw = lerp(cw0 * s, W, zoom), chh = lerp(ch0 * s, H, zoom), cx = lerp(W / 2 - cw0 * s / 2, 0, zoom), cy = lerp(ty - ch0 * s / 2 - rise * eh * 0.05, 0, zoom);
    c.save(); c.globalAlpha = a0 * cl(rise * 2); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24 * k * (1 - zoom); c.shadowOffsetY = 12 * k * (1 - zoom);
    if (th.bg) c.drawImage(th.bg, cx, cy, cw, chh); c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = th.colors.script; c.font = pinyon(cw * 0.13); c.fillText('Merry Christmas', cx + cw / 2, cy + chh * 0.42);
    const nm = T.latin ? T.to.toUpperCase() : T.to;
    c.fillStyle = th.colors.name; c.font = cinzel(fitSize(c, nm, cinzel, cw * 0.075, cw * NAME_MAX)); c.fillText(nm, cx + cw / 2, cy + chh * 0.53);
    const gl = c.createRadialGradient(cx + cw / 2, cy + chh / 2, 0, cx + cw / 2, cy + chh / 2, chh * 0.6); gl.addColorStop(0, `rgba(255,240,200,${0.35 * (1 - zoom)})`); gl.addColorStop(1, 'rgba(255,240,200,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(cx, cy, cw, chh); c.restore();
  }
  F.forEach((f, i) => { if (S[i] >= 0) flap(f, i); });
  // gold wax seal: twist (auto, or the user's gesture), crack, halves fall away
  if (t < 2100) {
    const SZ = ew * 0.3, sc = E.sealC, cr = prog(t, 1500, 450);
    const tw = o.seal ? o.seal.angle : io(prog(t, 650, 850)) * Math.PI * 1.25;
    const hairline = o.seal ? o.seal.hint && cr === 0 : t > 1150 && cr === 0;
    const half = side => {
      c.save(); c.translate(tx + side * cr * SZ * 0.55, ty + cr * cr * SZ * 1.3); c.rotate(tw + side * cr * 0.7); c.globalAlpha = a0 * (1 - cr);
      c.beginPath(); c.rect(side < 0 ? -SZ : 0, -SZ, SZ, SZ * 2); c.clip();
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 10 * k; c.shadowOffsetY = 5 * k; if (E.seal) c.drawImage(E.seal, -SZ / 2, -SZ / 2, SZ, SZ); c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.fillStyle = 'rgba(110,66,6,.85)'; c.font = pinyon(SZ * 0.3); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(T.latin ? T.initial.toUpperCase() : T.initial, SZ * (sc.cx - 0.5), SZ * (sc.cy - 0.5) + SZ * 0.02);
      if (hairline) { c.strokeStyle = 'rgba(60,30,0,.85)'; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(0, -SZ * 0.42); c.lineTo(SZ * 0.05, -SZ * 0.12); c.lineTo(-SZ * 0.04, SZ * 0.1); c.lineTo(0, SZ * 0.42); c.stroke(); }
      c.restore();
    };
    half(-1); half(1);
    if (cr > 0 && cr < 1 && !o.noParticles) { const S2 = star(); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = SZ * 0.4 * (1 + cr * 2.5), s = SZ * 0.14 * (1 - cr); c.globalAlpha = 1 - cr; c.drawImage(S2, tx + Math.cos(a) * d - s, ty + Math.sin(a) * d - s, s * 2, s * 2); } c.restore(); }
  }
  c.globalAlpha = 1;
}

// ---- the card ----
function drawCard(c, W, H, T, t, o) {
  const L = lay(T, W, H, c), u = W / 100, cy = H * T.cy, k = W / 380, th = T.th, STAR_ = star();
  const ON = o.only ? new Set(o.only) : null, on = k2 => !ON || ON.has(k2);
  c.save();
  const kz = io(prog(t, 1224, 2176)), sc = lerp(2.15, 1, kz), rot = lerp(-2, 0, kz) * Math.PI / 180;
  c.translate(W / 2, cy); c.rotate(rot); c.scale(sc, sc); c.translate(-W / 2, -cy);
  const px = o.tilt ? o.tilt.x : 0, py = o.tilt ? o.tilt.y : 0;
  if (on('bg')) { const s = lerp(1.08, 1, oCub(prog(t, 0, 4200))); c.save(); c.translate(W / 2 - px * 0.75 * u, H / 2 - py * 0.75 * u); c.scale(s, s); if (th.bg) c.drawImage(th.bg, -W / 2, -H / 2, W, H); c.restore(); }
  if (!ON && !o.noParticles) { c.fillStyle = 'rgba(255,255,255,.75)'; T.flakes.forEach(f => { if (f.front) return; const y = ((f.y * H + f.s * W * t / 16.67) % (H + 6)) - 3; c.beginPath(); c.arc(f.x * W + Math.sin(t / 1600 + f.ph) * W * 0.013, y, f.r * W, 0, 7); c.fill(); }); }
  // photo reel inside the circle
  if (!ON) {
    const d = W * T.pd, r = d / 2, P = T.photos, N = Math.max(1, P.length), seg = N > 1 ? Math.max(2200, (T.card - 1500) / N) : 1e9;
    c.save(); c.beginPath(); c.arc(W / 2, cy, r, 0, 7); c.clip(); c.fillStyle = '#0b1433'; c.fillRect(W / 2 - r, cy - r, d, d);
    const idx = Math.min(N - 1, Math.floor(t / seg)), local = t - idx * seg, fade = N > 1 ? prog(local, 0, 650) : 1;
    const drawP = (i, lt, alpha, blurAmt) => {
      const img = P[i]; if (!img) return;
      const s = lerp(1.25, 1.05, oCub(Math.min(lt, 3000) / 3000)) + cl((lt - 3000) / 9000) * 0.13, iw = img.width, ih = img.height, m = Math.max(d / iw, d / ih) * s, dir = i % 2 ? 1 : -1;
      c.globalAlpha = alpha; if (blurAmt > 0.2 && 'filter' in c) c.filter = `blur(${blurAmt * k}px)`;
      c.drawImage(img, W / 2 - iw * m / 2 + dir * (s - 1) * d * 0.15, cy - ih * m / 2 - (s - 1) * d * 0.1, iw * m, ih * m); c.filter = 'none'; c.globalAlpha = 1;
    };
    if (idx > 0 && fade < 1) drawP(idx - 1, local + seg, 1, 0);
    const b0 = t < 3000 ? lerp(10, 0, oCub(t / 3000)) : 0;
    drawP(idx, idx === 0 ? t : local, idx === 0 ? 1 : oCub(fade), idx === 0 ? b0 : (1 - fade) * 6);
    if (idx === 0 && t < 3000) { c.fillStyle = `rgba(0,0,0,${lerp(0.4, 0, oCub(t / 3000))})`; c.fillRect(W / 2 - r, cy - r, d, d); }
    const g = c.createRadialGradient(W / 2 - r * 0.3, cy - r * 0.44, 0, W / 2 - r * 0.3, cy - r * 0.44, r * 0.9); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(W / 2 - r, cy - r, d, d);
    const g2 = c.createRadialGradient(W / 2, cy, r * 0.6, W / 2, cy, r); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g2; c.fillRect(W / 2 - r, cy - r, d, d);
    c.restore();
  }
  if (!ON) { const p = prog(t, 250, 1500); if (p > 0 && p < 1) { const a = p < 0.35 ? p / 0.35 * 0.95 : 0.95 * (1 - (p - 0.35) / 0.65), s = p < 0.35 ? lerp(0.2, 1, oCub(p / 0.35)) : lerp(1, 1.3, (p - 0.35) / 0.65), R = W * 0.45 * s; c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = a; const g = c.createRadialGradient(W / 2, cy, 0, W / 2, cy, R); g.addColorStop(0, 'rgba(255,246,214,.95)'); g.addColorStop(0.48, 'rgba(255,214,130,.35)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.fillRect(W / 2 - R, cy - R, R * 2, R * 2); c.restore(); } }
  if (on('frame')) { const p = prog(t, 250, 1300); if (p > 0 && th.fr) { const e = sOut(p), br = t > 3500 ? 1 + 0.006 * (1 - Math.cos((t - 3500) / 2600 * Math.PI)) : 1, fw = W * T.fw; c.save(); c.globalAlpha = cl(p * 2.5); c.translate(W / 2 + px * 1.25 * u, cy + py * 1.25 * u); c.rotate(lerp(-14, 0, e) * Math.PI / 180); c.scale(lerp(0.72, 1, e) * br, lerp(0.72, 1, e) * br); c.shadowColor = ON ? 'transparent' : 'rgba(60,20,0,.35)'; c.shadowBlur = 10 * k; c.shadowOffsetY = 6 * k; c.drawImage(th.fr, -fw * th.frame.cx, -fw * th.frame.cy, fw, fw); c.restore(); } }
  if (!ON) { const p = oCub(prog(t, 3200, 800)); if (p > 0) { c.save(); c.beginPath(); c.rect(0, H * T.y.kick, W, 4.2 * u); c.clip(); c.globalAlpha = p; const kk = L.kfs / (2.7 * u); c.font = cinzel(L.kfs); c.fillStyle = th.colors.kicker; c.textAlign = 'center'; c.textBaseline = 'top'; if ('letterSpacing' in c) c.letterSpacing = `${0.86 * u * kk}px`; c.fillText('A CHRISTMAS WISH FOR', W / 2 + 0.43 * u * kk, H * T.y.kick + 0.6 * u + (1 - p) * 4.4 * u); if ('letterSpacing' in c) c.letterSpacing = '0px'; c.restore(); } }
  // name: letter flip (Latin) or whole-word flip (other scripts), auto-shrunk into the safe zone
  if (!ON) {
    const nfs = L.nfs, f = nfs / (8.6 * u);
    c.font = cinzel(nfs); c.fillStyle = th.colors.name; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    let x = L.nameX; const base = H * T.y.name + 7.3 * u * (0.5 + 0.5 * f);
    T.nameUnits.forEach((ch, i) => { const p = prog(t, T.name + i * 65, 800); if (p > 0) { const e = sOut(p), ang = lerp(-95, 0, e) * Math.PI / 180; c.save(); c.globalAlpha = cl(p * 1.6); c.translate(x + L.nameW[i] / 2, base - 3 * u * f); c.scale(1, Math.max(0.03, Math.abs(Math.cos(ang)))); c.translate(0, (1 - e) * 0.45 * nfs); c.fillText(ch, -L.nameW[i] / 2, 3 * u * f); c.restore(); } x += L.nameW[i]; });
  }
  // nativity's cream glow behind the lower text: drawn BEFORE MERRY/Christmas so it never washes over the script
  if ((!ON || on('glow')) && th.extra.glow) { const a = oCub(prog(t, T.msg - 300, 900)); if (a > 0) { c.save(); c.globalAlpha = a * 0.9; c.translate(W / 2, H * (T.y.msg + T.y.sig) / 2 + 2 * u); c.scale(1, 0.62); const g = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.5); g.addColorStop(0, 'rgba(252,244,226,.95)'); g.addColorStop(0.65, 'rgba(252,244,226,.8)'); g.addColorStop(1, 'rgba(252,244,226,0)'); c.fillStyle = g; c.fillRect(-W * 0.5, -W * 0.5, W, W); c.restore(); } }
  if (!ON) { c.font = cinzel(9.4 * u); c.fillStyle = th.colors.merry; c.textAlign = 'left'; let x = L.merryX; const base = H * T.y.merry + 8 * u; [...'MERRY'].forEach((ch, i) => { const p = prog(t, T.t3 + i * 85, 750); if (p > 0) { const e = sOut(p), s = lerp(1.4, 1, e); c.save(); c.globalAlpha = cl(p * 2); c.translate(x + L.merry[i] / 2, base - 3 * u + lerp(-0.9 * 9.4 * u, 0, e)); c.scale(s, s); c.fillText(ch, -L.merry[i] / 2 + 0.37 * u, 3 * u); c.restore(); } x += L.merry[i]; }); }
  if (!ON) { const p = io(prog(t, T.xmas, 1700)); if (p > 0) { const fs = 17.5 * u, x0 = W / 2 - L.xW / 2, yb = H * T.y.xmas + fs * 0.78; c.save(); c.beginPath(); c.rect(x0 - fs * 0.3, yb - fs * 1.1, (L.xW + fs * 0.6) * p, fs * 1.6); c.clip(); c.font = pinyon(fs); c.fillStyle = th.colors.script; c.textAlign = 'center'; c.fillText('Christmas', W / 2, yb);
    if (t > T.xmasEnd + 200) { const q = ((t - T.xmasEnd - 200) % 3200) / 3200; if (q < 0.55) { const bx = lerp(x0 - L.xW * 0.3, x0 + L.xW * 1.3, q / 0.55), g = c.createLinearGradient(bx - L.xW * 0.12, 0, bx + L.xW * 0.12, 0); g.addColorStop(0, 'rgba(255,236,170,0)'); g.addColorStop(0.5, 'rgba(255,236,170,.95)'); g.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = g; c.fillText('Christmas', W / 2, yb); } } c.restore(); } }
  if (!ON) { const fx = W * 0.24, fw = W * 0.52, s = fw / 200; L.fp.forEach((f, i) => { const p = io(prog(t, T.flour + i * 450, 1100)); if (p > 0) { c.save(); c.translate(fx, H * T.y.flour); c.scale(s, s); c.strokeStyle = th.colors.gold; c.lineWidth = 1.5; if (th.goldShadow) { c.shadowColor = th.goldShadow; c.shadowBlur = 1.5; c.shadowOffsetY = 0.6; } c.lineCap = 'round'; c.setLineDash([f.len * p, f.len]); c.stroke(f.p); c.restore(); } }); }
  if (!ON) { c.font = cormorant(L.mfs); c.fillStyle = th.colors.msg; c.textAlign = 'left'; c.textBaseline = 'top';
    L.msg.forEach((w, i) => { const p = prog(t, T.msg + i * 75, 700); if (p > 0) { const e = oCub(p); c.save(); c.globalAlpha = e; if ('filter' in c && e < 0.95) c.filter = `blur(${(1 - e) * 6 * k}px)`; c.fillText(w.w, w.x, w.y + (1 - e) * 0.6 * L.mfs); c.restore(); } }); }
  if (!ON) { const p = io(prog(t, T.sig, 1500)); if (p > 0) { const fs = L.sfs, x0 = W / 2 - L.sigW / 2; c.save(); c.beginPath(); c.rect(x0 - fs * 0.2, H * T.y.sig - fs * 0.4, (L.sigW + fs * 0.4) * p, fs * 1.8); c.clip(); c.font = pinyon(fs); c.fillStyle = th.colors.script; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('— ' + T.from, W / 2, H * T.y.sig + fs * 0.8); c.restore(); } }
  const CO = th.co;
  if (CO && on('corner')) {
    const cw = W * (th.extra.corner || 0.46) * Math.min(1, CO.width / CO.height), ch = cw * CO.height / CO.width;   // per-theme corner scale
    const corner = (start, flip) => {
      const p = prog(t, start, 1300); if (p <= 0) return;
      const e = sOut(p), sw = t > 3500 ? 1.6 * (0.5 - 0.5 * Math.cos((t - 3500) / (flip ? 3600 : 3200) * Math.PI)) * Math.PI / 180 : 0;
      c.save(); c.globalAlpha = cl(p * 2.5);
      if (flip) { c.translate(W + 0.03 * W - cw / 2 + px * 2.5 * u, H + 0.015 * H - ch / 2 + py * 2.5 * u); c.rotate(Math.PI - sw); c.translate(-cw / 2, -ch / 2); } else c.translate(-0.03 * W + px * 2.5 * u, -0.015 * H + py * 2.5 * u);
      c.translate(lerp(-0.4 * cw, 0, e), lerp(-0.4 * ch, 0, e)); c.rotate(lerp(-25, 0, e) * Math.PI / 180 + (flip ? 0 : sw)); const s = lerp(0.8, 1, e); c.scale(s, s);
      c.shadowColor = ON ? 'transparent' : 'rgba(0,0,0,.28)'; c.shadowBlur = 10 * k; c.shadowOffsetY = 8 * k; c.drawImage(CO, 0, 0, cw, ch);   // layer-only mode: the art, not its shadow c.restore();
    };
    corner(1900, false); corner(2150, true);
  }
  if (!ON && t > T.end) { const q = ((t - T.end) % 6500) / 2200; if (q < 1) { const x = lerp(-0.7 * W, 1.7 * W, io(q)), g = c.createLinearGradient(x - W * 0.35, -H * 0.1, x + W * 0.35, H * 0.1); g.addColorStop(0.3, 'rgba(255,244,214,0)'); g.addColorStop(0.5, 'rgba(255,244,214,.22)'); g.addColorStop(0.7, 'rgba(255,244,214,0)'); c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); } }
  if (!ON) { const g = c.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.45, H * 0.75); g.addColorStop(0, 'rgba(40,10,0,0)'); g.addColorStop(1, 'rgba(40,10,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  // particles + finale rockets
  if (!ON && !o.noParticles) {
    c.save(); c.globalCompositeOperation = 'lighter';
    L.fw.forEach(f => { const a = t - f.t0; if (a < 0 || a > 420) return; const q = a / 420, y = lerp(H * 0.98, f.y, oCub(q)); c.globalAlpha = 1; for (let i = 0; i < 6; i++) { const s = (5 - i * 0.6) * k; c.drawImage(STAR_, f.x - s, y + i * 8 * k - s, s * 2, s * 2); } });
    L.B.forEach(b => { const f = (t - b.t0) / 16.67; if (f < 0) return; const l = 1 - b.d * f; if (l <= 0) return; const dr = (1 - Math.pow(0.98, f)) / 0.02, x = b.x + b.vx * dr, y = b.y + b.vy * dr + 0.5 * b.g * k * f * f * 0.6, s = b.s * (0.4 + l * 0.8); c.globalAlpha = l;
      if (b.col) { c.fillStyle = `rgba(${b.col},${l})`; c.beginPath(); c.arc(x, y, s * 0.28, 0, 7); c.fill(); c.globalAlpha = l * 0.6; } c.drawImage(STAR_, x - s, y - s, s * 2, s * 2); });
    if (t > T.end) { const slot = Math.floor((t - T.end) / 650); for (let q = slot - 1; q <= slot; q++) { if (q < 0) continue; const a = (t - T.end - q * 650) / 1100; if (a < 0 || a > 1) continue; const R = rnd(q * 977 + 3), ang = R() * 6.283, rr = W * T.fw * th.frame.d * 0.54, s = (7 + R() * 7) * k * Math.sin(a * Math.PI); c.globalAlpha = Math.sin(a * Math.PI); c.drawImage(STAR_, W / 2 + Math.cos(ang) * rr - s, cy + Math.sin(ang) * rr - s, s * 2, s * 2); } }
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.55)'; T.flakes.forEach(f => { if (!f.front) return; const y = ((f.y * H + f.s * W * t / 16.67) % (H + 12)) - 6; c.beginPath(); c.arc(f.x * W + Math.sin(t / 1300 + f.ph) * W * 0.025, y, f.r * W, 0, 7); c.fill(); });
  }
  c.restore();
  if (!ON && !T.intro && t < 1100) { c.fillStyle = `rgba(0,0,0,${1 - oCub(t / 1100)})`; c.fillRect(0, 0, W, H); }
}

/**
 * Ink boxes of the card's text at rest (final frame), in canvas px: kicker, name, merry, xmas,
 * msg lines, sig. Same layout + fonts as drawCard (measureText actual bounding boxes).
 * Used by the safe-zone check (lab/pro-safe.html). → [{ id, x0, y0, x1, y1 }]
 */
export function textBoxes(T, W, H, c) {
  const L = lay(T, W, H, c), u = W / 100, out = [];
  const ink = (id, text, font, x, y, align, baseline, spacing = 0) => {
    c.save(); c.font = font; c.textAlign = align; c.textBaseline = baseline;
    if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
    const m = c.measureText(text);
    c.restore();
    out.push({ id, x0: x - m.actualBoundingBoxLeft, x1: x + m.actualBoundingBoxRight, y0: y - m.actualBoundingBoxAscent, y1: y + m.actualBoundingBoxDescent });
  };
  const kk = L.kfs / (2.7 * u);
  ink('kicker', 'A CHRISTMAS WISH FOR', cinzel(L.kfs), W / 2 + 0.43 * u * kk, H * T.y.kick + 0.6 * u, 'center', 'top', 0.86 * u * kk);
  const f = L.nfs / (8.6 * u), base = H * T.y.name + 7.3 * u * (0.5 + 0.5 * f);
  ink('name', T.nameUnits.join(''), cinzel(L.nfs), L.nameX, base, 'left', 'alphabetic');
  ink('merry', 'MERRY', cinzel(9.4 * u), L.merryX + 0.37 * u, H * T.y.merry + 8 * u, 'left', 'alphabetic', 0.75 * u);
  ink('xmas', 'Christmas', pinyon(17.5 * u), W / 2, H * T.y.xmas + 17.5 * u * 0.78, 'center', 'alphabetic');
  const lines = new Map();
  L.msg.forEach(w => { const a = lines.get(w.y) || []; a.push(w); lines.set(w.y, a); });
  [...lines.values()].forEach((ws, i) => {
    const text = ws.map(w => w.w).join(' '), x = ws[0].x;
    ink('msg' + (i + 1), text, cormorant(L.mfs), x, ws[0].y, 'left', 'top');
  });
  ink('sig', '— ' + T.from, pinyon(L.sfs), W / 2, H * T.y.sig + L.sfs * 0.8, 'center', 'alphabetic');
  return out;
}
