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

/** Page open: fetch only the small Howler library (no sound files), so it's ready for the gate tap. */
export function preloadHowler() { loadHowler(); }

let started = false, wantAmbient = null;

function createSounds(windowId, extraSfx) {
  window.Howler.mute(audio.isMuted());
  audio.onMuteChange(m => window.Howler.mute(m));
  [...new Set([...BASE_SFX, ...extraSfx])].filter(n => ALL_SFX.includes(n)).forEach(n => {
    howls[n] = make(`${ROOT}audio/sfx/${n}.mp3`, { volume: 0.8 });
  });
  ambient = make(`${ROOT}windows/${windowId}/audio/ambient.mp3`, { loop: true, volume: 0 });
  if (wantAmbient) ambientTo(...wantAmbient);
}

/** iOS/Android: resume Howler's AudioContext. Only works inside a user gesture. */
function resumeHowler() {
  try { const c = window.Howler && window.Howler.ctx; if (c && c.state !== 'running') c.resume(); } catch (e) {}
}

/**
 * Call ONCE, synchronously inside the gate (seal) tap: starts loading this window's sound files.
 * If Howler is already loaded, its AudioContext is created + resumed inside this same tap (unlock).
 * If not, files load when it arrives and Howler unlocks on the next tap (its own autoUnlock).
 */
export function initSounds(windowId, extraSfx = []) {
  if (started) return;
  started = true;
  if (window.Howl) { createSounds(windowId, extraSfx); resumeHowler(); return; }
  loadHowler().then(ok => { if (ok) createSounds(windowId, extraSfx); });
}

/** Play a named sound: the real file if loaded, otherwise the synth version. */
export function play(name) {
  const h = howls[name];
  if (h && !h.wcFailed && h.state() === 'loaded') { h.play(); return; }
  const f = SYNTH[name]; if (f) f();
}

/** Fade the ambient loop in (or to a new level). Silent if there is no file. */
export function ambientTo(vol = 0.35, ms = 2500) {
  if (!ambient) { wantAmbient = [vol, ms]; return; }   // not created yet: start it once it exists
  if (ambient.wcFailed) return;
  const go = () => {
    if (ambient.wcFailed) return;
    if (!ambient.playing()) ambient.play();
    ambient.fade(ambient.volume(), vol, ms);
  };
  if (ambient.state() === 'loaded') go(); else ambient.once('load', go);
}
