// carols.js: the film card's music choices. Six of our own arrangements of public-domain carols
// (xmas/tools/make_carols.py → audio/carols/<id>.mp3, ~40 s, -16 LUFS); the film uses the first 30 s through the same
// path as a sender's own song (levelled, ducked under a voice message, faded at the end). "box" = the original
// music-box carol, synthesised live (no file): the default, and what every link without "ms" plays.
// Free cards: the first four tracks. Pro: all six (plus the own song, which always wins over a carol).

import { fetchAudio } from '../pro/audio.js';

export const DEFAULT_CAROL = 'box';
export const CAROLS = [
  { id: 'box', name: 'Music box', icon: '🎼', note: 'Silent Night, the original', pro: false },
  { id: 'jingle', name: 'Jingle Bells', icon: '🔔', note: 'Piano and sleigh bells', pro: false },
  { id: 'silent', name: 'Silent Night', icon: '🌟', note: 'Music box and strings', pro: false },
  { id: 'deck', name: 'Deck the Halls', icon: '🎄', note: 'Piano and strings', pro: false },
  { id: 'wish', name: 'We Wish You a Merry Christmas', short: 'We Wish You', icon: '🎁', note: 'Music box', pro: false },
  { id: 'tree', name: 'O Christmas Tree', icon: '🌲', note: 'Piano and strings', pro: true },
  { id: 'joy', name: 'Joy to the World', icon: '✨', note: 'Piano and celesta', pro: true },
];
export const CAROL_IDS = CAROLS.map(c => c.id);
export const carolOf = id => CAROLS.find(c => c.id === id) || CAROLS[0];
/** The file of a track (null for the synthesised music box). */
export const carolUrl = id => (id && id !== DEFAULT_CAROL && CAROL_IDS.includes(id) ? new URL(`../../audio/carols/${id}.mp3`, import.meta.url).href : null);

const cache = new Map();
/** The decoded track (AudioBuffer), loaded the first time it is needed; null for the music box or on failure. */
export function loadCarol(id) {
  const url = carolUrl(id);
  if (!url) return Promise.resolve(null);
  if (!cache.has(id)) cache.set(id, fetchAudio(url).then(b => { if (!b) cache.delete(id); return b; }));
  return cache.get(id);
}
