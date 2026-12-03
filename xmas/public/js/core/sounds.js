// sounds.js: Howler sound map. Real CC0 files when present, Web Audio synth when not.
//   Shared SFX:  public/audio/sfx/<name>.mp3              (Howler)
//   Ambient:     public/windows/<id>/audio/ambient.mp3    (seamless Web Audio loop, see createLoop)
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
  ambient = createLoop(`${ROOT}windows/${windowId}/audio/ambient.mp3`);
  if (wantAmbient) ambientTo(...wantAmbient);
}

// ---------- seamless ambient loop (Web Audio, not Howler) ----------
// An MP3 has a few ms of encoder silence at the start and end, which Howler would loop as a gap.
// Here the decoded buffer loops between its first and last real sample (loopStart / loopEnd),
// the same on every browser. It goes through audio.js's master gain, so the mute button covers it.

/**
 * Where the real sound starts and ends in a decoded loop, in seconds. Works in 1 ms windows against
 * the file's own loudness (RMS − 15 dB): the decoder's warm-up and tail (−60…−80 dB) are cut off,
 * the ambience itself is kept. Measured in Chrome: this removes a ~25 ms dip at the loop point.
 */
function loopBounds(buf) {
  const d = buf.getChannelData(0), n = d.length, w = Math.max(1, Math.round(buf.sampleRate / 1000));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += d[i] * d[i];
  const th = (sum / n) * 0.0316;   // −15 dB (power)
  const loud = i => { let q = 0; for (let j = i; j < i + w; j++) q += d[j] * d[j]; return q / w > th; };
  let a = 0, b = n - w;
  while (a < n - w && !loud(a)) a += w;
  while (b > a && !loud(b)) b -= w;
  if (b - a < buf.sampleRate) return [0, buf.duration];   // too short or silent: loop it whole
  return [a / buf.sampleRate, (b + w) / buf.sampleRate];
}

/**
 * createLoop(url, { startAt }) → { ready: Promise<boolean>, to(vol, ms), stop(), failed }
 * Starts playing silently as soon as it is decoded; to() fades the volume.
 * Needs the AudioContext unlocked first (the gate tap does that).
 */
export function createLoop(url, { startAt = 0 } = {}) {
  const AC = audio.unlock(), out = audio.output();
  const loop = { failed: !AC || !out, src: null, gain: null, ready: null };
  if (loop.failed) { loop.ready = Promise.resolve(false); }
  else {
    loop.gain = AC.createGain(); loop.gain.gain.value = 0; loop.gain.connect(out);
    loop.ready = fetch(url)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => new Promise((res, rej) => AC.decodeAudioData(b, res, rej)))   // callback form: older Safari
      .then(buf => {
        const [s, e] = loopBounds(buf);
        const src = AC.createBufferSource();
        src.buffer = buf; src.loop = true; src.loopStart = s; src.loopEnd = e;
        src.connect(loop.gain);
        src.start(0, startAt < 0 ? Math.max(s, e + startAt) : Math.min(e - 0.05, s + startAt));   // startAt < 0: seconds before the seam (lab)
        loop.src = src;
        return true;
      })
      .catch(() => { loop.failed = true; return false; });
  }
  loop.to = (vol, ms = 1000) => {
    if (!loop.gain) return;
    const g = loop.gain.gain, t = AC.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(vol, t + Math.max(0.01, ms / 1000));
  };
  loop.stop = () => { try { loop.src && loop.src.stop(); } catch (e) {} if (loop.gain) loop.gain.disconnect(); };
  return loop;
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
  ambient.ready.then(ok => { if (ok) ambient.to(vol, ms); });
}
