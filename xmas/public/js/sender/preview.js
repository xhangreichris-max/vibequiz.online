// preview.js: the sender's live card preview (step 2b).
// Nothing here loads until the share step is first shown: card CSS, GSAP, the variety engine,
// the renderer and the art manifest are fetched lazily, so the first screen stays light.

import { ROOT } from '../core/site.js';

let readyP = null;

function addCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = href;
  document.head.appendChild(l);
}

function addScript(src) {
  return new Promise(res => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => res(true); s.onerror = () => res(false);
    document.head.appendChild(s);
  });
}

/** Load everything the preview needs (once). Resolves to { V, R, manifest }. */
export function loadPreview() {
  if (!readyP) {
    readyP = (async () => {
      addCss(new URL('css/cardv2.css', ROOT).href);
      const [gsapOk, V, R] = await Promise.all([
        window.gsap ? true : addScript(new URL('vendor/gsap.min.js', ROOT).href),
        import('../card/variety.js'),
        import('../card/render.js'),
      ]);
      if (!gsapOk || !window.gsap) throw new Error('gsap failed to load');
      const manifest = await V.loadManifest();
      return { V, R, manifest };
    })();
  }
  return readyP;
}

/** Hero pool for the sender's own region (falls back to the whole pool). */
export function regionPool(V, manifest, win, region) {
  const pool = V.heroPool(manifest, win);
  const own = pool.filter(e => e.region === region);
  return own.length ? own : pool;
}

/** A different hero from the region pool (never the same one twice in a row, when there is a choice). */
export function pickNewHero(V, manifest, win, region, currentId) {
  const pool = regionPool(V, manifest, win, region);
  if (!pool.length) return null;
  const others = pool.filter(e => e.id !== currentId);
  const from = others.length ? others : pool;
  return from[Math.floor(Math.random() * from.length)];
}

let current = null;

/**
 * Render (or re-render) the preview card.
 * d = { to, from, win, variant, seed, region, heroId, message, verse (bool), mod (window module) }
 * opts.animate: play the entrance; opts.fade: cross-fade from the previous card (shuffle).
 * Returns the recipe (for the rarity badge).
 */
export async function renderPreview(host, d, { animate = true, fade = false } = {}) {
  const { V, R, manifest } = await loadPreview();
  const gsap = window.gsap;
  const rc = V.recipe(d.to, d.from, d.win, d.variant, { seed: d.seed, hero: d.heroId, region: d.region });
  const hero = V.heroEntry(manifest, d.heroId);
  const text = {
    to: d.to, from: d.from, greeting: 'Merry Christmas',
    kicker: d.verse ? d.mod.kicker : '✦ MERRY CHRISTMAS ✦',
    message: d.message,
    verse: d.verse ? { lines: d.mod.verse, ref: d.mod.ref } : null,
  };
  if (fade && current) {
    // never block on the tween: if animation frames are paused (tab in background), go on after 350 ms
    await Promise.race([
      new Promise(res => gsap.to(host, { autoAlpha: 0, y: 6, duration: 0.22, ease: 'power1.in', onComplete: res })),
      new Promise(res => setTimeout(res, 350)),
    ]);
  }
  if (current) current.destroy();
  current = R.renderCard(host, rc, text, { heroUrl: hero ? new URL(hero.file, ROOT).href : null, animate });
  host.onclick = () => current && current.replay();
  if (fade) gsap.fromTo(host, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power1.out' });
  else gsap.set(host, { autoAlpha: 1, y: 0 });
  return { rc, card: current };
}
