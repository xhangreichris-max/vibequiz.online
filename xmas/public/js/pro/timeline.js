// timeline.js: build(opts) → the card's timeline object (all timings in ms from the start).
// Same timings as the approved demo (lab/pro-demo.html). Pure data: no DOM, no Math.random.

import { isLatin } from './fonts.js';

export const INTRO = 3800;            // the envelope reveal before the card (Pro only)
export const MAX_NAME = 24;
export const MAX_MSG = 160;

export const defaultMessage = to => `Dear ${to}, so grateful for you this year. May your Christmas be full of light, laughter and love.`;

/** Voice message timing (ms, card time incl. the intro): T.voice = { at, dur } or null; lengthens T.card / T.dur. */
export function setVoice(T, seconds) {
  const base = T.baseCard ?? (T.baseCard = T.card);
  T.card = base; T.voice = null;
  if (seconds > 0) {
    const at = T.sigEnd + VOICE_AFTER_SIG, dur = seconds * 1000;
    T.voice = { at: T.intro + at, dur };
    T.card = Math.max(base, at + dur + VOICE_TAIL);
  }
  T.dur = T.intro + T.card;
  return T;
}

/** mulberry32: seeded random in [0, 1). */
export const rnd = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

/** First letter for the wax seal (a whole grapheme, so "Ä" or "क्ष" stay intact). */
export function initial(name) {
  const s = String(name || '').trim();
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return ([...new Intl.Segmenter().segment(s)][0] || {}).segment || 'J'; } catch (e) {}
  return [...s][0] || 'J';
}

/**
 * opts: theme (from themes.js loadTheme), env (loadEnvelope), to, from, msg (optional custom text),
 *       pro (default true), photos (array of images; may fill in later), seed (uint32),
 *       voiceDur (s, optional): a voice message plays after the signature; the card is lengthened to fit it
 */
export const VOICE_AFTER_SIG = 400;   // ms after the signature is written
export const VOICE_TAIL = 3500;       // ms the card goes on after the voice message (the music comes back, then the card's fade-out)
export function build({ theme, env, to, from, msg = '', pro = true, photos = [], seed = 1, voiceDur = 0 }) {
  const X = theme.extra || {};
  const latin = isLatin(to);
  const text = String(msg || '').replace(/\s+/g, ' ').trim() || defaultMessage(to);
  const T = {
    th: theme, env, to, from, pro: !!pro, seed: seed >>> 0,
    y: Object.assign({ kick: 0.096, name: 0.122, merry: 0.595, xmas: 0.636, flour: 0.731, msg: 0.763, sig: 0.88 }, X.lay || {}),
    intro: pro ? INTRO : 0,
    photos: pro ? photos.slice(0, 6) : [photos[0]],
    words: text.split(' '),
    // the name animates letter by letter in Latin scripts; other scripts as one word (keeps shaping intact)
    nameUnits: latin ? [...to] : [to],
    latin,
    initial: initial(to),
  };
  const n = T.nameUnits.length;
  T.name = 3550; T.t3 = T.name + n * 65 + 900; T.xmas = T.t3 + 650; T.xmasEnd = T.xmas + 1700; T.flour = T.t3 + 2300; T.msg = T.t3 + 2900;
  T.sig = T.msg + T.words.length * 75 + 700; T.sigEnd = T.sig + 1500; T.end = T.sigEnd + 50; T.card = T.end + (pro ? 4600 : 3000); T.dur = T.intro + T.card;
  setVoice(T, pro ? voiceDur : 0);
  const R = rnd(T.seed ^ 0x9e3779b9);
  T.flakes = Array.from({ length: 56 }, (_, i) => ({ x: R(), y: R(), r: i < 46 ? R() * 0.0037 + 0.0013 : R() * 0.0068 + 0.0052, s: i < 46 ? R() * 0.00035 + 0.00015 : R() * 0.0007 + 0.0005, ph: R() * 6, front: i >= 46 }));
  T.cy = X.cy || 0.375;
  T.fw = Math.min(X.fwMax || 0.84, 0.54 / theme.frame.d);
  T.pd = T.fw * theme.frame.d * 1.05;
  return T;
}
