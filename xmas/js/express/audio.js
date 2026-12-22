// audio.js: the Express sound, all Web Audio (no files): music box (Jingle Bells 1857 / Silent Night 1818, public
// domain melodies), chug, whistle, bells, clink, chimes. Ported from the approved demo. Starts on the "Board" tap.
let ac = null, master = null, chug = null, songGen = 0;

export function audio() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
    // a hidden tab goes quiet; it plays on when the reader comes back
    document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });
  } catch (e) { ac = null; }
}
export const N = n => 440 * Math.pow(2, (n - 69) / 12);
export const now = () => (ac ? ac.currentTime : 0);

export function tone(f, t, d, type = 'sine', v = 0.15) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
}
export function noise(d, f0, f1, v = 0.3, type = 'bandpass') {
  if (!ac) return;
  const t = ac.currentTime, b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; fl.type = type;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(fl).connect(g).connect(master); s.start();
}
export function chime() { if (!ac) return; const t = ac.currentTime; [84, 88, 91, 96].forEach((n, i) => tone(N(n), t + i * 0.07, 1.4, 'sine', 0.08)); }
export function bell(t) { [1, 2.4, 3, 4.2].forEach((m, i) => tone(196 * m, t, 2.6 - i * 0.4, 'sine', 0.09 / (i + 1))); }
export function clink() { const t = now(); [2600, 3320, 4180].forEach((f, i) => tone(f, t + i * 0.01, 1.2, 'sine', 0.05)); }
export function whistle() {
  if (!ac) return;
  const t = ac.currentTime;
  [740, 880, 1110].forEach(f => {
    const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f; l.frequency.value = 6; lg.gain.value = 8; l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.15); g.gain.setValueAtTime(0.06, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.6);
    o.connect(g).connect(master); o.start(t); l.start(t); o.stop(t + 1.7); l.stop(t + 1.7);
  });
  noise(1.8, 1200, 500, 0.12);
}
export function startChug() { if (!ac || chug) return; let i = 0; chug = setInterval(() => { noise(0.18, i % 2 ? 500 : 900, 200, i % 4 === 0 ? 0.12 : 0.06, 'lowpass'); i++; }, 230); }
export function stopChug() { clearInterval(chug); chug = null; }

const MEL = [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]];
// Silent Night (1818) for the quiet chapters
const SIL = [[67,1.5],[69,.5],[67,1],[64,3],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],[69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[77,1.5],[74,.5],[71,1],[72,3],[76,3],[72,1.5],[67,.5],[64,1],[67,1.5],[65,.5],[62,1],[60,6]];
/** 'jb' (Jingle Bells) or 'sil' (Silent Night), looped; a new call replaces the running tune. */
export function music(which) {
  if (!ac) return;
  const gen = ++songGen, mel = which === 'sil' ? SIL : MEL, b = which === 'sil' ? 0.38 : 0.3;
  let t = ac.currentTime + 0.4;
  const loop = () => {
    if (gen !== songGen) return;
    let tt = Math.max(t, ac.currentTime + 0.05);
    for (const [n, d] of mel) { tone(N(n + 12), tt, d * b * 2, 'sine', 0.045); tone(N(n + 24), tt, d * b, 'triangle', 0.01); tt += d * b; }
    const len = tt - t; t = tt + b * 2;
    setTimeout(loop, (len + b * 2 - 1) * 1000);
  };
  loop();
}
