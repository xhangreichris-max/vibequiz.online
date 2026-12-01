// render.js: renders a variety-engine recipe as a card (DOM + GSAP), plus 2.5D tilt.
// User text (names, message, verse) only ever goes in via textContent.

import { rng } from '../core/seed.js';
import { ribbonSVG, bowSVG, cluster, garland, sealSVG } from './parts.js';

const NS = 'http://www.w3.org/2000/svg';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let uidN = 0;

function div(cls, parent, text) {
  const d = document.createElement('div');
  d.className = cls;
  if (text != null) d.textContent = text;
  if (parent) parent.appendChild(d);
  return d;
}

/** Ragged deckle-edge polygon for clip-path, deterministic from the recipe. */
function deckle(seed) {
  const r = rng(seed), pts = [], n = 22;
  const j = () => (r() * 0.9).toFixed(2);
  for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(2)}% ${j()}%`);
  for (let i = 1; i <= n; i++) pts.push(`${(100 - r() * 0.9).toFixed(2)}% ${(i / n * 100).toFixed(2)}%`);
  for (let i = n - 1; i >= 0; i--) pts.push(`${(i / n * 100).toFixed(2)}% ${(100 - r() * 0.9).toFixed(2)}%`);
  for (let i = n - 1; i >= 1; i--) pts.push(`${j()}% ${(i / n * 100).toFixed(2)}%`);
  return `polygon(${pts.join(',')})`;
}

function ambientLayer(rc, parent) {
  const layer = div(`c2-amb amb-${rc.ambient}`, parent);
  const r = rng(rc.decor ^ 0x5bd1e995);
  const n = rc.ambient === 'bokeh' ? 8 : 16;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.style.left = (r() * 100).toFixed(1) + '%';
    s.style.top = (r() * 100).toFixed(1) + '%';
    s.style.setProperty('--d', (r() * 6).toFixed(2) + 's');
    s.style.setProperty('--z', (0.6 + r() * 0.9).toFixed(2));
    layer.appendChild(s);
  }
  return layer;
}

/**
 * renderCard(el, recipe, text, opts) → { root, tl, destroy }
 *   text: { to, from, greeting, kicker?, message, verse?: { lines[], ref } }
 *   opts: { heroUrl, animate = true, onSeal(), tilt = true }
 */
export function renderCard(el, rc, text, opts = {}) {
  const { heroUrl = null, animate = true, onSeal = null, tilt = true } = opts;
  const gsap = window.gsap;
  const u = `c${++uidN}`;
  const p = rc.palette;

  el.textContent = '';
  const root = div(`c2 lay-${rc.layout} pal-${p.id} paper-${rc.paper} border-${rc.border} fx-${rc.greetFx} type-${rc.type.id} greet-${rc.type.greet} rar-${rc.rarity}`, el);
  root.style.cssText = `--ink:${p.ink};--accent:${p.accent};--accent2:${p.accent2};--rib0:${p.rib[0]};--rib1:${p.rib[1]};--rib2:${p.rib[2]};--paper:${p.paper};--leaf:${p.leaf};--deep:color-mix(in srgb,${p.rib[1]} 50%,${p.ink})`;
  const tiltEl = div('c2-tilt', root);
  const paper = div('c2-paper', tiltEl);
  if (rc.border === 'deckled') paper.style.clipPath = deckle(rc.decor);

  // hero (photoreal painting) or a quiet placeholder when none is available
  const hero = div('c2-hero', paper);
  if (heroUrl) {
    const img = document.createElement('img');
    img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.onload = () => img.classList.add('in');
    img.src = heroUrl;
    hero.appendChild(img);
    if (img.complete && img.naturalWidth) img.classList.add('in');
  } else hero.classList.add('empty');

  // ribbon / garland / florals (placeholders until real art exists)
  const ribbon = div('c2-ribbon', paper);
  const flora = div('c2-flora', paper);
  if (rc.layout === 'side-ribbon') {
    ribbon.innerHTML = ribbonSVG(rc.ribbon, 'v', p, u + 'r');
    flora.innerHTML = cluster(rc.florals, p, u + 'f', 1);
  } else if (rc.layout === 'top-garland') {
    flora.innerHTML = garland(rc.florals, p, u + 'f');
    ribbon.innerHTML = bowSVG(rc.ribbon, p, u + 'r');
  } else {
    ribbon.innerHTML = ribbonSVG(rc.ribbon, 'h', p, u + 'r');
    flora.innerHTML = cluster(rc.florals, p, u + 'f', 0.85);
  }

  // text
  const body = div('c2-body', paper);
  const kicker = div('c2-kicker', body, text.kicker || '✦ MERRY CHRISTMAS ✦');
  const greet = div('c2-greet', body, text.greeting || 'Merry Christmas');
  const dear = div('c2-dear', body, `Dear ${text.to},`);
  const msg = div('c2-msg', body, text.message || '');
  const len = (text.message || '').length;
  if (len > 200) msg.classList.add('xlong'); else if (len > 130) msg.classList.add('long');
  let verse = null;
  if (text.verse && text.verse.lines && text.verse.lines.length) {
    verse = div('c2-verse', body);
    div('c2-vtext', verse, text.verse.lines.join(' '));
    div('c2-vref', verse, text.verse.ref.replace(/ · KJV/, ' · KJV'));
  }
  const sign = div('c2-sign', body);
  div('c2-with', sign, 'with love,');
  const signName = div('c2-signname', sign, text.from);

  // seal (monogram letter added as an SVG text node)
  const seal = div(`c2-seal seal-${rc.seal}`, paper);
  const sealIn = div('c2-seal-in', seal);           // GSAP animates this; the outer div keeps the CSS parallax
  sealIn.innerHTML = sealSVG(rc.seal, p, u + 's');
  if (rc.seal === 'monogram') {
    const g = sealIn.querySelector('svg > g');
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('y', '12'); t.setAttribute('class', 'c2-mono');
    t.textContent = rc.monogram;
    g.appendChild(t);
  }

  const amb = ambientLayer(rc, paper);
  div('c2-frame', paper);
  const glint = div('c2-glint', paper);
  if (rc.rarity !== 'common') {
    div('c2-rarefx', paper);
    div('c2-badge', paper, rc.rarity === 'legendary' ? '✦ LEGENDARY ✦' : '✦ GOLDEN RARE ✦');
  }

  // ---- entrance: slide up → foil glint → lines write in → seal stamp ----
  let tl = gsap.timeline({ paused: !animate });
  if (!reduced()) {
    const lines = [dear, msg, verse].filter(Boolean);
    tl.from(paper, { y: 40, autoAlpha: 0, duration: 0.8, ease: 'power3.out' })
      .fromTo(glint, { x: 0, xPercent: -130 }, { x: 0, xPercent: 130, duration: 1.2, ease: 'sine.inOut' }, 0.45)
      .from(kicker, { autoAlpha: 0, duration: 0.5, ease: 'power3.out' }, 0.6)
      .fromTo(greet, { clipPath: 'inset(-20% 100% -20% -6%)' }, { clipPath: 'inset(-20% -6% -20% -6%)', duration: 1.2, ease: 'power1.inOut' }, 0.7)
      .from(lines, { autoAlpha: 0, y: 8, duration: 0.6, stagger: 0.5, ease: 'power3.out' }, '>-0.3')
      .from(sign.firstChild, { autoAlpha: 0, duration: 0.4 }, '>-0.1')
      .fromTo(signName, { clipPath: 'inset(-30% 100% -30% -6%)' }, { clipPath: 'inset(-30% -6% -30% -6%)', duration: 1.0, ease: 'power1.inOut' }, '>')
      .fromTo(sealIn, { scale: 2, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.55, ease: 'back.out(1.6)', onComplete: () => { if (onSeal) onSeal(); } }, '>-0.1');
    if (!animate) tl.progress(1);
  } else if (onSeal && animate) {
    tl.call(onSeal);
  }

  const off = tilt ? enableTilt(root) : () => {};
  return {
    root, tl,
    replay() { tl.restart(); },
    destroy() { off(); tl.kill(); el.textContent = ''; },
    ambient: amb,
  };
}

/** Future GIF/MP4 export: draw the same recipe on a canvas at time t (seconds). Not built yet. */
export function drawCard(ctx, recipe, text, t) { // eslint-disable-line no-unused-vars
  // TODO (share-gif.md): paper → border → hero → florals → ribbon → seal → text → ambient → rarity.
}

// ---------------- 2.5D tilt (max 8°) ----------------
const cards = new Set();
let oriOn = false, gx = 0, gy = 0, beta0 = null, raf = 0;
const clamp = v => Math.max(-1, Math.min(1, v));

function loop() {
  raf = 0;
  let moving = false;
  for (const c of cards) {
    const tx = c.ptr ? c.px : gx, ty = c.ptr ? c.py : gy;
    c.x += (tx - c.x) * 0.12; c.y += (ty - c.y) * 0.12;
    if (Math.abs(tx - c.x) > 0.002 || Math.abs(ty - c.y) > 0.002) moving = true;
    c.el.style.setProperty('--tx', c.x.toFixed(3));
    c.el.style.setProperty('--ty', c.y.toFixed(3));
  }
  if (moving) raf = requestAnimationFrame(loop);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

function onOrient(e) {
  if (e.gamma == null || e.beta == null) return;
  if (beta0 == null) beta0 = e.beta;
  gx = clamp(e.gamma / 25); gy = clamp((e.beta - beta0) / 25);
  kick();
}
function listenOrientation() {
  if (oriOn || typeof DeviceOrientationEvent === 'undefined') return;
  oriOn = true; addEventListener('deviceorientation', onOrient);
}

export const needsTiltPermission = () =>
  typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

/** iOS: call from a tap. */
export async function requestTilt() {
  try { if (await DeviceOrientationEvent.requestPermission() === 'granted') listenOrientation(); } catch (e) {}
}

/** Tilt with the mouse (desktop) or device orientation (phones). Returns an off() function. */
export function enableTilt(el) {
  if (reduced()) return () => {};
  const c = { el, x: 0, y: 0, px: 0, py: 0, ptr: false };
  cards.add(c);
  const move = e => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    c.ptr = true;
    c.px = clamp(((e.clientX - r.left) / r.width - 0.5) * 2);
    c.py = clamp(((e.clientY - r.top) / r.height - 0.5) * 2);
    kick();
  };
  const leave = () => { c.ptr = false; c.px = c.py = 0; kick(); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  if (!needsTiltPermission()) listenOrientation();
  return () => { cards.delete(c); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
}
