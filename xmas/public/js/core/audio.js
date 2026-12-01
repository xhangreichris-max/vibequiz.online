// audio.js: Web Audio synthesis (bells, choir pad, noise SFX) behind one master gain.
// Phase 2 swaps in Howler + CC0 samples; the function names stay the same.

let AC = null, master = null;
let muted = false;
try { muted = localStorage.getItem('wc-muted') === '1'; } catch (e) {}

/** Create/resume the AudioContext. Call from a user gesture (iOS unlock). */
export function unlock() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(AC.destination);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}

/** The master gain (null before unlock). Other synths (fireworks.js) connect here so mute covers them. */
export const output = () => (unlock() ? master : null);

const muteListeners = [];
export const isMuted = () => muted;
export const onMuteChange = fn => { muteListeners.push(fn); };
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem('wc-muted', muted ? '1' : '0'); } catch (e) {}
  if (AC && master) master.gain.setTargetAtTime(muted ? 0 : 1, AC.currentTime, 0.05);
  muteListeners.forEach(fn => fn(muted));
}

/** One enveloped oscillator. t0 = seconds from now. */
export function tone(f, t0 = 0, dur = 1, type = 'sine', v = 0.12) {
  const a = unlock(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + (dur > 2 ? 0.6 : 0.02));
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

/** Filtered noise burst (paper, seal, whoosh, match...). */
export function noise(dur, f, type = 'bandpass', v = 0.2) {
  const a = unlock(); if (!a) return;
  const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0);
  for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
  const s = a.createBufferSource(); s.buffer = b;
  const fl = a.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
  const g = a.createGain(); g.gain.value = v;
  s.connect(fl).connect(g).connect(master); s.start();
}

export function bell(f, t0 = 0) {
  tone(f, t0, 1.6, 'sine', 0.11);
  tone(f * 2, t0, 0.7, 'sine', 0.03);
  tone(f * 3.01, t0, 0.35, 'sine', 0.012);
}

/**
 * Play a melody on the bell.
 * opts: start (s), step (s), long (s), isLong(i) => bool
 * Returns the total length in seconds.
 */
export function playTune(notes, { start = 0.25, step = 0.42, long = 0.8, isLong = null } = {}) {
  let t = start;
  notes.forEach((f, i) => { bell(f, t); t += (isLong && isLong(i)) ? long : step; });
  return t;
}

export function choir() {
  [[261.6, 329.6, 392], [293.7, 370, 440], [261.6, 329.6, 392, 523.3]].forEach((ch, i) =>
    ch.forEach(f => { tone(f, i * 1.6, 3.2, 'sine', 0.05); tone(f * 1.003, i * 1.6, 3.2, 'triangle', 0.02); }));
}
export function bells() {
  [784, 659, 587, 523, 587, 659, 784, 1046].forEach((f, i) => { tone(f, i * 0.32, 2.2, 'sine', 0.09); tone(f * 2.76, i * 0.32, 0.8, 'sine', 0.02); });
}
export function chime() {
  [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, i * 0.11, 1.2, 'sine', 0.08));
}

/** Named interaction sounds. */
export const sfx = {
  seal:    () => noise(0.12, 3000, 'bandpass', 0.5),
  flap:    () => noise(0.5, 900, 'bandpass', 0.15),
  paper:   () => noise(0.5, 800, 'bandpass', 0.2),
  open:    () => noise(0.4, 700, 'bandpass', 0.18),
  cloud:   () => noise(0.6, 600, 'lowpass', 0.15),
  match:   () => { noise(0.18, 2600, 'bandpass', 0.35); setTimeout(() => noise(0.4, 900, 'lowpass', 0.12), 120); },
  scratch: () => noise(0.03, 4200, 'highpass', 0.025),
  verse:   () => { tone(523, 0, 3, 'sine', 0.04); tone(659, 0, 3, 'sine', 0.03); },
};
