// layers.js: painted background per window (public/windows/<id>/bg.webp), dark → lit reveal, parallax.
// If bg.webp is missing, nothing changes: the SVG art stays visible (it has class "bgart").

const G = () => window.gsap;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const DARK = 'brightness(0.42) saturate(0.4) contrast(1.05)';
const LIT = 'brightness(1) saturate(1) contrast(1)';

const cache = new Map();

export function bgUrl(id) {
  return new URL(`../../windows/${id}/bg.webp`, import.meta.url).href;
}

/** Load once per window id. Resolves to the image URL, or null if missing/broken. */
export function loadBg(id) {
  if (!cache.has(id)) {
    cache.set(id, new Promise(res => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img.src));
      img.onerror = () => res(null);
      img.src = bgUrl(id);
    }));
  }
  return cache.get(id);
}

/**
 * Put a painted background under `container`'s SVG art.
 * opts: lit (start lit), dark (CSS filter for the unlit state), parallax (max px, 0 = off)
 * Returns { ready: Promise<boolean>, has, light(timeline, at, duration) }.
 */
export function attachBg(container, id, { lit = false, dark = DARK, parallax = 0 } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'bg'; wrap.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.alt = ''; img.draggable = false;
  const cool = document.createElement('div');
  cool.className = 'bg-cool';
  wrap.append(img, cool);
  container.prepend(wrap);

  let has = false, isLit = lit;
  const ready = loadBg(id).then(src => {
    if (!src) { wrap.remove(); return false; }
    const gsap = G();
    img.src = src; has = true;
    gsap.set(img, { filter: isLit ? LIT : dark });
    gsap.set(cool, { opacity: isLit ? 0 : 1 });
    container.classList.add('has-bg');
    gsap.fromTo(wrap, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, ease: 'power1.out' });
    if (parallax && !reduced) addParallax(img, parallax);
    return true;
  });

  return {
    ready,
    get has() { return has; },
    /** Add the dark → full-colour animation to a timeline. */
    light(tl, at = 0, dur = 2.2) {
      isLit = true;
      if (!has) return;
      tl.to(img, { filter: LIT, duration: dur, ease: 'power2.out' }, at);
      tl.to(cool, { opacity: 0, duration: dur, ease: 'power2.out' }, at);
    },
  };
}

// ---------- parallax: pointer position, or device tilt ----------
const targets = [];
let nx = 0, ny = 0, listening = false, tiltOn = false, beta0 = null;
const clamp = v => Math.max(-1, Math.min(1, v));

function apply() { for (const t of targets) { t.x(nx * t.max); t.y(ny * t.max); } }

function onTilt(e) {
  if (e.gamma == null || e.beta == null) return;
  tiltOn = true;
  if (beta0 == null) beta0 = e.beta;
  nx = -clamp(e.gamma / 25); ny = -clamp((e.beta - beta0) / 25);
  apply();
}

function listenTilt() { addEventListener('deviceorientation', onTilt); }

export const needsTiltPermission = () =>
  typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

function addParallax(el, max) {
  const gsap = G();
  targets.push({ max, x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3' }) });
  if (listening) return;
  listening = true;
  addEventListener('pointermove', e => {
    if (tiltOn) return;
    nx = -clamp((e.clientX / innerWidth - 0.5) * 2); ny = -clamp((e.clientY / innerHeight - 0.5) * 2);
    apply();
  }, { passive: true });
  // Android/desktop: tilt works without asking. iOS: needs the "✨ Tilt" button.
  if (typeof DeviceOrientationEvent !== 'undefined' && !needsTiltPermission()) listenTilt();
}

/** iOS only: a small button that asks for motion permission. */
export function addTiltButton(parent) {
  if (!needsTiltPermission() || reduced) return null;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'mic tilt'; b.textContent = '✨ Tilt';
  b.addEventListener('click', async () => {
    try { if (await DeviceOrientationEvent.requestPermission() === 'granted') listenTilt(); } catch (e) {}
    b.remove();
  });
  parent.appendChild(b);
  return b;
}
