// fireworks.js: realistic fireworks engine (port of prototypes/fireworks-lab-v2.html).
//
// Glow sprites, bloom (downscaled canvas), colour temperature (white → colour → ember), depth
// (far shells are smaller, dimmer and heard later), smoke lit by the flashes, sky flash, shake +
// vibrate on big booms, layered boom + crackle + whistle with a hill echo, auto quality, pauses
// when the tab is hidden. Sound goes through audio.js's master gain, so the mute button covers it.
//
// const sky = createSky(hostEl, { hues, reduced, onGlow, onStats });
// sky.rocket(x, targetY, 'peony', { d: 0.8, h: 45 }) · sky.name('Jake') · sky.at(ms, fn) · sky.destroy()

import * as audio from './audio.js';

const TAU = Math.PI * 2;
const R = () => Math.random();

/** Hue lists. -1 = white/silver sparks. */
export const HUES = {
  def: [45, 0, 200, 120, 280, 330, 30, 180],
  warm: [40, 30, 45, 0, 20, 50],
  ice: [190, 200, 220, 180, 260, 45],
  royal: [220, 45, 280, 200, 330, 45],
};

/** Card palette (variety.js PALETTES id) → firework hues. Unknown ids fall back to "royal". */
const PALETTE_HUES = {
  'burgundy-gold': [0, 45, 350, 40, 30, 45],
  'plaid-red-green': [0, 125, 45, 135, 355, 40],
  'emerald-velvet': [140, 45, 125, 160, 50, 0],
  'midnight-silver': [220, -1, 200, 260, 190, -1],
  'cream-gold': [45, 40, -1, 30, 50, 20],
  'kerala-white-gold': [-1, 45, 40, -1, 50, 30],
  'ne-pine-blue': [200, 45, 220, 150, 190, 40],
  'rose-gold': [340, 20, 330, 45, 350, 300],
};
export const huesFor = paletteId => PALETTE_HUES[paletteId] || HUES.royal;

/** Shells a tap can launch. */
export const TAP_SHELLS = ['peony', 'chrys', 'ghost', 'crossette', 'strobe', 'crackle', 'ring', 'palm'];

// ---------------- sprites (built once per page) ----------------
let SPR = null, SMK = null;
function sprites() {
  if (SPR) return;
  SPR = {};
  const mk = h => {
    const c = document.createElement('canvas'), s = 32;
    c.width = c.height = s * 2;
    const x = c.getContext('2d'), g = x.createRadialGradient(s, s, 0, s, s, s);
    if (h < 0) {
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,250,235,.9)');
      g.addColorStop(0.45, 'rgba(255,230,190,.25)'); g.addColorStop(1, 'rgba(255,220,180,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.14, `hsl(${h},100%,82%)`);
      g.addColorStop(0.4, `hsla(${h},100%,60%,.35)`); g.addColorStop(1, `hsla(${h},100%,50%,0)`);
    }
    x.fillStyle = g; x.fillRect(0, 0, s * 2, s * 2);
    return c;
  };
  for (let h = 0; h < 360; h += 10) SPR[h] = mk(h);
  SPR.w = mk(-1);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(150,155,170,.55)'); g.addColorStop(0.6, 'rgba(120,125,140,.18)'); g.addColorStop(1, 'rgba(110,115,130,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  SMK = c;
}
const spr = h => (h < 0 ? SPR.w : SPR[((Math.round(h / 10) * 10) % 360 + 360) % 360]);

// ---------------- sound: boom layers + crackle + whistle + hill echo ----------------
function makeSound(echoOn) {
  let a = null, bus = null, wet = null, NB = null, echo = echoOn;
  function ok() {
    if (a) return a;
    const out = audio.output();
    if (!out) return null;
    try {
      a = out.context;
      bus = a.createGain(); bus.gain.value = 0.9; bus.connect(out);
      // hill echo: delay → lowpass → feedback, mixed back in
      const dl = a.createDelay(2); dl.delayTime.value = 0.42;
      const fb = a.createGain(); fb.gain.value = 0.32;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      wet = a.createGain(); wet.gain.value = echo ? 0.55 : 0;
      bus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(out);
      const n = a.sampleRate * 2 | 0;
      NB = a.createBuffer(1, n, a.sampleRate);
      const ch = NB.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    } catch (e) { a = null; }
    return a;
  }
  function nz(t, d, type, f, v, f2) {
    const s = a.createBufferSource(); s.buffer = NB;
    const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(fl).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + d + 0.05);
  }
  return {
    setEcho(on) { echo = on; if (wet) wet.gain.value = on ? 0.55 : 0; },
    boom(delay, big) {
      if (!ok()) return;
      const t = a.currentTime + delay;
      nz(t, 1.8 * big, 'lowpass', 2200, 0.7 * big, 90);
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.5);
      g.gain.setValueAtTime(0.55 * big, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(bus); o.start(t); o.stop(t + 0.65);
      nz(t, 0.08, 'highpass', 3000, 0.25 * big);
    },
    crackle(delay, n) {
      if (!ok()) return;
      for (let i = 0; i < n; i++) nz(a.currentTime + delay + Math.random() * 1.3, 0.025, 'highpass', 3500 + Math.random() * 3500, 0.16);
    },
    whistle(dur) {
      if (!ok()) return;
      const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(700 + Math.random() * 200, t);
      o.frequency.exponentialRampToValueAtTime(2200 + Math.random() * 600, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 0.05); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
      nz(t, dur, 'bandpass', 4000, 0.03);
    },
  };
}

// ---------------- shapes ----------------
function shape(t, Q) {
  const a = [];
  if (t === 'heart') {
    const n = 120 * Q;
    for (let i = 0; i < n; i++) {
      const th = i / n * TAU;
      a.push([16 * Math.pow(Math.sin(th), 3) / 17, -(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 17]);
    }
  } else if (t === 'star') {
    const n = 130 * Q;
    for (let i = 0; i < n; i++) {
      const f = i / n * 10, sg = Math.floor(f), u = f - sg, r1 = sg % 2 ? 0.42 : 1, r2 = sg % 2 ? 1 : 0.42;
      const a1 = sg / 10 * TAU - Math.PI / 2, a2 = (sg + 1) / 10 * TAU - Math.PI / 2;
      a.push([Math.cos(a1) * r1 * (1 - u) + Math.cos(a2) * r2 * u, Math.sin(a1) * r1 * (1 - u) + Math.sin(a2) * r2 * u]);
    }
  } else { // tree
    [[0, -1, -0.62, 0.55], [-0.62, 0.55, 0.62, 0.55], [0.62, 0.55, 0, -1], [0, -0.55, -0.42, 0.15], [-0.42, 0.15, 0.42, 0.15], [0.42, 0.15, 0, -0.55]].forEach(s => {
      const n = 26 * Q;
      for (let i = 0; i < n; i++) { const u = i / n; a.push([s[0] + (s[2] - s[0]) * u, s[1] + (s[3] - s[1]) * u]); }
    });
    for (let i = 0; i < 14; i++) { const aa = i / 14 * TAU; a.push([Math.cos(aa) * 0.1, -1.08 + Math.sin(aa) * 0.1, 1]); }
  }
  return a;
}

/**
 * createSky(host, opts): host = a full-screen element (it gets the canvases and is shaken).
 * opts: hues (array), reduced (gentle mode), echo (default true), quality (0.4–1),
 *       onGlow(glow 0..~1) per frame while flashes are live, onStats({fps, n, Q, bloom}).
 */
export function createSky(host, opts = {}) {
  sprites();
  const reduced = !!opts.reduced;
  let hues = opts.hues && opts.hues.length ? opts.hues : HUES.royal;
  const snd = makeSound(opts.echo !== false);

  // Soft layers render at lower resolution (flash ¼, smoke ½): same look, far less fill.
  const layer = cls => { const c = document.createElement('canvas'); c.className = 'fw-' + cls; c.setAttribute('aria-hidden', 'true'); host.appendChild(c); return c; };
  const cv = { flash: layer('flash'), smoke: layer('smoke'), fx: layer('fx'), bloom: layer('bloom') };
  const cx = {}; for (const k in cv) cx[k] = cv[k].getContext('2d');
  const SCALE = { flash: 0.25, smoke: 0.5 };
  let W = 0, H = 0, DPR = 1, BW = 0, BH = 0;
  function size() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    for (const k of ['flash', 'smoke', 'fx']) {
      const s = k === 'fx' ? DPR : SCALE[k];
      cv[k].width = Math.ceil(W * s); cv[k].height = Math.ceil(H * s);
      cx[k].setTransform(s, 0, 0, s, 0, 0);
    }
    BW = Math.ceil(W / 6); BH = Math.ceil(H / 6);
    cv.bloom.width = BW; cv.bloom.height = BH;
  }
  size();
  addEventListener('resize', size);

  // ---- state ----
  let P = [], RK = [], S = [], FL = [];
  let Q = Math.max(0.4, Math.min(1, opts.quality || 1)), bloom = true, shake = 0, frameN = 0;
  const MAX = 7000;
  let clock = 0, plan = [];
  let lastBuzz = 0;

  const phue = () => hues[Math.random() * hues.length | 0];
  const add = o => { if (P.length < MAX * Q) P.push(o); };
  const buzz = ms => {
    if (reduced || !navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const n = performance.now(); if (n - lastBuzz < 140) return; lastBuzz = n;
    try { navigator.vibrate(ms); } catch (e) {}
  };

  /** Rocket from the ground to targetY; bursts as `type` when it slows down. */
  function rocket(x, ty, type, o = {}) {
    const d = o.d || (0.55 + R() * 0.45), sy = H * 0.96;
    const vy = -Math.sqrt(2 * 0.07 * Math.max(10, sy - ty)) * 1.02;
    RK.push({ x, y: sy, vx: (R() - 0.5) * 0.5, vy, type, o, d, h: o.h == null ? phue() : o.h });
    snd.whistle(Math.min(1.7, Math.abs(vy) / 7.5));
  }
  /** Milliseconds from launch to burst for a rocket aimed at targetY (at 60 fps). */
  const flightMs = ty => {
    const v = Math.sqrt(2 * 0.07 * Math.max(10, H * 0.96 - ty)) * 1.02;
    return Math.max(0, (v - 0.9) / 0.07) * 16.67;
  };
  const flash = (x, y, h, a, r) => { if (!reduced) FL.push({ x, y, h, a, r }); };
  function smoke(x, y, n, r, h) {
    for (let i = 0; i < n; i++) S.push({ x: x + (R() - 0.5) * r, y: y + (R() - 0.5) * r, vx: (R() - 0.5) * 0.15 + 0.06, vy: -0.04 - R() * 0.05, r: r * (0.4 + R() * 0.6), a: 0.1 + R() * 0.08, h });
  }

  function burst(x, y, type, o = {}) {
    const d = o.d || 0.8, h = o.h == null ? phue() : o.h;
    const big = type === 'finale' ? 1.3 : (0.6 + d * 0.5);
    flash(x, y, h, 0.55 * d, Math.max(W, H) * 0.75);
    snd.boom(0.06 + (1 - d) * 1.1, big);   // far shells: heard later
    if (o.note) audio.bell(o.note);       // the carol note sounds with the burst
    if (d > 0.8 && !reduced) { shake = Math.max(shake, 5 * big); buzz(25); }
    smoke(x, y, 6 + R() * 6 | 0, 70 * d, h);
    add({ x, y, vx: 0, vy: 0, life: 1, dec: 0.07, h: -1, sz: 28 * d, drag: 1, g: 0, core: 1 });
    const sp = (n, vmax, dec, extra) => {
      for (let j = 0; j < n * Q; j++) {
        const a = R() * TAU, v = Math.pow(R(), 0.32) * vmax * d;
        add(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: dec * (0.8 + R() * 0.4), h, sz: 2.3 * d, drag: 0.965, g: 0.045 * d, d }, extra));
      }
    };
    let i, a, v;
    switch (type) {
      case 'peony': sp(170, 6.8, 0.0115, {}); break;
      case 'chrys': sp(120, 6.6, 0.0095, { trail: 1 }); break;
      case 'willow': sp(150, 5, 0.0042, { h: 40, drag: 0.95, g: 0.028 * d, trail: 1, ember: 1 }); snd.crackle(1.5 + (1 - d), 10); break;
      case 'palm':
        for (i = 0; i < 9; i++) {
          a = -Math.PI / 2 + (i - 4) * 0.36;
          for (let k = 0; k < 8; k++) { v = (3.5 + k * 0.45) * d; add({ x, y, vx: Math.cos(a) * v + (R() - 0.5) * 0.3, vy: Math.sin(a) * v, life: 1, dec: 0.008, h: 40, sz: 2.6 * d, drag: 0.96, g: 0.05 * d, trail: 1, ember: 1, d }); }
        }
        break;
      case 'crossette':
        for (i = 0; i < 12 * Q; i++) { a = i / 12 * TAU; add({ x, y, vx: Math.cos(a) * 5 * d, vy: Math.sin(a) * 5 * d, life: 1, dec: 0.022, h, sz: 2.8 * d, drag: 0.97, g: 0.04 * d, split: 1, trail: 1, d }); }
        break;
      case 'strobe': sp(140, 6, 0.008, { h: -1, strobe: 1 }); break;
      case 'crackle': sp(130, 6, 0.016, { h: 48, crk: 1 }); snd.crackle(0.9 + (1 - d), 34); break;
      case 'ring': {
        const tilt = R() * 3, sq = 0.3 + R() * 0.5, n2 = 80 * Q;
        for (i = 0; i < n2; i++) {
          a = i / n2 * TAU;
          const rx = Math.cos(a) * 6 * d, ry = Math.sin(a) * 6 * d * sq;
          add({ x, y, vx: rx * Math.cos(tilt) - ry * Math.sin(tilt), vy: rx * Math.sin(tilt) + ry * Math.cos(tilt), life: 1, dec: 0.012, h, sz: 2.6 * d, drag: 0.955, g: 0.03, d });
        }
        sp(40, 1.6, 0.02, { h: h < 0 ? 45 : (h + 180) % 360 });
        break;
      }
      case 'ghost': sp(160, 6.4, 0.0105, { ghost: h < 0 ? 45 : (h + 150) % 360 }); break;
      case 'heart': case 'star': case 'tree': {
        const sc = Math.min(W, H) * (type === 'tree' ? 0.26 : 0.22) * d, kk = 1 - 0.93;
        shape(type, Q).forEach(p => add({ x, y, vx: p[0] * sc * kk, vy: p[1] * sc * kk, life: 1, dec: 0.0095, h: type === 'heart' ? 345 : type === 'tree' ? (p[2] ? 48 : 125) : 48, sz: 2.6 * d, drag: 0.93, g: 0.01, tw: R() < 0.3, d }));
        break;
      }
      case 'finale': sp(260, 8.2, 0.01, o.ghost ? { ghost: h < 0 ? 45 : (h + 150) % 360, trail: R() < 0.3 } : { trail: R() < 0.3 }); break;
      case 'nameA':
        (o.pts || []).forEach(p => add({ x, y, vx: (p[0] - x) * 0.08 * (0.96 + R() * 0.08), vy: (p[1] - y) * 0.08 * (0.96 + R() * 0.08), life: 1, dec: 0.004, h: 45, sz: 2.5, drag: 0.92, g: 0, hold: 130, tw: R() < 0.35, rain: 1, d: 1 }));
        snd.crackle(2.6, 30);
        break;
    }
  }

  // ---- name in the sky ----
  function textPts(txt, stepDiv, yRel) {
    const t = document.createElement('canvas').getContext('2d');
    let fs = Math.min(W / (Math.max([...txt].length, 3) * 0.62), H * 0.17);
    const font = () => `700 ${fs}px Cinzel, Georgia, serif`;
    t.font = font();
    const m = t.measureText(txt).width;
    if (m > W * 0.92) fs *= W * 0.92 / m;
    const off = document.createElement('canvas'), o = off.getContext('2d');
    off.width = Math.ceil(W); off.height = Math.ceil(fs * 1.4);
    o.fillStyle = '#fff'; o.font = font(); o.textAlign = 'center'; o.textBaseline = 'middle';
    o.fillText(txt, W / 2, off.height / 2);
    const data = o.getImageData(0, 0, off.width, off.height).data;
    const step = Math.max(3, Math.round(fs / stepDiv)), top = H * yRel - off.height / 2, pts = [];
    for (let x = 0; x < off.width; x += step) for (let y = 0; y < off.height; y += step) if (data[(y * off.width + x) * 4 + 3] > 128) pts.push([x, top + y]);
    return pts;
  }
  /** Style A: a rocket bursts into the name, it holds ~2 s, then falls as gold rain. */
  function name(txt, { yRel = 0.3 } = {}) {
    let pts = textPts(txt, 13, yRel);
    while (pts.length > 1800) pts = pts.filter((_, i) => i % 2 === 0);
    if (reduced) {   // gentle: the name glimmers in place, then fades (no rockets, no fall)
      pts.forEach(p => add({ x: p[0], y: p[1], vx: 0, vy: 0, life: 1, dec: 0.006, h: 45, sz: 2.4, drag: 1, g: 0, hold: 150 + R() * 60, tw: R() < 0.25, soft: 1, d: 1 }));
      return;
    }
    rocket(W / 2, H * (yRel + 0.04), 'nameA', { pts, h: 45, d: 1 });
  }
  /** Reduced motion: a few slow gold sparkles, no flash or sound. */
  function glimmer(x, y, n = 24) {
    for (let i = 0; i < n * Q; i++) {
      const a = R() * TAU, v = R() * 0.8;
      add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dec: 0.008 + R() * 0.006, h: R() < 0.5 ? 45 : -1, sz: 2, drag: 0.97, g: 0.002, tw: R() < 0.4, d: 1 });
    }
  }
  /** Let everything that is holding (the name) fall now. */
  const rain = () => P.forEach(p => { if (p.hold) p.hold = 1; });

  // ---- schedule on the sky's own clock (pauses with the tab) ----
  const at = (ms, fn) => { plan.push({ t: clock + ms, fn }); };
  const clearPlan = () => { plan = []; };
  function runPlan() {
    if (!plan.length) return;
    const due = plan.filter(e => e.t <= clock);
    if (!due.length) return;
    plan = plan.filter(e => e.t > clock);
    due.forEach(e => { try { e.fn(); } catch (err) { console.error(err); } });
  }

  // ---- loop ----
  let raf = 0, last = performance.now(), fpsA = 60, slow = 0, clean = false, lastGlow = 0;
  function clearAll() {
    for (const k of ['flash', 'smoke']) cx[k].clearRect(0, 0, W, H);
    cx.fx.setTransform(1, 0, 0, 1, 0, 0); cx.fx.clearRect(0, 0, cv.fx.width, cv.fx.height); cx.fx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.bloom.clearRect(0, 0, BW, BH);
    host.style.transform = '';
    if (lastGlow) { lastGlow = 0; opts.onGlow && opts.onGlow(0); }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const raw = now - last; last = now;
    const dt = Math.min(50, raw);           // physics step (capped)
    const k = dt / 16.67;
    clock += Math.min(250, raw);            // show clock follows real time, so a slow phone keeps the music's timing
    runPlan();
    if (!P.length && !RK.length && !S.length && !FL.length) {   // idle: clear once, then do nothing
      if (!clean) { clearAll(); clean = true; }
      return;
    }
    clean = false;
    frameN++;

    // auto quality: fewer particles when slow; bloom goes first, smoke + flash always stay
    fpsA = fpsA * 0.95 + (1000 / Math.max(dt, 1)) * 0.05;
    if (fpsA < 42) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 45 && Q > 0.4) { Q = Math.max(0.4, Q - 0.12); slow = 0; }
    else if (fpsA > 57 && Q < 1 && frameN % 120 === 0) Q = Math.min(1, Q + 0.05);
    if (bloom && Q <= 0.64) { bloom = false; cv.bloom.style.visibility = 'hidden'; }
    else if (!bloom && Q >= 0.9) { bloom = true; cv.bloom.style.visibility = ''; }

    const f = cx.fx;
    f.globalCompositeOperation = 'destination-out';
    f.fillStyle = `rgba(0,0,0,${(0.24 * k).toFixed(3)})`; f.fillRect(0, 0, W, H);
    f.globalCompositeOperation = 'lighter';

    // rockets
    for (let i = RK.length - 1; i >= 0; i--) {
      const r = RK[i];
      r.vy += 0.07 * k; r.x += r.vx * k; r.y += r.vy * k;
      for (let s = 0; s < 2; s++) add({ x: r.x, y: r.y, vx: (R() - 0.5) * 0.6, vy: R() * 1.4, life: 0.7, dec: 0.045, h: 30, sz: 1.6, drag: 0.9, g: 0.02, d: r.d });
      f.globalAlpha = 1; f.drawImage(SPR.w, r.x - 5, r.y - 5, 10, 10);
      if (r.vy >= -0.9) { RK.splice(i, 1); burst(r.x, r.y, r.type, Object.assign({}, r.o, { d: r.d, h: r.h })); }
    }

    // particles (in-place compaction; new ones spawned this frame are kept and drawn next frame)
    const n0 = P.length;
    let w = 0;
    for (let i = 0; i < n0; i++) {
      const p = P[i];
      if (p.hold) {
        p.hold -= k; p.vx *= Math.pow(0.9, k); p.vy *= Math.pow(0.9, k);
        if (p.hold <= 0) {
          p.hold = 0;
          if (p.soft) p.dec = 0.025;
          else if (p.rain) { p.g = 0.02; p.vy = R() * 0.4; p.dec = 0.006; p.h = 40; p.ember = 1; p.trail = R() < 0.3; }
        }
      } else {
        p.vx *= Math.pow(p.drag, k); p.vy = p.vy * Math.pow(p.drag, k) + p.g * k; p.life -= p.dec * k;
      }
      p.x += p.vx * k; p.y += p.vy * k;
      if (p.split && p.life < 0.55) {
        p.split = 0; p.life = 0;
        const hh = phue();
        for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + R() * 0.4; add({ x: p.x, y: p.y, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, life: 1, dec: 0.022, h: hh, sz: 2, drag: 0.95, g: 0.04, d: p.d }); }
        snd.crackle(0, 1);
      }
      if (p.crk && p.life < 0.28) {
        p.crk = 0; p.life = 0;
        for (let j = 0; j < 4; j++) { const a = R() * TAU; add({ x: p.x, y: p.y, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, life: 0.6, dec: 0.09, h: -1, sz: 1.6, drag: 0.9, g: 0, d: p.d }); }
      }
      if (p.trail && R() < 0.45 && p.life > 0.15) add({ x: p.x, y: p.y, vx: 0, vy: 0.15, life: p.life * 0.55, dec: 0.03, h: p.ember ? 32 : p.h, sz: p.sz * 0.55, drag: 0.9, g: 0.015, d: p.d });
      if (p.life <= 0) continue;
      P[w++] = p;
      // colour temperature: white-hot → colour → ember; depth dims far shells
      let al = p.core ? p.life : Math.min(1, p.life * 1.5) * (0.6 + 0.4 * (p.d || 1));
      if (p.tw && R() < 0.35) al *= 0.12;
      if (p.strobe && (frameN + i) % 6 < 3) al *= 0.08;
      let hu = p.h;
      if (p.ghost != null && p.life < 0.5) hu = p.ghost;
      if (p.life < 0.3 && !p.hold && hu >= 0) hu = hu * 0.4 + 18;
      const img = (p.core || (p.life > 0.88 && !p.hold) || hu < 0) ? SPR.w : spr(hu);
      const sz = p.core ? p.sz * p.life : p.sz * (0.45 + p.life * 0.75) * 2.2;
      f.globalAlpha = al; f.drawImage(img, p.x - sz, p.y - sz, sz * 2, sz * 2);
    }
    for (let j = n0; j < P.length; j++) P[w++] = P[j];
    P.length = w;
    f.globalAlpha = 1; f.globalCompositeOperation = 'source-over';

    // flash (lights the sky + the painting behind)
    const fl = cx.flash;
    fl.clearRect(0, 0, W, H);
    let glow = 0;
    if (FL.length) {
      fl.globalCompositeOperation = 'lighter';
      for (const F of FL) {
        const hh = F.h < 0 ? 45 : F.h, sat = F.h < 0 ? 30 : 100;
        const g = fl.createRadialGradient(F.x, F.y, 0, F.x, F.y, F.r);
        g.addColorStop(0, `hsla(${hh},${sat}%,75%,${(F.a * 0.5).toFixed(3)})`);
        g.addColorStop(0.5, `hsla(${hh},${Math.min(sat, 90)}%,55%,${(F.a * 0.16).toFixed(3)})`);
        g.addColorStop(1, `hsla(${hh},90%,50%,0)`);
        fl.fillStyle = g; fl.fillRect(0, 0, W, H);
        F.a *= Math.pow(0.86, k);
        glow += F.a;
      }
      FL = FL.filter(F => F.a > 0.01);
    }
    if (opts.onGlow && Math.abs(glow - lastGlow) > 0.004) { lastGlow = glow; opts.onGlow(glow); }

    // smoke, lit by the flashes
    const sm = cx.smoke;
    sm.clearRect(0, 0, W, H);
    for (const s of S) {
      s.x += s.vx * k; s.y += s.vy * k; s.r += 0.06 * k; s.a -= 0.0009 * k;
      const a = Math.max(0, s.a);
      sm.globalCompositeOperation = 'source-over'; sm.globalAlpha = a;
      sm.drawImage(SMK, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      if (glow > 0.02) {
        sm.globalCompositeOperation = 'lighter'; sm.globalAlpha = Math.min(0.5, glow * 0.4) * a * 4;
        sm.drawImage(spr(s.h), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      }
    }
    S = S.filter(s => s.a > 0);
    if (S.length > 160) S.splice(0, S.length - 160);
    sm.globalAlpha = 1; sm.globalCompositeOperation = 'source-over';

    // bloom: the fx layer downscaled = a cheap blur, screened on top
    if (bloom) {
      const b = cx.bloom;
      b.clearRect(0, 0, BW, BH);
      b.globalCompositeOperation = 'source-over'; b.drawImage(cv.fx, 0, 0, BW, BH);
      b.globalCompositeOperation = 'lighter'; b.globalAlpha = 0.6; b.drawImage(cv.fx, -1, -1, BW + 2, BH + 2); b.globalAlpha = 1;
    }

    // shake
    if (shake > 0.2) {
      host.style.transform = `translate(${((R() - 0.5) * shake).toFixed(1)}px,${((R() - 0.5) * shake).toFixed(1)}px)`;
      shake *= Math.pow(0.85, k);
    } else if (shake) { shake = 0; host.style.transform = ''; }

    if (opts.onStats && frameN % 15 === 0) opts.onStats({ fps: Math.round(fpsA), n: P.length, Q, bloom });
  }

  // pause when the tab is hidden (the show's clock pauses too)
  function onVis() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', onVis);
  raf = requestAnimationFrame(frame);

  return {
    get w() { return W; }, get h() { return H; }, get quality() { return Q; },
    rocket, burst, name, glimmer, rain, at, clearPlan, flightMs,
    crackle: (n, delay = 0) => { if (!reduced) snd.crackle(delay, n); },
    setHues(h) { if (h && h.length) hues = h; },
    setEcho: on => snd.setEcho(on),
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      document.removeEventListener('visibilitychange', onVis);
      removeEventListener('resize', size);
      P = []; RK = []; S = []; FL = []; plan = [];
      Object.values(cv).forEach(c => c.remove());
      host.style.transform = '';
    },
  };
}
