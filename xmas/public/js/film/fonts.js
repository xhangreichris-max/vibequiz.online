// fonts.js (film): the reference's faces mapped to the site's self-hosted ones.
//   Cinzel → "Pro Cinzel" · Cormorant Garamond → "Pro Cormorant" · Pinyon Script → "Pro Pinyon" · Inter → system UI.
// Non-Latin text (Hindi, Bengali, Meitei, Tamil, Arabic…) loads the matching Noto face from Google Fonts on demand,
// only when that script is actually used.

import { loadFonts } from '../pro/fonts.js';

export const CIN = '"Pro Cinzel"';
export const COR = '"Pro Cormorant"';
export const PIN = '"Pro Pinyon"';
export const UI = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const SCR = [[/[ऀ-ॿ]/, 'Noto Serif Devanagari', '500'], [/[ঀ-৿]/, 'Noto Serif Bengali', '500'], [/[ꯀ-꯿ꫠ-꫿]/, 'Noto Sans Meetei Mayek', '500'],
  [/[஀-௿]/, 'Noto Serif Tamil', '500'], [/[ഀ-ൿ]/, 'Noto Serif Malayalam', '500'], [/[ఀ-౿]/, 'Noto Serif Telugu', '500'], [/[ಀ-೿]/, 'Noto Serif Kannada', '500'],
  [/[઀-૿]/, 'Noto Serif Gujarati', '500'], [/[਀-੿]/, 'Noto Sans Gurmukhi', '500'], [/[؀-ۿ]/, 'Noto Naskh Arabic', '500', 1], [/[֐-׿]/, 'Noto Serif Hebrew', '500', 1],
  [/[฀-๿]/, 'Noto Serif Thai', '500'], [/[぀-ヿ]/, 'Noto Serif JP', '500'], [/[가-힯]/, 'Noto Serif KR', '500'], [/[一-鿿]/, 'Noto Serif SC', '500'], [/[Ѐ-ӿ]/, 'Noto Serif', '500']];
const loaded = new Set();

/** The font spec for a piece of text: {fam, wt, rtl, latin}. Latin → the Cormorant italic used everywhere. */
export async function fontFor(text) {
  for (const [re, fam, wt, rtl] of SCR) if (re.test(text)) {
    if (!loaded.has(fam)) {
      loaded.add(fam);
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?family=${fam.replace(/ /g, '+')}:wght@${wt}&display=swap`;
      document.head.appendChild(l);
      await new Promise(r => { l.onload = r; l.onerror = r; setTimeout(r, 2500); });
    }
    await document.fonts.load(`${wt} 30px "${fam}"`, text).catch(() => {});
    return { fam: `"${fam}", serif`, wt, rtl: !!rtl, latin: false };
  }
  return { fam: `${COR}, Georgia, serif`, wt: 'italic 600', rtl: false, latin: true };
}
export const LATIN = { fam: `${COR}, serif`, wt: 'italic 600', rtl: false, latin: true };

/** Words of a text; scripts without spaces (Thai, CJK) are split by Intl.Segmenter. */
export function words(text) {
  text = text.trim(); if (/\s/.test(text)) return text.split(/\s+/);
  try { return [...new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text)].map(s => s.segment).filter(s => s.trim()); } catch (e) { return [...text]; }
}

/** The self-hosted faces (+ latin-ext when the names need it). */
export async function loadFilmFonts(texts) {
  await loadFonts(texts);
  await Promise.all([`800 40px ${CIN}`, `40px ${PIN}`, `italic 500 20px ${COR}`].map(f => document.fonts.load(f).catch(() => {})));
}
