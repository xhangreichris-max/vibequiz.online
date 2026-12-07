// player.js: live playback of a Pro card on a <canvas>.
// rAF loop, DPR capped at 2, pauses with the tab, tilt parallax, audio starts on the first tap,
// mute (shared "wc-muted" setting), prefers-reduced-motion → final frame, no particles.
//
// Interactive reveal (receiver links): the envelope arrives, then waits on "👆 Twist the seal".
// Drag around the seal (cracks after ~200° of turning) or tap it 3 times (or Enter) → the card plays.

import { draw, sealGeometry } from './render.js';
import { liveTick } from './audio.js';

const HOLD = 650;          // ms: where the intro waits for the twist (caption "Twist the seal to open")
const CRACK = 1500;        // ms: the crack in the auto timeline
const TWIST = 200 * Math.PI / 180;

const REDUCED = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function readMuted() { try { return localStorage.getItem('wc-muted') === '1'; } catch (e) { return false; } }
function saveMuted(m) { try { localStorage.setItem('wc-muted', m ? '1' : '0'); } catch (e) {} }

/**
 * createPlayer(canvas, T, opts)
 * opts: soundtrack: () => Promise<AudioBuffer> (rendered lazily, once), interactive (bool),
 *       reduced (default: the media query), onEnd(), onCrack(), sealButton (an element to place over the seal),
 *       audioContext (optional, already unlocked inside a tap; not closed on destroy),
 *       onFrame(t, mode) (every drawn frame: card time in ms)
 * → { start(), replay(), crack(), setMuted(m), muted, playClip(buffer) → Promise, swapSoundtrack(p), resetSoundtrack(), time, destroy() }
 */
export function createPlayer(canvas, T, opts = {}) {
  const ctx = canvas.getContext('2d');
  const reduced = opts.reduced ?? REDUCED();
  let W = 0, H = 0, raf = 0, destroyed = false;
  let mode = 'idle';                                 // idle | hold | run | done
  let base = 0, at = 0, running = false;           // wall clock (used when there is no audio)
  let ac = null, out = null, src = null, acT0 = 0, acOff = 0, buf = null, bufP = null;
  let muted = readMuted(), clip = null, clipGain = 1;
  const tilt = { x: 0, y: 0 }, tiltTo = { x: 0, y: 0 };
  const seal = { angle: 0, acc: 0, hint: false, taps: 0, drag: null, lastTick: 0 };

  function fit() {
    const r = canvas.getBoundingClientRect(), p = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width * p)); H = Math.max(1, Math.round(r.height * p));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    if (mode === 'done' || reduced) frame();
  }

  // ---------- clock ----------
  const audioClock = () => src && ac && ac.state === 'running';
  function now() {
    if (audioClock()) return acOff + (ac.currentTime - acT0) * 1000;
    return running ? base + (performance.now() - at) : base;
  }
  function setClock(t) { base = t; at = performance.now(); running = true; }

  // ---------- audio ----------
  function ensureAudio() {   // call inside a user gesture
    if (!opts.soundtrack) return null;   // silent preview: no audio at all
    if (!ac) {
      try {
        ac = opts.audioContext || new (window.AudioContext || window.webkitAudioContext)();
        out = ac.createGain(); out.gain.value = muted ? 0 : 1; out.connect(ac.destination);
      } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    if (!bufP && opts.soundtrack) bufP = opts.soundtrack().then(b => (buf = b)).catch(() => null);
    return ac;
  }
  function startAudio(tMs) {
    if (!ac || !bufP) return;
    bufP.then(() => {
      if (!buf || destroyed || mode !== 'run') return;
      const t = Math.max(0, now());                    // the clock may have moved on while it rendered
      stopAudio();
      src = ac.createBufferSource(); src.buffer = buf; src.connect(out);
      src.start(0, Math.min(buf.duration - 0.01, t / 1000));
      acT0 = ac.currentTime; acOff = t;
    });
  }
  function stopAudio() { if (src) { try { src.stop(); } catch (e) {} src.disconnect(); src = null; } }

  // ---------- loop ----------
  function frame() {
    if (destroyed) return;
    let t = reduced ? T.dur - 50 : now();
    if (mode === 'hold') t = Math.min(t, HOLD);
    if (mode === 'run' && t >= T.dur) { t = T.dur; end(); }
    tilt.x += (tiltTo.x - tilt.x) * 0.12; tilt.y += (tiltTo.y - tilt.y) * 0.12;
    const o = { tilt, noParticles: reduced };
    if (opts.interactive && t < 2100) o.seal = { angle: seal.angle, hint: seal.hint };
    draw(ctx, W, H, T, t, o);
    placeSealButton(t);
    if (opts.onFrame) opts.onFrame(t, mode);
  }
  function loop() {
    raf = 0;
    if (destroyed || mode === 'done' || mode === 'idle') return;
    frame();
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && !destroyed) raf = requestAnimationFrame(loop); };

  function end() {
    if (mode === 'done') return;
    mode = 'done';
    base = T.dur; running = false;
    opts.onEnd && opts.onEnd();
  }

  // ---------- reveal gesture ----------
  const toCanvas = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height, k: W / r.width }; };
  function onSeal(p) {
    const g = sealGeometry(T, W, H, Math.min(now(), HOLD));
    const reach = Math.max(g.size * 0.75, 44 * p.k);     // never smaller than a 44 px touch target
    return Math.hypot(p.x - g.x, p.y - g.y) <= reach ? g : null;
  }
  function crack() {
    if (mode !== 'hold') return;
    seal.hint = false;
    mode = 'run';
    setClock(CRACK);
    startAudio();
    opts.onCrack && opts.onCrack();
    if (opts.sealButton) opts.sealButton.hidden = true;
  }
  function tick(strength) {
    const n = performance.now();
    if (n - seal.lastTick > 45) { seal.lastTick = n; liveTick(ac, out, strength); }
  }
  function pointerdown(e) {
    if (mode !== 'hold') return;
    const p = toCanvas(e), g = onSeal(p);
    ensureAudio();
    if (!g) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    seal.drag = { id: e.pointerId, a: Math.atan2(p.y - g.y, p.x - g.x), x: p.x, y: p.y, t: performance.now(), moved: 0, g };
  }
  function pointermove(e) {
    if (mode !== 'hold' || !seal.drag || e.pointerId !== seal.drag.id) {
      if (!seal.drag) { tiltTo.x = (e.clientX / innerWidth - 0.5) * 2; tiltTo.y = (e.clientY / innerHeight - 0.5) * 2; }
      return;
    }
    const p = toCanvas(e), d = seal.drag, a = Math.atan2(p.y - d.g.y, p.x - d.g.x);
    let da = a - d.a; da = Math.atan2(Math.sin(da), Math.cos(da));   // wrap to (-π, π]
    d.a = a; d.moved += Math.hypot(p.x - d.x, p.y - d.y); d.x = p.x; d.y = p.y;
    if (Math.abs(da) > 1.0 || Math.hypot(p.x - d.g.x, p.y - d.g.y) < d.g.size * 0.08) return;   // a jump or right on the centre: ignore
    seal.angle += da; seal.acc += Math.abs(da);
    seal.hint = seal.acc > TWIST * 0.6;
    tick(0.6 + seal.acc / TWIST);
    if (seal.acc >= TWIST) crack();
  }
  function pointerup(e) {
    const d = seal.drag;
    seal.drag = null;
    if (mode !== 'hold' || !d || e.pointerId !== d.id) return;
    if (d.moved < 10 * (W / canvas.getBoundingClientRect().width) && performance.now() - d.t < 400) tapSeal();
  }
  function tapSeal() {   // fallback: 3 taps open it
    if (mode !== 'hold') return;
    ensureAudio();
    seal.taps++; seal.angle += 0.5; seal.acc += 0.5; seal.hint = seal.taps >= 2;
    tick(1.2);
    if (seal.taps >= 3) crack();
  }
  function placeSealButton(t) {   // keyboard / screen-reader access to the seal
    const b = opts.sealButton;
    if (!b || mode !== 'hold') return;
    const r = canvas.getBoundingClientRect(), g = sealGeometry(T, W, H, Math.min(t, HOLD)), s = r.width / W, d = Math.max(g.size * s, 48);
    b.style.left = (g.x * s - d / 2) + 'px'; b.style.top = (g.y * s - d / 2) + 'px'; b.style.width = b.style.height = d + 'px';
  }
  if (opts.sealButton) {
    opts.sealButton.addEventListener('click', e => { if (e.detail === 0) { ensureAudio(); seal.taps = 2; tapSeal(); } });   // keyboard Enter/Space only
  }

  // ---------- tilt (phones without a permission prompt; iOS needs one, so it stays pointer-only there) ----------
  function orient(e) {
    if (e.gamma == null || seal.drag) return;
    tiltTo.x = Math.max(-1, Math.min(1, e.gamma / 25)); tiltTo.y = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
  }
  const iosPerm = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

  // ---------- visibility ----------
  function vis() {
    if (document.hidden) {
      base = now(); running = false;
      if (ac && ac.state === 'running') ac.suspend().catch(() => {});
      cancelAnimationFrame(raf); raf = 0;
    } else {
      at = performance.now(); running = mode === 'run' || mode === 'hold';
      if (ac && ac.state === 'suspended' && src) ac.resume().catch(() => {});
      kick();
    }
  }

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', pointerdown);
  canvas.addEventListener('pointerup', pointerup);
  canvas.addEventListener('pointercancel', () => { seal.drag = null; });
  addEventListener('pointermove', pointermove, { passive: true });
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', vis);
  if (!iosPerm && !reduced) addEventListener('deviceorientation', orient);
  fit();

  const api = {
    /** Interactive: show the envelope and wait for the twist. Otherwise: play from the start (call inside a tap for sound). */
    start() {
      if (reduced) { mode = 'done'; frame(); opts.onEnd && opts.onEnd(); return; }
      Object.assign(seal, { angle: 0, acc: 0, hint: false, taps: 0, drag: null });
      stopAudio();
      if (opts.interactive) { mode = 'hold'; setClock(0); if (opts.sealButton) opts.sealButton.hidden = false; }
      else { ensureAudio(); mode = 'run'; setClock(0); startAudio(); }
      kick();
    },
    /** Replay the card (skips the twist: the card plays from the start, with sound). */
    replay() {
      if (reduced) { frame(); return; }
      ensureAudio(); stopAudio();
      mode = 'run'; setClock(0); startAudio(); kick();
    },
    crack,
    /** Draw again now (e.g. a photo arrived while the card is paused on its final frame). */
    redraw() { if (!destroyed && (mode === 'done' || mode === 'idle' || reduced)) frame(); },
    /** Play a clip on its own (the voice message's "Play again"; call inside a tap). Unmutes. Resolves when it ends. */
    playClip(buffer) {
      if (!buffer) return Promise.resolve();
      if (!opts.soundtrack && !ac) { try { ac = opts.audioContext || new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination); } catch (e) { return Promise.resolve(); } }
      ensureAudio();
      if (!ac) return Promise.resolve();
      if (muted) api.setMuted(false);
      if (clip) { try { clip.stop(); } catch (e) {} }
      clip = ac.createBufferSource(); clip.buffer = buffer;
      const g = ac.createGain(); g.gain.value = clipGain; clip.connect(g).connect(out);
      const me = clip;
      return new Promise(r => { me.onended = () => { if (clip === me) clip = null; r(); }; me.start(); });
    },
    /** Replace the soundtrack while playing (same timeline, e.g. a voice message arrived late): continues at the current moment. */
    swapSoundtrack(p) {
      bufP = Promise.resolve(p).then(b => (b ? (buf = b) : buf)).catch(() => buf);
      if (ac && mode === 'run') startAudio();
    },
    /** Forget the soundtrack: the next start / replay asks opts.soundtrack() again. */
    resetSoundtrack() { bufP = null; buf = null; },
    /** Card time now (ms). */
    get time() { return now(); },
    /** Level for playClip (the same as in the mix). */
    set clipLevel(v) { clipGain = v; },
    setMuted(m) { muted = !!m; saveMuted(muted); if (out) out.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.03); },
    get muted() { return muted; },
    get mode() { return mode; },
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); stopAudio();
      canvas.removeEventListener('pointerdown', pointerdown); canvas.removeEventListener('pointerup', pointerup);
      removeEventListener('pointermove', pointermove); removeEventListener('resize', fit); removeEventListener('deviceorientation', orient);
      document.removeEventListener('visibilitychange', vis);
      if (out) out.disconnect();
      if (ac && !opts.audioContext) ac.close().catch(() => {});
    },
  };
  return api;
}
