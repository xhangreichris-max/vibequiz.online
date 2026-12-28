// audio.js: in-browser music + sound effects (no files yet). Auld Lang Syne (1788) and the Shchedryk bell motif
// (Leontovych, 1916) are public domain; "Starlight" is our own arpeggio. Music is medium, effects quieter.
// Nothing makes a sound before the first touch (ensure() is only called from a pointer/click handler).
let AC = null, M = null, on = true;
const N = n => 440 * Math.pow(2, (n - 69) / 12);

export function ensure() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  if (!AC._m) {
    const a = AC; a._m = a.createGain(); a._m.gain.value = 0.34;
    const d = a.createConvolver(), n = a.sampleRate * 2, b = a.createBuffer(2, n, a.sampleRate);
    for (let c = 0; c < 2; c++) { const ch = b.getChannelData(c); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    d.buffer = b; const wet = a.createGain(); wet.gain.value = 0.3;
    a._m.connect(a.destination); a._m.connect(d); d.connect(wet); wet.connect(a.destination);
    a._fx = a.createGain(); a._fx.gain.value = 0.42; a._fx.connect(a._m);       // effects quieter than music
    a._mu = a.createGain(); a._mu.gain.value = 0.62; a._mu.connect(a._m);
  }
  return AC;
}
export const ready = () => !!(AC && AC.state === 'running');
export const soundOn = () => on;
export function setSound(v) { on = !!v; if (!on) stopMusic(); }

function tone(bus, f, t0, g, dur, parts = [[1, 1], [2.01, 0.4], [3.02, 0.18], [4.2, 0.08]], type = 'sine') {
  const a = bus.context;
  parts.forEach(([r, amp]) => {
    const o = a.createOscillator(), e = a.createGain(); o.type = type; o.frequency.value = f * r;
    e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g * amp, t0 + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t0 + dur / r);
    o.connect(e); e.connect(bus); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}
const live = () => on && AC && AC._m;
export function bell(f, t = 0, g = 0.12, dur = 2.2) { if (live()) tone(AC._fx, f, AC.currentTime + t, g, dur); }
export function noise(t, g, dur, f0, f1) {
  if (!live()) return;
  const a = AC, t0 = a.currentTime + t, n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const e = a.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g, t0 + dur * 0.4); e.gain.linearRampToValueAtTime(0, t0 + dur);
  s.connect(bp); bp.connect(e); e.connect(a._fx); s.start(t0);
}
/** a soft cloth rustle, our own synth: noise in tiny random grains (the crinkle of woven cloth), high-passed and swept
 *  through a band filter; quiet, under the music. Used live (rustle) and in the MP4 soundtrack (renderSoundtrack). */
function rustleInto(a, dest, t0, dur, g, f0, f1) {
  const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  let env = 0, tgt = 0, left = 0;
  for (let i = 0; i < n; i++) {
    if (left-- <= 0) { left = a.sampleRate * (0.004 + Math.random() * 0.018); tgt = Math.random() < 0.4 ? 0.25 + Math.random() * 0.75 : 0.06 * Math.random(); }
    env += (tgt - env) * 0.015; d[i] = (Math.random() * 2 - 1) * env;
  }
  const s = a.createBufferSource(); s.buffer = b;
  const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const e = a.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g, t0 + dur * 0.25); e.gain.setValueAtTime(g, t0 + dur * 0.5); e.gain.linearRampToValueAtTime(0, t0 + dur);
  s.connect(hp); hp.connect(bp); bp.connect(e); e.connect(dest); s.start(t0); s.stop(t0 + dur + 0.02);
  return s;
}
export function rustle(t, dur, g, f0, f1) { return live() ? rustleInto(AC, AC._fx, AC.currentTime + t, dur, g, f0, f1) : null; }
export function thump(t = 0, g = 0.22) {
  if (!live()) return;
  const a = AC, t0 = a.currentTime + t, o = a.createOscillator(), e = a.createGain();
  o.frequency.setValueAtTime(90, t0); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.5);
  e.gain.setValueAtTime(g, t0); e.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7); o.connect(e); e.connect(a._fx); o.start(t0); o.stop(t0 + 0.8);
}

// songs: melody [midi, beats]
const SONG = {
  auld: { bpm: 84, mel: [[67, 1], [72, 1.5], [72, 0.5], [72, 1], [76, 1], [74, 1.5], [72, 0.5], [74, 1], [76, 1], [72, 1.5], [72, 0.5], [76, 1], [79, 1], [81, 3], [81, 1], [79, 1.5], [76, 0.5], [76, 1], [72, 1], [74, 1.5], [72, 0.5], [74, 1], [76, 0.5], [74, 0.5], [72, 1.5], [69, 0.5], [69, 1], [67, 1], [72, 3], [0, 1]],
    ch: [[48, 55, 64], [48, 55, 64], [43, 50, 59], [48, 55, 64], [41, 48, 57], [48, 55, 64], [43, 50, 59], [48, 55, 64]], kind: 'box' },
  bells: { bpm: 100, mel: [[70, 1], [69, 0.5], [70, 0.5], [67, 1]], ch: [[43, 50, 55], [41, 48, 53], [39, 46, 51], [38, 45, 50]], kind: 'bell' },
  star: { bpm: 72, arp: [[60, 64, 67, 71, 74], [57, 60, 64, 67, 72], [53, 57, 60, 64, 69], [55, 59, 62, 67, 71]], kind: 'piano' },
};
export const playing = () => (M ? M.id : '');
export function stopMusic() { if (M) { clearInterval(M.iv); if (AC) M.g.gain.setTargetAtTime(0, AC.currentTime, 0.3); M = null; } }
export function playMusic(id) {
  stopMusic();
  if (!id || id === 'none' || !on || !ensure()) return;
  const s = SONG[id]; if (!s) return;
  const a = AC, g = a.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, a.currentTime, 0.8); g.connect(a._mu);
  const bt = 60 / s.bpm; let t = a.currentTime + 0.15, i = 0, bar = 0, beats = 0;
  const sched = () => {
    while (t < a.currentTime + 0.6) {
      if (s.kind === 'box') {
        const [n, b] = s.mel[i % s.mel.length];
        if (i % s.mel.length === 0) beats = 0;
        if (n) tone(g, N(n + 12), t, 0.11, 1.6, [[1, 1], [3, 0.12], [5.4, 0.05]]);
        if (Math.abs(beats % 4) < 0.01) s.ch[Math.floor(beats / 4) % s.ch.length].forEach(m => tone(g, N(m), t, 0.03, 3.2, [[1, 1], [2, 0.2]], 'triangle'));
        beats += b; t += b * bt; i++;
      } else if (s.kind === 'bell') {
        const [n, b] = s.mel[i % 4]; tone(g, N(n + 12), t, 0.08, 1.3);
        if (i % 4 === 0) { s.ch[bar % 4].forEach(m => tone(g, N(m), t, 0.025, 3 * bt * 1.2, [[1, 1], [2, 0.3]], 'triangle')); bar++; }
        t += b * bt; i++;
      } else {
        const c = s.arp[Math.floor(i / 8) % 4], n = c[[0, 2, 4, 1, 3, 4, 2, 1][i % 8]];
        tone(g, N(n + 12), t, 0.07, 2.4, [[1, 1], [2, 0.25], [3, 0.08]]);
        if (i % 8 === 0) tone(g, N(c[0] - 12), t, 0.05, 5, [[1, 1], [2, 0.2]], 'triangle');
        t += bt / 2; i++;
      }
    }
  };
  sched(); M = { id, g, iv: setInterval(sched, 120) };
}

/** schedule a song into any context (live or offline) from t0 to t1 (seconds, context time) */
function scheduleSong(a, g, id, t0, t1) {
  const s = SONG[id]; if (!s) return;
  const bt = 60 / s.bpm; let t = t0, i = 0, bar = 0, beats = 0;
  while (t < t1) {
    if (s.kind === 'box') {
      const [n, b] = s.mel[i % s.mel.length]; if (i % s.mel.length === 0) beats = 0;
      if (n) tone(g, N(n + 12), t, 0.11, 1.6, [[1, 1], [3, 0.12], [5.4, 0.05]]);
      if (Math.abs(beats % 4) < 0.01) s.ch[Math.floor(beats / 4) % s.ch.length].forEach(m => tone(g, N(m), t, 0.03, 3.2, [[1, 1], [2, 0.2]], 'triangle'));
      beats += b; t += b * bt; i++;
    } else if (s.kind === 'bell') {
      const [n, b] = s.mel[i % 4]; tone(g, N(n + 12), t, 0.08, 1.3);
      if (i % 4 === 0) { s.ch[bar % 4].forEach(m => tone(g, N(m), t, 0.025, 3 * bt * 1.2, [[1, 1], [2, 0.3]], 'triangle')); bar++; }
      t += b * bt; i++;
    } else {
      const c = s.arp[Math.floor(i / 8) % 4], n = c[[0, 2, 4, 1, 3, 4, 2, 1][i % 8]];
      tone(g, N(n + 12), t, 0.07, 2.4, [[1, 1], [2, 0.25], [3, 0.08]]);
      if (i % 8 === 0) tone(g, N(c[0] - 12), t, 0.05, 5, [[1, 1], [2, 0.2]], 'triangle');
      t += bt / 2; i++;
    }
  }
}

/** the Status video soundtrack, rendered offline: reveal whoosh + bells at `reveal` s, the music after it, fireworks
 *  thumps, cloth rustles (the bundle unfold: [start, length, gain, low Hz, high Hz]), fade out at the end. → AudioBuffer */
export async function renderSoundtrack(music, seconds, rate, { reveal = 1.0, booms = [], rustles = [] } = {}) {
  const a = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
  const master = a.createGain(); master.gain.value = 0.34; master.connect(a.destination);
  master.gain.setValueAtTime(0.34, Math.max(0, seconds - 1.2)); master.gain.linearRampToValueAtTime(0, seconds);
  const fx = a.createGain(); fx.gain.value = 0.42; fx.connect(master);
  const mu = a.createGain(); mu.gain.value = 0.62; mu.connect(master);
  // whoosh
  const n = Math.floor(rate * 0.9), nb = a.createBuffer(1, n, rate), d = nb.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const ns = a.createBufferSource(); ns.buffer = nb; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(300, reveal); bp.frequency.exponentialRampToValueAtTime(4500, reveal + 0.9);
  const ne = a.createGain(); ne.gain.setValueAtTime(0, reveal); ne.gain.linearRampToValueAtTime(0.18, reveal + 0.36); ne.gain.linearRampToValueAtTime(0, reveal + 0.9);
  ns.connect(bp); bp.connect(ne); ne.connect(fx); ns.start(reveal);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(fx, f, reveal + 0.55 + i * 0.12, 0.08, 2.2));
  rustles.forEach(([t, dur, g, f0, f1]) => { if (t < seconds) rustleInto(a, fx, t, dur, g, f0, f1); });
  booms.forEach(t => { const o = a.createOscillator(), e = a.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.5); e.gain.setValueAtTime(0.1, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(e); e.connect(fx); o.start(t); o.stop(t + 0.8); });
  if (music && music !== 'none') { const g = a.createGain(); g.gain.setValueAtTime(0, reveal + 0.35); g.gain.linearRampToValueAtTime(1, reveal + 1.6); g.connect(mu); scheduleSong(a, g, music, reveal + 0.4, seconds); }
  return loudnorm(await a.startRendering());
}

/* ---------- export loudness (the files only; the live card's volume is set by the gains in ensure()) ----------
 * The mix above is built for the live card and comes out near -39 LUFS: far too quiet in WhatsApp / Instagram.
 * loudnorm(): ITU-R BS.1770 integrated loudness (K-weighting, 400 ms blocks, -70 LUFS + relative -10 LU gates), one
 * gain to EXPORT_LUFS, then a soft limiter whose ceiling leaves 1 dB under EXPORT_TP for the inter-sample peaks and
 * the AAC encoder; a 4x oversampled true-peak check pulls the gain back if a peak still gets too close. Silence (a
 * teaser with nothing to hear) is left as it is. */
export const EXPORT_LUFS = -16, EXPORT_TP = -1.5;
function biquad(x, b0, b1, b2, a0, a1, a2) {
  const y = new Float32Array(x.length); b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  return y;
}
function kWeight(x, fs) {                                         // BS.1770 stage 1 (high shelf) + stage 2 (RLB high-pass)
  let w = 2 * Math.PI * 1500 / fs, A = Math.pow(10, 4 / 40), al = Math.sin(w) / (2 * Math.SQRT1_2), c = Math.cos(w), s = 2 * Math.sqrt(A) * al;
  const y = biquad(x, A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s), (A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s);
  w = 2 * Math.PI * 38 / fs; al = Math.sin(w) / (2 * 0.5); c = Math.cos(w);
  return biquad(y, (1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
}
const TP_K = [1, 2, 3].map(p => { const f = p / 4, r = []; for (let j = -11; j <= 12; j++) { const t = f - j; r.push((t ? Math.sin(Math.PI * t) / (Math.PI * t) : 1) * (0.5 + 0.5 * Math.cos(Math.PI * t / 12.5))); } return r; });
function truePeak(chs) {                                          // 4x oversampled, around the loud samples only (cheap on phones)
  let pk = 0; for (const x of chs) for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > pk) pk = Math.abs(x[i]);
  const thr = pk * 0.7; let tp = pk;
  for (const x of chs) for (let i = 11; i < x.length - 12; i++) {
    if (Math.abs(x[i]) < thr && Math.abs(x[i + 1]) < thr) continue;
    for (const r of TP_K) { let v = 0; for (let j = 0; j < 24; j++) v += x[i - 11 + j] * r[j]; if (Math.abs(v) > tp) tp = Math.abs(v); }
  }
  return tp;
}
/** → { lufs, tp } (tp in dBTP) of an AudioBuffer; lufs = -Infinity for silence */
export function measureLoudness(buf) {
  const fs = buf.sampleRate, chs = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const blk = Math.round(0.4 * fs), hop = Math.round(0.1 * fs), n = buf.length, z = [];
  const sums = chs.map(x => { const k = kWeight(x, fs), s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + k[i] * k[i]; return s; });
  for (let s0 = 0; s0 + blk <= n; s0 += hop) { let e = 0; for (const s of sums) e += (s[s0 + blk] - s[s0]) / blk; z.push(e); }
  const L = e => -0.691 + 10 * Math.log10(e), mean = a => a.reduce((p, q) => p + q, 0) / a.length;
  const abs = z.filter(e => e > 0 && L(e) > -70);
  const tp = 20 * Math.log10(truePeak(chs) || 1e-9);
  if (!abs.length) return { lufs: -Infinity, tp };
  const rel = L(mean(abs)) - 10, g = abs.filter(e => L(e) > rel);
  return { lufs: L(mean(g)), tp };
}
export function loudnorm(buf, target = EXPORT_LUFS, tpMax = EXPORT_TP) {
  const m = measureLoudness(buf); if (!isFinite(m.lufs)) return buf;
  const chs = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const C = Math.pow(10, (tpMax - 1) / 20), T = C * 0.66;      // limiter ceiling (1 dB under the true-peak limit) and knee
  const apply = g => { for (const x of chs) for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a <= T ? v : Math.sign(v) * (T + (C - T) * Math.tanh((a - T) / (C - T))); } };
  apply(Math.pow(10, (target - m.lufs) / 20));
  const tp = 20 * Math.log10(truePeak(chs) || 1e-9);
  if (tp > tpMax - 0.8) { const k = Math.pow(10, (tpMax - 0.8 - tp) / 20); for (const x of chs) for (let i = 0; i < x.length; i++) x[i] *= k; }
  return buf;
}
