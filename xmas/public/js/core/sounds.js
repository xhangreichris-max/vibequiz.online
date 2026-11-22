// sounds.js: Howler sound map. Real CC0 files when present, Web Audio synth when not.
//   Shared SFX:  public/audio/sfx/<name>.mp3
//   Ambient:     public/windows/<id>/audio/ambient.mp3   (loop)
// A missing file just fails to load (one 404) and play() falls back to the synth silently.

import * as audio from './audio.js';

const ROOT = new URL('../../', import.meta.url).href;      // = public/
export const BASE_SFX = ['seal-crack', 'paper', 'whoosh', 'bells'];
export const ALL_SFX = ['seal-crack', 'paper', 'match', 'frost', 'glass', 'whoosh', 'bells'];

const SYNTH = {
  'seal-crack': audio.sfx.seal,
  paper: audio.sfx.paper,
  match: audio.sfx.match,
  frost: () => audio.noise(0.25, 5200, 'highpass', 0.05),
  glass: audio.chime,
  whoosh: audio.sfx.cloud,
  bells: audio.bells,
};

const howls = {};
let ambient = null, howlerP = null;

function loadHowler() {
  if (window.Howl) return Promise.resolve(true);
  if (!howlerP) {
    howlerP = new Promise(res => {
      const s = document.createElement('script');
      s.src = new URL('../../vendor/howler.min.js', import.meta.url).href;
      s.onload = () => res(true); s.onerror = () => res(false);
      document.head.appendChild(s);
    });
  }
  return howlerP;
}

function make(src, opts = {}) {
  const h = new window.Howl({ src: [src], preload: true, ...opts });
  h.once('loaderror', () => { h.wcFailed = true; });
  return h;
}

/** Start loading Howler + this window's sounds (call once, early; non-blocking). */
export async function initSounds(windowId, extraSfx = []) {
  if (!(await loadHowler())) return;
  window.Howler.mute(audio.isMuted());
  audio.onMuteChange(m => window.Howler.mute(m));
  [...new Set([...BASE_SFX, ...extraSfx])].filter(n => ALL_SFX.includes(n)).forEach(n => {
    howls[n] = make(`${ROOT}audio/sfx/${n}.mp3`, { volume: 0.8 });
  });
  ambient = make(`${ROOT}windows/${windowId}/audio/ambient.mp3`, { loop: true, volume: 0 });
}

/** Play a named sound: the real file if loaded, otherwise the synth version. */
export function play(name) {
  const h = howls[name];
  if (h && !h.wcFailed && h.state() === 'loaded') { h.play(); return; }
  const f = SYNTH[name]; if (f) f();
}

/** Fade the ambient loop in (or to a new level). Silent if there is no file. */
export function ambientTo(vol = 0.35, ms = 2500) {
  if (!ambient || ambient.wcFailed) return;
  const go = () => {
    if (ambient.wcFailed) return;
    if (!ambient.playing()) ambient.play();
    ambient.fade(ambient.volume(), vol, ms);
  };
  if (ambient.state() === 'loaded') go(); else ambient.once('load', go);
}
