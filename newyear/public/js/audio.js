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
  const a = AC;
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
