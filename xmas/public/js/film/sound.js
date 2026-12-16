// sound.js: the film's soundtrack, all synthesised (no files, nothing to license): a music-box carol,
// firework launches / booms / crackle, a whoosh and a hit tone per photo (per-style kit), and each style's
// own sound effects. schedule() works on a live AudioContext and on an OfflineAudioContext (MP4 export),
// with seeded noise so every render sounds the same.

import { DUR, hash, orbToT, puOf, mulberry32 } from './timeline.js';
import { kitOf } from './mg/kits.js';

/* own song + voice levels (the same targets as the 2D card's mix, js/pro/audio.js) */
const SONG_RMS = 0.06, VOICE_RMS = 0.2, DUCK = 0.2;
function rms(buf) { let s = 0, n = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i += 4) { s += d[i] * d[i]; n++; } } return n ? Math.sqrt(s / n) : 0; }
function peak(buf) { let m = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i += 2) { const v = Math.abs(d[i]); if (v > m) m = v; } } return m; }
const levelTo = (buf, target, max) => { const r = rms(buf); return r > 1e-4 ? Math.min(max, target / r) : 1; };
/** Gain for the voice message: to VOICE_RMS (max ×12), never above 0.95 peak. Also used for "Play again". */
export function voiceGain(buf) { const p = peak(buf); return Math.min(levelTo(buf, VOICE_RMS, 12), p > 0 ? .95 / p : 1); }

/** Where the voice message starts: over the keepsake card. The film holds that frame until the voice ends. */
export const VOICE_AT = 27.6;
/** Length of the soundtrack (s): 30, or longer when a voice message runs past the end. */
export const soundLength = voice => Math.max(DUR, voice ? VOICE_AT + voice.duration + .4 : 0);

/**
 * Schedule the whole soundtrack on ctx starting at t0. song: the sender's own song (AudioBuffer, 30 s window) replaces
 * the music box; voice: the voice message (AudioBuffer), from 27.6 s over the keepsake, never faded, with the music
 * ducked under it. Returns the output gain (mute it to silence everything).
 */
export function schedule(F, ctx, t0, { muted = false, song = null, voice = null, dest = null } = {}) {
  const AC = ctx, rnd = mulberry32(20261225), music = !song;
  const OUT = AC.createGain(); OUT.gain.value = muted ? 0 : 1; OUT.connect(dest || AC.destination);   // dest: a MediaStream destination (video recording)
  const MG = AC.createGain(); MG.gain.value = .9; const comp = AC.createDynamicsCompressor(); MG.connect(comp).connect(OUT);
  const bus = AC.createGain(); bus.gain.value = .8; const ir = AC.createBuffer(2, AC.sampleRate * 2, AC.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < dd.length; i++) dd[i] = (rnd() * 2 - 1) * Math.pow(1 - i / dd.length, 3); }
  const cvr = AC.createConvolver(); cvr.buffer = ir; const wet = AC.createGain(); wet.gain.value = .4; bus.connect(MG); bus.connect(cvr); cvr.connect(wet).connect(MG);
  const note = (m, t, v = .08) => { const f = 440 * Math.pow(2, (m + 12 - 69) / 12); [[1, v, 1.8], [2, v * .3, .7], [4.07, v * .1, .3]].forEach(([mul, vol, dd]) => { const os = AC.createOscillator(), g = AC.createGain(); os.frequency.value = f * mul; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0003, t + dd); os.connect(g).connect(bus); os.start(t); os.stop(t + dd + .05); }); };
  /* the music box carol (public-domain melody); replaced by the sender's own song when there is one */
  if (music) {
    const mel = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3]];
    let tt = t0 + .3, mi = 0; while (tt - t0 < DUR - 1.2) { const [m, b] = mel[mi++ % mel.length]; note(m, tt); note(m - 12, tt, .03); tt += b * .42; }
  }
  const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  const noise = (at, dur, type, f0, f1, vol, q = 1) => { const s = AC.createBufferSource(); s.buffer = nb; const fl = AC.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, at); fl.frequency.exponentialRampToValueAtTime(f1, at + dur); const g = AC.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .01); g.gain.exponentialRampToValueAtTime(.0005, at + dur); s.connect(fl).connect(g).connect(MG); s.start(at); s.stop(at + dur + .05); };
  const tone = (at, f0, f1, dur, vol, type = 'sine') => { const os = AC.createOscillator(), g = AC.createGain(); os.type = type; os.frequency.setValueAtTime(f0, at); os.frequency.exponentialRampToValueAtTime(f1, at + dur); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .02); g.gain.exponentialRampToValueAtTime(.0005, at + dur); os.connect(g).connect(MG); os.start(at); os.stop(at + dur + .05); };
  const click = at => { noise(at, .05, 'highpass', 3000, 6000, .35, 1); tone(at, 1800, 900, .05, .08, 'square'); };
  const thud = at => { const os = AC.createOscillator(), g = AC.createGain(); os.frequency.setValueAtTime(110, at); os.frequency.exponentialRampToValueAtTime(45, at + .18); g.gain.setValueAtTime(.6, at); g.gain.exponentialRampToValueAtTime(.001, at + .22); os.connect(g).connect(MG); os.start(at); os.stop(at + .3); };
  /* fireworks: launch whistle, boom + sub thump, glitter crackle */
  F.sky.show.forEach(s => {
    noise(t0 + s.t0, s.tb - s.t0, 'bandpass', 500, 2400, .04, 3); const b = t0 + s.tb + .12; noise(b, 1.6, 'lowpass', 900, 60, .65 * s.boom, .7);
    const os = AC.createOscillator(), g = AC.createGain(); os.frequency.setValueAtTime(70, b); os.frequency.exponentialRampToValueAtTime(32, b + .8); g.gain.setValueAtTime(.5 * s.boom, b); g.gain.exponentialRampToValueAtTime(.001, b + .9); os.connect(g).connect(MG); os.start(b); os.stop(b + 1);
    s.rings.forEach(r => { if (!r.glitter) return; for (let i = 0; i < 30; i++) noise(b + r.life * (.55 + hash(i) * .5), .03 + hash(i + 1) * .03, 'highpass', 3000, 5000, .06 * hash(i + 2) + .015); });
  });
  /* motion-graphics hooks: each style has its own whoosh and hit tone */
  {
    const n3 = F.PH.length, K = kitOf(F.style), wf = K.snd[0], tf = K.snd[1];
    for (let k = 0; k < n3; k++) {
      const tk = orbToT(Math.max(0, puOf(F.style, k, n3) - .07), F.style, n3); noise(t0 + tk - .3, .45, 'bandpass', wf * .6, wf * 4, .16, 1.2);
      if (tf) { noise(t0 + tk - .12, .06, 'highpass', 2500, 6000, .16, 1); [tf, tf * 1.335].forEach((f, i) => { const os = AC.createOscillator(), g = AC.createGain(); os.frequency.value = f; g.gain.setValueAtTime(0, t0 + tk - .1 + i * .06); g.gain.linearRampToValueAtTime(.05, t0 + tk - .09 + i * .06); g.gain.exponentialRampToValueAtTime(.0004, t0 + tk + .9); os.connect(g).connect(MG); os.start(t0 + tk - .1 + i * .06); os.stop(t0 + tk + 1); }); }
      else { noise(t0 + tk - .12, .03, 'highpass', 3000, 7000, .3, 1); noise(t0 + tk - .05, .05, 'bandpass', 1200, 2400, .22, 1); }
    }
    [1.0, 2.3, 3.6, 4.9].forEach((tt, i) => noise(t0 + tt, .3, 'bandpass', wf + i * 200, wf * 3, .1, 1.5)); noise(t0 + 18.75, .7, 'bandpass', 300, 1800, .14, 1); noise(t0 + 27.6, .6, 'bandpass', 600, 3000, .18, 1.2);
  }
  /* per-style sound effects */
  const mod = F.mod(); if (mod && mod.sfx) mod.sfx({ t0, n: F.PH.length, noise, tone, click, thud, orbToT: o => orbToT(o, F.style, F.PH.length) });
  /* the sender's own song (instead of the music box), levelled like the music box; ducked to 20 % under the voice */
  if (song) {
    const s = AC.createBufferSource(), g = AC.createGain(), sg = levelTo(song, SONG_RMS, 6); s.buffer = song; g.gain.value = sg; s.connect(g).connect(MG); s.start(t0, 0, Math.min(song.duration, DUR));
    if (voice) { g.gain.setValueAtTime(sg, t0 + VOICE_AT - .3); g.gain.linearRampToValueAtTime(sg * DUCK, t0 + VOICE_AT); }
  }
  /* the voice message over the keepsake (its own path: not compressed with the music, not faded), levelled so a quiet
     phone recording is clearly heard (as on the 2D card), never clipping */
  if (voice) {
    const v = AC.createBufferSource(), g = AC.createGain(); v.buffer = voice; g.gain.value = voiceGain(voice); v.connect(g).connect(OUT); v.start(t0 + VOICE_AT);
    if (!song) { MG.gain.setValueAtTime(.9, t0 + VOICE_AT - .3); MG.gain.linearRampToValueAtTime(.3, t0 + VOICE_AT); }
  }
  MG.gain.setValueAtTime(voice && !song ? .3 : .9, t0 + DUR - 1.6); MG.gain.linearRampToValueAtTime(0, t0 + DUR);   // fade from the level it is at (with a song, only the song is ducked)
  return OUT;
}

/** Live playback: one AudioContext for the page (created on the first tap). */
let AC = null, MG = null;
/** ctx: an AudioContext already unlocked inside a tap (iOS), else one is made here. */
export function playLive(F, { muted = false, offset = 0, song = null, voice = null, ctx = null } = {}) {
  try { AC = ctx || AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (e) { return null; }
  stopLive(); MG = schedule(F, AC, AC.currentTime + .05 - offset, { muted, song, voice }); return MG;
}
export function stopLive() { if (MG) { try { MG.disconnect(); } catch (e) { /* gone */ } MG = null; } }
export function setMuted(m) { if (MG && AC) { MG.gain.cancelScheduledValues(AC.currentTime); MG.gain.setValueAtTime(m ? 0 : 1, AC.currentTime); } }
