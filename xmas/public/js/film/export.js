// export.js (film): the 30-second film as an MP4 file, made on the phone (no server).
//   exportFilm({ state, song, voice, tier: 'free' | 'hd' | 'fhd', onProgress(p, label, secondsLeft), signal, lite,
//                audio = true (false: video track only), overlay(ctx, w, h) drawn on every frame (e.g. a Sample label) })
//     → { file, seconds, hasAudio, method, fps, w, h, lite }
// 1. WebCodecs: frame(tr) is stepped at a fixed rate (30 fps, 24 in low-memory mode), each frame becomes a VideoFrame
//    that is closed as soon as it is handed to the encoder (at most 5 waiting), H.264 + AAC (Opus as fallback), muxed
//    with vendor/mp4-muxer.mjs. The soundtrack is rendered offline (OfflineAudioContext, the same schedule as the live
//    film) on the audio thread while the video encodes. A voice message that runs past 30 s holds the keepsake frame.
// 2. No WebCodecs audio (some Safari): MediaRecorder in real time (the canvas stream + the live soundtrack).
// 3. Neither: NoVideoSupport ("Use Chrome to make the video").
// Low-memory devices (navigator.deviceMemory ≤ 4): 24 fps and 40 % fewer particles. A lost WebGL context (the GPU ran
// out of memory) stops the export with ContextLost. The film used for the export is destroyed afterwards (GPU memory freed).

import { Muxer, ArrayBufferTarget } from '../../vendor/mp4-muxer.mjs';
import { createFilm } from './engine.js';
import { schedule, soundLength } from './sound.js';
import { DUR } from './timeline.js';
import { UI } from './fonts.js';

export const TIERS = {
  free: { w: 480, h: 854, bitrate: 1_600_000, wm: true, photos: 3, label: '480p' },
  hd: { w: 720, h: 1280, bitrate: 4_000_000, wm: false, photos: 6, label: 'HD 720p' },     // ~15 MB for 30 s: fits WhatsApp's 16 MB
  fhd: { w: 1080, h: 1920, bitrate: 8_000_000, wm: false, photos: 6, label: 'Full HD 1080p' },
};
/** The film being exported right now (tests: simulate a lost WebGL context). */
export let current = null;
export const lowMemory = () => typeof navigator !== 'undefined' && (navigator.deviceMemory || 8) <= 4;
export class NoVideoSupport extends Error { constructor() { super('Use Chrome to make the video'); this.name = 'NoVideoSupport'; } }
export class ContextLost extends Error { constructor() { super('The phone ran out of graphics memory'); this.name = 'ContextLost'; } }

/** merry-christmas-<to>.mp4 (Latin letters/digits only; other scripts → "card"). */
export function fileName(to, ext = 'mp4') {
  const slug = String(to || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
  return `merry-christmas-${slug}.${ext}`;
}

async function videoConfig(w, h, bitrate, fps) {
  if (!('VideoEncoder' in window)) return null;
  const level = w * h > 921600 ? '28' : '1F';   // 1080p needs level 4.0, 720p fits 3.1
  for (const codec of [`avc1.4D40${level}`, `avc1.6400${level}`, `avc1.42E0${level}`]) {
    const k = { codec, width: w, height: h, bitrate, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(k)).supported) return k; } catch (e) { /* next */ }
  }
  return null;
}
async function audioConfig() {
  if (!('AudioEncoder' in window)) return null;
  for (const [codec, mux, rate] of [['mp4a.40.2', 'aac', 44100], ['opus', 'opus', 48000]]) {
    const k = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: 128000 };
    try { if ((await AudioEncoder.isConfigSupported(k)).supported) return { k, mux, rate }; } catch (e) { /* next */ }
  }
  return null;
}
const aborted = signal => { if (signal && signal.aborted) throw new DOMException('Stopped', 'AbortError'); };
const pause = ms => new Promise(r => setTimeout(r, ms));
function watermark(ctx, w, h) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const fs = Math.round(h * .018);
  ctx.font = `700 ${fs}px ${UI}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillText('vibequiz.online/xmas', w - fs * .8 + 1, h - fs * .9 + 1);
  ctx.fillStyle = 'rgba(255,240,210,.8)'; ctx.fillText('vibequiz.online/xmas', w - fs * .8, h - fs * .9); ctx.restore();
}

/** The film's options for a tier: the output size, and the "Make yours free" pill only on the Free video. */
export function filmOptions(tier, canvas, state, lite = false) {
  const cfg = TIERS[tier] || TIERS.hd;
  return { canvas, state, scale: { x: cfg.w / 720, y: cfg.h / 1280 }, lite, promo: true };   // the "Make one for someone" end card on every video, all tiers (our CTA)
}

export async function exportFilm({ state, song = null, voice = null, tier = 'hd', onProgress = () => {}, signal, lite = lowMemory(), audio = true, overlay = null }) {
  const cfg = TIERS[tier] || TIERS.hd, fps = lite ? 24 : 30, t0 = performance.now();
  const st = { ...state, photos: (state.photos || []).slice(0, cfg.photos), captions: (state.captions || []).slice(0, cfg.photos) };
  const [vcfg, acfg] = await Promise.all([videoConfig(cfg.w, cfg.h, cfg.bitrate, fps), audio ? audioConfig() : null]);
  if (!vcfg && !canRecord()) throw new NoVideoSupport();
  onProgress(0, 'Getting the film ready…', null);
  const cv = document.createElement('canvas');
  const film = current = await createFilm(filmOptions(tier, cv, st, lite));
  try {
    aborted(signal);
    const out = vcfg && (acfg || !audio) ? await viaWebCodecs(film, cv, cfg, vcfg, acfg, fps, song, voice, onProgress, signal, overlay)
      : canRecord() ? await viaRecorder(film, cv, cfg, fps, song, voice, onProgress, signal)
        : await viaWebCodecs(film, cv, cfg, vcfg, null, fps, song, voice, onProgress, signal);   // last resort: no sound
    out.file = new File([out.blob], fileName(state.to, out.ext), { type: out.type });
    delete out.blob;
    return { ...out, seconds: (performance.now() - t0) / 1000, fps, w: cfg.w, h: cfg.h, lite };
  } finally { film.destroy(); current = null; }
}

async function viaWebCodecs(film, cv, cfg, vcfg, acfg, fps, song, voice, onProgress, signal, overlay = null) {
  const ctx = cv.getContext('2d'), len = soundLength(voice), N = Math.ceil(len * fps);
  const muxer = new Muxer({
    target: new ArrayBufferTarget(), video: { codec: 'avc', width: cfg.w, height: cfg.h, frameRate: fps },
    ...(acfg ? { audio: { codec: acfg.mux, numberOfChannels: 2, sampleRate: acfg.rate } } : {}), fastStart: 'in-memory', firstTimestampBehavior: 'offset',
  });
  /* the soundtrack renders on the audio thread while the video encodes */
  let audioP = null;
  if (acfg) {
    const oac = new OfflineAudioContext(2, Math.ceil(len * acfg.rate), acfg.rate);
    schedule(film.F, oac, 0, { song, voice }); audioP = oac.startRendering();
  }
  let err = null;
  const ve = new VideoEncoder({ output: (ch, m) => muxer.addVideoChunk(ch, m), error: e => { err = e; } });
  ve.configure(vcfg);
  const tStart = performance.now(), frameUs = 1e6 / fps;
  for (let i = 0; i < N; i++) {
    if (err) throw err; aborted(signal); if (film.F.lost) throw new ContextLost();
    film.frame(Math.min(i / fps, DUR)); if (cfg.wm) watermark(ctx, cfg.w, cfg.h); if (overlay) overlay(ctx, cfg.w, cfg.h);
    const fr = new VideoFrame(cv, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
    ve.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close();   // closed at once: GPU / RAM stay flat
    while (ve.encodeQueueSize > 5) { await pause(2); aborted(signal); }
    if (i % 10 === 0) {
      const el = (performance.now() - tStart) / 1000, left = i > 15 ? (N - i) * el / i + 2 : null;
      onProgress(.95 * i / N, 'Making your video…', left); await pause(0);   // lets the page paint the progress
    }
  }
  await ve.flush(); ve.close(); if (err) throw err;
  if (acfg) {
    onProgress(.96, 'Adding the music…', 2);
    const buf = await audioP; aborted(signal);
    const ae = new AudioEncoder({ output: (ch, m) => muxer.addAudioChunk(ch, m), error: e => { err = e; } }); ae.configure(acfg.k);
    const L = buf.getChannelData(0), R = buf.getChannelData(1), step = 4096;
    for (let i = 0; i < buf.length; i += step) {
      const n = Math.min(step, buf.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: acfg.rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / acfg.rate * 1e6), data: d });
      ae.encode(ad); ad.close();
    }
    await ae.flush(); ae.close(); if (err) throw err;
  }
  muxer.finalize(); onProgress(1, 'Done', 0);
  return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4', type: 'video/mp4', hasAudio: !!acfg, method: 'webcodecs' };
}

/* ---------- fallback: real-time recording (no WebCodecs audio) ---------- */
function recType() {
  for (const t of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) { /* next */ } }
  return null;
}
function canRecord() { return typeof MediaRecorder !== 'undefined' && !!recType() && !!HTMLCanvasElement.prototype.captureStream; }
async function viaRecorder(film, cv, cfg, fps, song, voice, onProgress, signal) {
  const type = recType(), ext = type.startsWith('video/mp4') ? 'mp4' : 'webm', len = soundLength(voice), ctx = cv.getContext('2d');
  const ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination();
  film.frame(0);
  const stream = new MediaStream([...cv.captureStream(fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: cfg.bitrate, audioBitsPerSecond: 128000 }), parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });
  if (ac.state === 'suspended') await ac.resume();
  rec.start(1000); const start = ac.currentTime + .05; schedule(film.F, ac, start, { song, voice, dest });
  await new Promise((resolve, reject) => {
    const step = () => {
      if (signal && signal.aborted) { reject(new DOMException('Stopped', 'AbortError')); return; }
      if (film.F.lost) { reject(new ContextLost()); return; }
      const t = Math.max(0, ac.currentTime - start); film.frame(Math.min(t, DUR)); if (cfg.wm) watermark(ctx, cfg.w, cfg.h);
      onProgress(Math.min(1, t / len), 'Recording your video… (real time)', Math.max(0, len - t));
      if (t >= len + .2) resolve(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => { if (rec.state !== 'inactive') rec.stop(); });
  await done; ac.close().catch(() => {});
  return { blob: new Blob(parts, { type: type.split(';')[0] }), ext, type: type.split(';')[0], hasAudio: true, method: 'mediarecorder' };
}
