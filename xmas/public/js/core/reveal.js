// reveal.js: Phase 6 reveal for v2 cards. Full-screen night sky over the window's painting,
// the "Carols" fireworks show (~13 s, tap to skip), the name in the sky, then the 3D gold name,
// "{from} wishes you a Merry Christmas" and "Open your card →". After the show every tap launches a shell.
//
// startReveal({ card, rc, windowId, gsap, audio, sounds, onOpen }) → { skip(), close(), sky }
// Same recipe seed → same show (positions, depths, colours, order) on every device.

import { createSky, huesFor, TAP_SHELLS } from './fireworks.js';
import { hash, rng } from './seed.js';
import { loadBg } from './layers.js';

const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Joy to the World (Handel/Mason, public domain): first phrase, D major. Beats from the start.
const JOY = [587, 554, 494, 440, 392, 370, 330, 294];
const JOY_BEATS = [0, 1, 1.75, 2, 3.5, 4, 5, 6];
const BEAT = 0.5;      // s per beat
const LEAD = 1700;     // ms: the first note sounds with the first burst, so launches start ~1.7 s earlier

let cssP = null;
function loadCss() {
  if (!cssP) {
    cssP = new Promise(res => {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = new URL('../../css/reveal.css', import.meta.url).href;
      l.onload = l.onerror = () => res();
      document.head.appendChild(l);
    });
  }
  return cssP;
}
/** Start fetching the CSS (call early, e.g. when the window screen opens). */
export const preloadReveal = () => loadCss();

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/** Fallback scene when a window has no bg.webp: night hill town (from the v2 lab). */
function drawTown(c) {
  const W = innerWidth, H = innerHeight, DPR = Math.min(devicePixelRatio || 1, 2);
  c.width = W * DPR; c.height = H * DPR;
  const b = c.getContext('2d'); b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const r = rng(7);
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#01020a'); g.addColorStop(0.55, '#071030'); g.addColorStop(1, '#13204a');
  b.fillStyle = g; b.fillRect(0, 0, W, H);
  for (let i = 0; i < 220; i++) { b.globalAlpha = 0.35 + 0.5 * r(); b.fillStyle = '#fff'; const s = r() * 1.1 + 0.25; b.fillRect(r() * W, r() * H * 0.68, s, s); }
  b.globalAlpha = 1;
  const hz = H * 0.72;
  b.fillStyle = '#0a1226'; b.beginPath(); b.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) b.lineTo(x, hz - 40 - Math.sin(x / W * 4 + 1) * 34 - Math.sin(x / W * 13) * 10);
  b.lineTo(W, H); b.fill();
  b.fillStyle = '#060a18'; b.beginPath(); b.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) b.lineTo(x, hz + 10 - Math.sin(x / W * 3.3) * 40 - Math.sin(x / W * 9 + 2) * 12);
  b.lineTo(W, H); b.fill();
  for (let i = 0; i < 46; i++) {
    const hx = r() * W, row = r(), w = 14 + r() * 16, y = hz + 20 - Math.sin(hx / W * 3.3) * 40 + row * (H - hz - 40);
    b.fillStyle = '#04060e'; b.fillRect(hx, y, w, w * 0.7);
    if (r() < 0.7) { b.fillStyle = '#ffcf6b'; b.fillRect(hx + w * 0.3, y + w * 0.2, w * 0.22, w * 0.22); }
  }
}

function shuffle(r, a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * opts: card {to, from}, rc (variety recipe: palette, rarity, seed), windowId, gsap, audio, sounds,
 *       onOpen() when "Open your card" is tapped, reduced (override), onStats (lab), greeting.
 */
export async function startReveal(opts) {
  const { card, rc, windowId, gsap, audio, sounds } = opts;
  const reduced = opts.reduced ?? REDUCED();
  const rarity = rc?.rarity || 'common';
  await loadCss();

  // ---- DOM ----
  const root = el('div', `rv rar-${rarity}${reduced ? ' calm' : ''}`, document.body);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'Fireworks for ' + card.to);
  const stage = el('div', 'rv-stage', root);
  const paint = el('img', 'rv-paint', stage), lit = el('img', 'rv-lit', stage);
  paint.alt = lit.alt = ''; paint.draggable = lit.draggable = false;
  const src = windowId ? await loadBg(windowId) : null;
  let town = null;
  if (src) { paint.src = lit.src = src; }
  else { paint.remove(); lit.remove(); town = el('canvas', 'rv-town', stage); drawTown(town); }
  const onResize = () => town && drawTown(town);
  addEventListener('resize', onResize);

  const skipHint = el('div', 'rv-skip', root, 'Tap to skip ›');
  const panel = el('div', 'rv-panel', root); panel.hidden = true;
  const gold = el('div', 'rv-gold', panel);
  const goldT = el('span', '', gold, card.to);
  el('div', 'rv-wish', panel, `${card.from} wishes you a`);
  el('div', 'rv-greet', panel, opts.greeting || 'Merry Christmas');
  if (rarity !== 'common') el('div', 'rv-badge', panel, rarity === 'legendary' ? '✦ LEGENDARY ✦' : '✦ GOLDEN RARE ✦');
  const openB = el('button', 'btn rv-open', panel, 'Open your card →'); openB.type = 'button'; openB.hidden = true;
  const tip = el('div', 'rv-tip', panel, reduced ? 'Tap the sky for sparkles ✨' : 'Tap the sky for more fireworks ✨'); tip.hidden = true;

  // 3D name: fit long names to the screen width
  const fitName = () => {
    const n = Math.max([...card.to].length, 3);
    goldT.parentNode.style.fontSize = Math.round(Math.min(76, innerWidth * 0.86 / (n * 0.7), innerHeight * 0.11)) + 'px';
  };
  fitName(); addEventListener('resize', fitName);

  // ---- sky ----
  const sky = createSky(stage, {
    hues: huesFor(rc?.palette?.id),
    reduced,
    onGlow: g => { lit.style.opacity = Math.min(0.9, g * 1.15).toFixed(3); },
    onStats: opts.onStats,
    quality: opts.quality,
  });
  const W = sky.w, H = sky.h;
  const r = rng(hash(`fw|${rc?.seed ?? card.to}`));
  const hues = huesFor(rc?.palette?.id);
  const hue = () => hues[Math.floor(r() * hues.length)];

  gsap.fromTo(root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'power1.out' });
  if (reduced) lit.style.opacity = '0.35';
  sounds && sounds.ambientTo && sounds.ambientTo(0.12, 1500);
  try { document.fonts && document.fonts.load('700 40px Cinzel'); } catch (e) {}

  let phase = 'show', closed = false;

  // ---- the show ----
  let panelAt;
  if (!reduced) {
    // 0–4 s: 8 shells on the carol notes (each note sounds with its burst), random seeded depth
    const types = shuffle(r, ['peony', 'chrys', 'ghost', 'palm', 'crossette', 'strobe', 'ring']).concat('willow');
    JOY.forEach((f, i) => {
      const x = W * (0.18 + r() * 0.64), ty = H * (0.14 + r() * 0.26), d = 0.55 + r() * 0.45, h = hue();
      const burstMs = LEAD + JOY_BEATS[i] * BEAT * 1000;
      sky.at(Math.max(0, burstMs - sky.flightMs(ty)), () => sky.rocket(x, ty, types[i], { d, h, note: f }));
    });
    // 4.4 s: heart + star
    sky.at(4400, () => { sky.rocket(W * 0.3, H * 0.22, 'heart', { d: 1, h: 345 }); sky.rocket(W * 0.72, H * 0.2, 'star', { d: 1, h: 48 }); });
    // 5.6–6.8 s: finale barrage (legendary = colour-change finale)
    for (let i = 0; i < 7; i++) {
      const x = W * (0.1 + r() * 0.8), ty = H * (0.12 + r() * 0.25), d = 0.75 + r() * 0.25, h = hue();
      sky.at(5600 + i * 170, () => sky.rocket(x, ty, 'finale', { d, h, ghost: rarity === 'legendary' }));
    }
    sky.at(7400, () => sky.crackle(40));
    // 8.2 s: the name in the sky (style A: holds ~2 s, then falls as gold rain)
    sky.at(8200, () => sky.name(card.to, { yRel: 0.3 }));
    // 11 s: three gold willows
    sky.at(11000, () => {
      sky.rocket(W * 0.25, H * 0.18, 'willow', { d: 1, h: 40 });
      sky.rocket(W * 0.75, H * 0.18, 'willow', { d: 1, h: 40 });
      sky.rocket(W * 0.5, H * 0.12, 'willow', { d: 1, h: 40 });
    });
    if (rarity !== 'common') { const x = W * (0.35 + r() * 0.3); sky.at(11600, () => sky.rocket(x, H * 0.15, 'willow', { d: 1, h: 40 })); }
    if (rarity === 'legendary') {
      sky.at(12000, () => { sky.rocket(W * 0.25, H * 0.13, 'heart', { d: 0.8, h: 345 }); sky.rocket(W * 0.75, H * 0.12, 'star', { d: 0.8, h: 48 }); });
    }
    panelAt = rarity === 'legendary' ? 13400 : rarity === 'rare' ? 13000 : 12600;
  } else {
    // gentle version: slow sparkles on the carol notes, the name glimmers in place, no shake or flashes
    JOY.forEach((f, i) => {
      const x = W * (0.2 + r() * 0.6), y = H * (0.12 + r() * 0.3);
      sky.at(400 + JOY_BEATS[i] * BEAT * 1000, () => { audio && audio.bell(f); sky.glimmer(x, y, 20); });
    });
    sky.at(3800, () => sky.name(card.to, { yRel: 0.3 }));
    panelAt = 6200;
  }
  sky.at(panelAt, showPanel);

  function showPanel() {
    if (phase !== 'show' || closed) return;
    phase = 'after';
    sky.clearPlan();
    sky.rain();   // the sky name always turns to gold rain as the gold name rises (even on a slow phone)
    gsap.to(skipHint, { autoAlpha: 0, duration: 0.4 });
    panel.hidden = false;
    if (rarity !== 'common') root.classList.add('foil');
    audio && audio.chime && audio.chime();
    const tl = gsap.timeline();
    if (reduced) {
      tl.fromTo(panel.children, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, stagger: 0.35 });
    } else {
      tl.fromTo(gold, { autoAlpha: 0, rotationX: -80, y: 30, scale: 0.7, transformPerspective: 700 },
        { autoAlpha: 1, rotationX: 0, y: 0, scale: 1, duration: 1.3, ease: 'back.out(1.6)' })
        .fromTo(panel.querySelector('.rv-wish'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.7)
        .fromTo(panel.querySelector('.rv-greet'), { autoAlpha: 0, y: 10, scale: 0.92 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.8, ease: 'power2.out' }, 1.0)
        .call(() => gsap.to(gold, { rotationY: 9, rotationX: 4, duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1, transformPerspective: 700 }));
    }
    tl.call(() => {
      openB.hidden = false; tip.hidden = false;
      gsap.fromTo([openB, tip], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.2 });
      openB.focus({ preventScroll: true });
    }, null, reduced ? 1.6 : 1.7);
  }

  /** Skip the rest of the show: the name (if it is up) rains down, the gold name appears now. */
  function skip() {
    if (phase !== 'show') return;
    sky.rain();
    showPanel();
  }

  // ---- taps: skip during the show, launch a shell after it ----
  const tap = e => {
    if (closed || e.target.closest('button, a')) return;
    audio && audio.unlock && audio.unlock();
    const x = e.clientX, y = Math.max(sky.h * 0.1, Math.min(e.clientY, sky.h * 0.6));
    if (reduced) sky.glimmer(x, y, 22);
    else sky.rocket(x, y, TAP_SHELLS[Math.floor(Math.random() * TAP_SHELLS.length)], { d: 0.85 + Math.random() * 0.15 });
    if (phase === 'show') skip();
  };
  root.addEventListener('pointerdown', tap);

  function close() {
    if (closed) return;
    closed = true;
    root.removeEventListener('pointerdown', tap);
    removeEventListener('resize', onResize); removeEventListener('resize', fitName);
    gsap.killTweensOf(gold);
    gsap.to(root, { autoAlpha: 0, duration: 0.6, onComplete: () => { sky.destroy(); root.remove(); } });
  }
  openB.addEventListener('click', () => { close(); opts.onOpen && opts.onOpen(); });

  return { skip, close, sky, root };
}
