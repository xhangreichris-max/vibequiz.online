// fonts.js: the Pro card's three self-hosted faces (vendor/fonts/) + safe fallback stacks.
// Any glyph a face doesn't have (Hindi, Tamil, CJK…) falls through to the system serif, so a
// name never shows as boxes. Always `await loadFonts(...)` before the first draw.

const SERIF = '"Noto Serif", "Nirmala UI", "Noto Serif Devanagari", "Kohinoor Devanagari", Georgia, "Times New Roman", serif';
export const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const cinzel = px => `800 ${px}px "Pro Cinzel", ${SERIF}`;
export const cormorant = px => `italic 500 ${px}px "Pro Cormorant", ${SERIF}`;
export const pinyon = px => `${px}px "Pro Pinyon", ${SERIF}`;
export const ui = (px, w = 600) => `${w} ${px}px ${UI}`;

/** Latin + Latin-Extended only (with accents). Anything else gets whole-word animation and fallback fonts. */
export const isLatin = s => /^[\p{Script=Latin}\p{M}\p{N}\s'’.,!?&\-]*$/u.test(String(s || ''));

let cssP = null;
function css() {
  if (!cssP) {
    cssP = new Promise(res => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = new URL('../../vendor/fonts/fonts.css', import.meta.url).href;
      l.onload = l.onerror = () => res();
      document.head.appendChild(l);
    });
  }
  return cssP;
}

/**
 * Load the faces for the given texts (names, message) so latin-ext subsets come too when needed.
 * Never blocks longer than `timeout` ms (a slow network falls back to the system serif).
 */
export async function loadFonts(texts = [], timeout = 4000) {
  await css();
  const sample = ('Merry Christmas MERRY ' + texts.join(' ')).slice(0, 400);
  const faces = [cinzel(40), cormorant(20), pinyon(40)];
  const all = Promise.all(faces.map(f => document.fonts.load(f, sample).catch(() => [])));
  await Promise.race([all, new Promise(r => setTimeout(r, timeout))]);
}
