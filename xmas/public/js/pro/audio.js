// audio.js: the Pro card's soundtrack, rendered offline in one go (music + sound effects), so the
// live card and the MP4 export (Phase C) get the exact same audio.
//
//   renderSoundtrack(T, rate, { music }) → Promise<AudioBuffer>
//
// Phase D: real CC0 recordings (audio/pro/<carol>.mp3, audio/sfx/seal-crack.mp3, audio/pro/envelope.mp3,
// see ASSETS-LICENSES.md). They load lazily, on the first render (seal twist / play / "Make video"),
// never on first paint. Any file that fails to load or decode falls back to the synth, per sound.
// Seeded noise only (same card → same sound).

import { rnd } from './timeline.js';

const ROOT = new URL('../../', import.meta.url);   // = public/
export const FILES = {
  music: { silent: 'audio/pro/silent.mp3', jingle: 'audio/pro/jingle.mp3', wish: 'audio/pro/wish.mp3' },
  crack: 'audio/sfx/seal-crack.mp3',
  paper: 'audio/pro/envelope.mp3',
};
const FILE_GAIN = { music: 0.32, crack: 0.9, paper: 0.7 };   // music measured to match the synth's loudness

// ---------- Pro audio: own song + voice message (T.audio = { song, voice }, AudioBuffers) ----------
// Both are mixed into the same offline soundtrack, so the live card and the MP4 sound the same.
export const SONG_SECONDS = 30;
const SONG_RMS = 0.025;    // own song loudness = the carol recordings (measured: carol RMS × FILE_GAIN.music = 0.024–0.028)
const VOICE_RMS = 0.16;    // voice level before the master bus (clearly above the ducked music)
const DUCK_MUSIC = 0.2, DUCK_SFX = 0.45;

/** RMS over all channels (sampled every 4th frame: fast enough for minutes of audio). */
export function rms(buf, from = 0, len = buf.length - from) {
  let sum = 0, n = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch), end = Math.min(d.length, from + len);
    for (let i = from; i < end; i += 4) { sum += d[i] * d[i]; n++; }
  }
  return n ? Math.sqrt(sum / n) : 0;
}
const levelTo = (buf, target, max) => { const r = rms(buf); return r > 1e-4 ? Math.min(max, target / r) : 1; };
function peak(buf) { let m = 0; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i += 2) { const v = Math.abs(d[i]); if (v > m) m = v; } } return m; }
/** The voice message on its own ("Play again"): about as loud as in the mix (master ×2.6), never clipping. */
export function voiceClipLevel(buf) { const p = peak(buf); return Math.min(levelTo(buf, VOICE_RMS, 12) * 2.6, p > 0 ? 0.95 / p : 1); }

/** decodeAudioData, callback form (older Safari); rate = the context's sample rate. */
export function decodeAudio(arrayBuffer, rate = 44100) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OAC(2, 1, rate);
  return new Promise((res, rej) => c.decodeAudioData(arrayBuffer, res, rej));
}
/** Fetch + decode (CORS); resolves to an AudioBuffer or null (404 / offline / undecodable). */
export function fetchAudio(url) {
  return fetch(url, { mode: 'cors', priority: 'high' }).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => decodeAudio(b)).catch(() => null);
}
/** A copy of seconds [start, start + len) of buf (the sender's own-song window). */
export function sliceAudio(buf, start, len = SONG_SECONDS) {
  const r = buf.sampleRate, a = Math.max(0, Math.floor(start * r)), n = Math.max(1, Math.min(buf.length - a, Math.floor(len * r)));
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, out = new OAC(buf.numberOfChannels, n, r).createBuffer(buf.numberOfChannels, n, r);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) out.getChannelData(ch).set(buf.getChannelData(ch).subarray(a, a + n));
  return out;
}

const decoded = new Map();
/** fetch + decode once per file; resolves to an AudioBuffer, or null (missing / blocked / undecodable). */
function decodeFile(path) {
  if (!path) return Promise.resolve(null);
  if (!decoded.has(path)) {
    decoded.set(path, fetch(new URL(path, ROOT).href)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(b => {
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OAC(1, 1, 44100);
        return new Promise((res, rej) => c.decodeAudioData(b, res, rej));   // callback form: older Safari
      })
      .catch(() => null));
  }
  return decoded.get(path);
}

/** The recordings this card uses ({ music, crack, paper }, each AudioBuffer or null). */
export async function loadSounds(musicId) {
  const [music, crack, paper] = await Promise.all([decodeFile(FILES.music[musicId]), decodeFile(FILES.crack), decodeFile(FILES.paper)]);
  return { music, crack, paper };
}

export const TRACKS = {
  silent: { label: '🎼 Silent Night', bpm: 84, inst: 'box', mel: [[67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, 0.5], [62, 1], [60, 6]], bass: [[48, 6], [48, 6], [43, 6], [48, 6], [41, 6], [48, 6], [41, 6], [48, 6], [43, 6], [48, 6], [43, 6], [48, 6]] },
  jingle: { label: '🔔 Jingle Bells', bpm: 150, inst: 'bell', sleigh: 1, mel: [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4], [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2], [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4], [65, 1], [65, 1], [65, 1.5], [65, 0.5], [65, 1], [64, 1], [64, 1], [64, 0.5], [64, 0.5], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]], bass: [[48, 4], [48, 4], [48, 4], [48, 4], [41, 4], [48, 4], [43, 4], [43, 4], [48, 4], [48, 4], [48, 4], [48, 4], [41, 4], [48, 4], [43, 4], [48, 4]] },
  wish: { label: '🎄 We Wish You', bpm: 132, inst: 'pizz', mel: [[62, 1], [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [64, 1], [60, 1], [64, 1], [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [66, 1], [62, 1], [62, 1], [71, 1], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [67, 1], [64, 1], [62, 0.5], [62, 0.5], [64, 1], [69, 1], [66, 1], [67, 3]], bass: [[43, 1], [43, 3], [36, 3], [38, 3], [38, 3], [40, 3], [36, 3], [38, 3], [43, 3]] },
};
export const MUSIC_IDS = Object.keys(TRACKS);
export const DEFAULT_MUSIC = 'silent';

/** Every sound effect as [ms, type, arg], in card time (same moments as the demo). */
export function sfxList(T) {
  const I = T.intro, pro = T.pro, L = [], add = (t, type, a) => L.push([t, type, a]);
  if (pro && I) { for (let t = 700; t < 1500; t += 110) add(t, 'tick'); add(1500, 'crack'); [1650, 1850, 2050, 2250].forEach(t => add(t, 'paper')); add(2550, 'whoosh'); add(I - 150, 'shimmer'); }
  add(I + 250, 'bell', 523.3); add(I + 250, 'shimmer'); if (!I) add(I + 1250, 'whoosh'); add(I + 1900, 'pop'); add(I + 2150, 'pop');
  T.nameUnits.forEach((_, i) => add(I + T.name + i * 65, 'tick')); add(I + T.name + T.nameUnits.length * 65 + 500, 'bell', 659.3);
  for (let i = 0; i < 5; i++) add(I + T.t3 + i * 85 + 200, 'tick');
  add(I + T.t3 + 300, 'bell', 698.5); add(I + T.xmas, 'shimmer'); add(I + T.xmasEnd, 'bell', 784); add(I + T.sig, 'shimmer');
  [523.3, 659.3, 784, 1046.5].forEach((f, i) => add(I + T.sigEnd + 50 + i * 180, 'bell', f));
  if (pro) [400, 1150, 1900, 2700, 3200].forEach(d => { add(I + T.end + d, 'launch'); add(I + T.end + d + 380, 'boom'); });
  return L;
}

/** Small synth kit on an (offline or live) AudioContext. */
function kit(ac, bus, R) {
  const rate = ac.sampleRate;
  const osc = (type, f, t, d, v, dest = bus, atk = 0.006) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(0.0003, t + d); o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.05); };
  const nbuf = ac.createBuffer(1, rate, rate); { const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const noise = (t, d, f, type, v, f2, dest = bus) => { const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.02, d * 0.3)); g.gain.exponentialRampToValueAtTime(0.0003, t + d); s.connect(fl).connect(g).connect(dest); s.start(t); s.stop(t + d + 0.05); };
  const bell = (f, t, v = 1, dest = bus) => { osc('sine', f, t, 2.2, 0.07 * v, dest); osc('sine', f * 2.01, t, 0.9, 0.022 * v, dest); osc('sine', f * 3.01, t, 0.4, 0.01 * v, dest); };
  return { osc, noise, bell };
}

/** The two swappable parts (see SWAP POINT above). */
export const PARTS = {
  music(ac, bus, K, T, dur, musicId, S = {}, dry = bus) {
    if (S.music) {   // a recording (CC0 carol or the sender's song): trimmed to the video, fade in, 2 s fade-out (loops if shorter)
      const endT = dur - 0.3, src = ac.createBufferSource(), g = ac.createGain(), v = S.musicGain ?? FILE_GAIN.music, fin = S.fadeIn ?? 1.2;
      src.buffer = S.music; src.loop = S.music.duration < endT;
      g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(v, fin);
      g.gain.setValueAtTime(v, Math.max(fin + 0.1, endT - 2)); g.gain.linearRampToValueAtTime(0, endT);
      src.connect(g).connect(dry);   // dry: the recording has its own room sound
      src.start(0); src.stop(endT + 0.05);
      return;
    }
    const tr = TRACKS[musicId] || TRACKS[DEFAULT_MUSIC], mus = ac.createGain(); mus.connect(bus);
    const beat = 60 / tr.bpm, start = 0.15, endT = dur - 0.3, { osc, noise } = K;
    mus.gain.setValueAtTime(0, 0); mus.gain.linearRampToValueAtTime(0.85, 1.2); mus.gain.setValueAtTime(0.85, Math.max(1.3, endT - 2)); mus.gain.linearRampToValueAtTime(0, endT);
    const mf = m => 440 * Math.pow(2, (m - 69) / 12);
    const play = (m, t, d) => {
      const f = mf(m + 12 * (tr.inst === 'box' ? 1 : 0));
      if (tr.inst === 'box') { osc('sine', f, t, 1.6, 0.11, mus, 0.004); osc('sine', f * 2, t, 0.6, 0.035, mus, 0.004); osc('sine', f * 4.07, t, 0.25, 0.012, mus, 0.003); }
      else if (tr.inst === 'bell') { osc('triangle', f, t, Math.max(0.5, d * beat * 1.2), 0.09, mus); osc('sine', f * 2.76, t, 0.4, 0.02, mus); }
      else { osc('triangle', f, t, 0.38, 0.12, mus, 0.003); osc('sine', f * 2, t, 0.15, 0.03, mus, 0.003); }
    };
    const loopLen = tr.mel.reduce((a, n) => a + n[1], 0), bassLen = tr.bass.reduce((a, n) => a + n[1], 0);
    for (let base = start; base < endT; base += loopLen * beat) { let tt = base; for (const [m, b] of tr.mel) { if (tt > endT) break; play(m, tt, b); tt += b * beat; } }
    for (let base = start; base < endT; base += bassLen * beat) { let tt = base; for (const [m, b] of tr.bass) { if (tt > endT) break; osc('sine', mf(m), tt, b * beat * 0.95, 0.07, mus, 0.03); osc('triangle', mf(m + 7), tt, b * beat * 0.9, 0.018, mus, 0.05); tt += b * beat; } }
    if (tr.sleigh) for (let tt = start; tt < endT; tt += beat / 2) noise(tt, 0.09, 7000, 'highpass', tt % beat < 0.01 ? 0.05 : 0.03, null, mus);
  },
  sfx(ac, bus, K, T, R, S = {}) {
    const { osc, noise, bell } = K;
    const file = (buf, t, v) => { const s2 = ac.createBufferSource(), g = ac.createGain(); s2.buffer = buf; g.gain.value = v; s2.connect(g).connect(bus); s2.start(t); };
    for (const [ms, type, a] of sfxList(T)) {
      const t = ms / 1000;
      if (type === 'tick') osc('sine', 2200 + R() * 700, t, 0.05, 0.02);
      else if (type === 'bell') bell(a, t);
      else if (type === 'pop') { osc('sine', 660, t, 0.16, 0.07); osc('sine', 990, t + 0.04, 0.2, 0.05); }
      else if (type === 'shimmer') noise(t, 1.3, 5000, 'highpass', 0.04);
      else if (type === 'whoosh') noise(t, 1.2, 300, 'bandpass', 0.16, 2400);
      else if (type === 'paper') { if (S.paper) file(S.paper, t, FILE_GAIN.paper); else noise(t, 0.5, 1800, 'bandpass', 0.08, 900); }
      else if (type === 'crack') { if (S.crack) file(S.crack, t, FILE_GAIN.crack); else { noise(t, 0.12, 2500, 'bandpass', 0.35); osc('square', 140, t, 0.08, 0.05); } }
      else if (type === 'launch') noise(t, 0.4, 600, 'bandpass', 0.05, 3500);
      else if (type === 'boom') { noise(t, 0.9, 180, 'lowpass', 0.22); noise(t + 0.05, 1.4, 6000, 'highpass', 0.03); }
    }
  },
};

/** The whole soundtrack (T.dur + 0.3 s), stereo. music = TRACKS key. */
export async function renderSoundtrack(T, rate = 44100, { music = DEFAULT_MUSIC } = {}) {
  const X = T.audio || {}, song = T.pro ? X.song : null, voice = T.pro && T.voice ? X.voice : null;
  const S = await loadSounds(T.pro && !song ? music : null);
  if (song) Object.assign(S, { music: song, musicGain: levelTo(song, SONG_RMS, 4), fadeIn: 1 });
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const dur = T.dur / 1000 + 0.3, ac = new OAC(2, Math.ceil(dur * rate), rate), R = rnd(T.seed ^ 0x5eed);
  const master = ac.createGain(); master.gain.value = 2.6;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
  const ir = ac.createBuffer(2, rate * 2.2, rate);   // simple reverb
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
  const conv = ac.createConvolver(); conv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.28; conv.connect(wet).connect(master); const lim = ac.createDynamicsCompressor();   // brick-wall limiter: the finale booms peaked above full scale (clipped in the MP4)
  lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
  master.connect(comp).connect(lim).connect(ac.destination);
  const bus = ac.createGain(); bus.connect(master); bus.connect(conv);                 // sound effects
  const mwet = ac.createGain(); mwet.connect(master); mwet.connect(conv);              // synth music (with reverb)
  const mdry = ac.createGain(); mdry.connect(master);                                  // recorded music (dry)
  const K = kit(ac, bus, R);
  if (T.pro) PARTS.music(ac, mwet, K, T, dur, music, S, mdry);
  PARTS.sfx(ac, bus, K, T, R, S);
  if (voice) {   // the voice message after the signature; music ducks to 20 %, effects to ~45 %, then back
    const at = T.voice.at / 1000, d = voice.duration;
    const duck = (p, to) => { p.setValueAtTime(1, Math.max(0, at - 0.3)); p.linearRampToValueAtTime(to, at); p.setValueAtTime(to, at + d); p.linearRampToValueAtTime(1, at + d + 0.7); };
    duck(mwet.gain, DUCK_MUSIC); duck(mdry.gain, DUCK_MUSIC); duck(bus.gain, DUCK_SFX);
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = voice; g.gain.value = levelTo(voice, VOICE_RMS, 12);
    src.connect(g).connect(master); src.start(at);
  }
  return ac.startRendering();
}

/** Live feedback while the receiver twists the seal (the offline track starts at the crack). */
export function liveTick(ac, out, strength = 1) {
  if (!ac || !out) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = 2200 + Math.random() * 700;   // live UI feedback only, not part of the rendered card
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * strength, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.05);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.07);
}
