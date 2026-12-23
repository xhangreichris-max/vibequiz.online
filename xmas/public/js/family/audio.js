// audio.js: Family Express sound, ported from the demo: Web Audio synth (chimes, bells, steps, creak, chug, whistle,
// fire and wind ambience, public-domain carols as a music box) + the site's 4 CC0 effects (audio/sfx/, see
// xmas/ASSETS-LICENSES.md) where they fit. Every file effect falls back to its synth sound. Starts on the first tap.
let ac = null, master = null, chug = null, amb = null, songGen = 0;
const SFX = new URL('../../audio/sfx/', import.meta.url).href, buf = {};

// ?test=noaudio (local test pages only): no AudioContext at all, so a headless browser whose audio service hangs can still
// measure everything else. Never on the live site: the flag is ignored outside localhost.
const NOAUDIO = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]test=noaudio(&|$)/.test(location.search);
export const audioStats = { ms: 0, at: 0 };   // how long the AudioContext took to start (tests report it on its own)
let muted = false;
/** Start the sound: call inside the Board tap (iOS needs the AudioContext made and a first sound played in the gesture,
 *  as in the Express). */
export function audio() {
  if (ac || NOAUDIO) return;
  try {
    audioStats.at = performance.now();
    ac = new (window.AudioContext || window.webkitAudioContext)();
    audioStats.ms = performance.now() - audioStats.at;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ac.destination);
    if (ac.state !== 'running') ac.resume();
    const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0);   // unlocks old iOS
    document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
    for (const n of ['seal-crack', 'paper', 'whoosh', 'bells']) fetch(SFX + n + '.mp3').then(r => r.arrayBuffer()).then(a => ac.decodeAudioData(a)).then(b => { buf[n] = b; }).catch(() => {});
  } catch (e) { ac = null; }
}
/** The HUD's sound button: on / off (the ride itself carries on either way). → true if now muted */
export function toggleSound() {
  muted = !muted;
  if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.6, ac.currentTime, 0.05);
  return muted;
}
/** A CC0 file effect; false (→ the caller's synth) if it isn't loaded. */
function sfx(name, v = 0.6, rate = 1) {
  if (!ac || !buf[name]) return false;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(master); s.start(); return true;
}
export const N = n => 440 * Math.pow(2, (n - 69) / 12);
export const now = () => (ac ? ac.currentTime : 0);
export function tone(f, t, d, type = 'sine', v = 0.15) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05);
}
let nb = null;
/** one 2 s white-noise buffer, made once and shared by every noise sound (a new one per footstep made garbage) */
const noiseBuf = () => { if (!nb) { nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } return nb; };
export function noise(d, f0, f1, v = 0.3, type = 'bandpass') {
  if (!ac) return; const t = ac.currentTime;
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf(); s.loop = true; fl.type = type;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.05);
}
export const chime = () => { const t = now(); [84, 88, 91, 96].forEach((n, i) => tone(N(n), t + i * 0.07, 1.4, 'sine', 0.08)); };
export const bell = t => { if (t <= now() + 0.05 && sfx('bells', 0.5)) return; [1, 2.4, 3, 4.2].forEach((m, i) => tone(196 * m, t, 2.6 - i * 0.4, 'sine', 0.09 / (i + 1))); };
export const tick = () => tone(3200, now(), 0.05, 'square', 0.02);
export const engrave = () => noise(0.06, 4000, 2500, 0.05);
export const scratch = () => noise(0.05, 3000, 2200, 0.025, 'highpass');
export const click = () => { if (sfx('seal-crack', 0.35, 1.6)) return; tone(1800, now(), 0.04, 'square', 0.03); noise(0.08, 2500, 900, 0.08); };
export const creak = () => {
  sfx('whoosh', 0.25, 0.8);
  if (!ac) return; const t = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(140, t + 0.9);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.025, t + 0.1); g.gain.linearRampToValueAtTime(0, t + 1); o.connect(g).connect(master); o.start(t); o.stop(t + 1.1);
};
export const paper = () => { if (!sfx('paper', 0.5)) noise(0.4, 1800, 600, 0.05); };
export const step = () => noise(0.12, 260, 90, 0.09, 'lowpass');
export const screech = () => { noise(1.6, 2800, 1500, 0.06, 'bandpass'); setTimeout(() => noise(1.2, 700, 200, 0.18, 'lowpass'), 300); };
export const sizzle = () => noise(0.4, 6000, 9000, 0.04, 'highpass');
export function whistle() {
  if (!ac) return; const t = ac.currentTime;
  [740, 880, 1110].forEach(f => {
    const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; l.frequency.value = 6; lg.gain.value = 8; l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.15); g.gain.setValueAtTime(0.05, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 1.6); o.connect(g).connect(master); o.start(t); l.start(t); o.stop(t + 1.7); l.stop(t + 1.7);
  });
  noise(1.8, 1200, 500, 0.1);
}
export function startChug() { if (!ac || chug) return; let i = 0; chug = setInterval(() => { noise(0.18, i % 2 ? 500 : 900, 200, i % 4 === 0 ? 0.07 : 0.035, 'lowpass'); i++; }, 250); }
export function stopChug() { clearInterval(chug); chug = null; }
export function ambient(kind) {
  clearInterval(amb); amb = null; if (!ac) return;
  if (kind === 'fire') amb = setInterval(() => { if (Math.random() < 0.6) noise(0.03 + Math.random() * 0.05, 2000 + Math.random() * 3000, 800, 0.05 + Math.random() * 0.05); }, 140);
  if (kind === 'wind') amb = setInterval(() => noise(2.2, 500, 300, 0.035, 'lowpass'), 2000);
}
/* Jingle Bells (1857) and Silent Night (1818): public-domain melodies on a synth music box */
const MEL = [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2]];
const SIL = [[67,1.5],[69,.5],[67,1],[64,3],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[71,3],[72,2],[72,1],[67,3],[69,2],[69,1],[72,1.5],[71,.5],[69,1],[67,1.5],[69,.5],[67,1],[64,3],[74,2],[74,1],[77,1.5],[74,.5],[71,1],[72,3],[76,3],[72,1.5],[67,.5],[64,1],[67,1.5],[65,.5],[62,1],[60,6]];
export function music(which) {
  if (!ac) return; const gen = ++songGen; if (!which) return;
  const mel = which === 'sil' ? SIL : MEL, b = which === 'sil' ? 0.4 : 0.3; let t = ac.currentTime + 0.4;
  const loop = () => { if (gen !== songGen) return; let tt = Math.max(t, ac.currentTime + 0.05); for (const [n, d] of mel) { tone(N(n + 12), tt, d * b * 2, 'sine', 0.035); tone(N(n + 24), tt, d * b, 'triangle', 0.007); tt += d * b; } const len = tt - t; t = tt + b * 2; setTimeout(loop, (len + b * 2 - 1) * 1000); };
  loop();
}
