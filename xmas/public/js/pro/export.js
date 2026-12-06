// export.js: the Pro card as an MP4 file, made on the phone (no server).
// Same draw() + renderSoundtrack() as the live card; the video always uses the AUTO reveal
// (no twist wait): envelope → card → finale.
//
//   exportVideo(T, { tier: 'free' | 'pro', music, onProgress(p, label), signal }) → { file, hasAudio, seconds, method }
//
// 1. WebCodecs (frame by frame, faster than real time): H.264 video + AAC audio (Opus as fallback),
//    muxed with vendor/mp4-muxer.mjs.
// 2. Fallback: MediaRecorder in real time (canvas stream + the soundtrack), when WebCodecs can't
//    encode audio here (some Safari versions).
// 3. Neither: throws NoVideoSupport → the page says "Use Chrome to make the video".

import { Muxer, ArrayBufferTarget } from '../../vendor/mp4-muxer.mjs';
import { draw } from './render.js';
import { renderSoundtrack } from './audio.js';

export const TIERS = {
  free: { W: 480, H: 854, bitrate: 1_600_000, wm: true, photos: 3 },
  pro: { W: 720, H: 1280, bitrate: 3_000_000, wm: false, photos: 6 },
};
const FPS = 30;

export class NoVideoSupport extends Error {
  constructor() { super('Use Chrome to make the video'); this.name = 'NoVideoSupport'; }
}

/** merry-christmas-<to>.mp4 (Latin letters/digits only; other scripts → "card"). */
export function fileName(to, ext = 'mp4') {
  const slug = String(to || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
  return `merry-christmas-${slug}.${ext}`;
}

async function videoConfig(W, H, bitrate) {
  if (!('VideoEncoder' in window)) return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f']) {
    const k = { codec, width: W, height: H, bitrate, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(k)).supported) return k; } catch (e) {}
  }
  return null;
}

async function audioConfig() {
  if (!('AudioEncoder' in window)) return null;
  for (const [codec, mux, rate] of [['mp4a.40.2', 'aac', 44100], ['opus', 'opus', 48000]]) {
    const k = { codec, sampleRate: rate, numberOfChannels: 2, bitrate: 128000 };
    try { if ((await AudioEncoder.isConfigSupported(k)).supported) return { k, mux, rate }; } catch (e) {}
  }
  return null;
}

const tick = () => new Promise(r => setTimeout(r, 0));
const aborted = signal => { if (signal && signal.aborted) throw new DOMException('Stopped', 'AbortError'); };

export async function exportVideo(T, { tier = 'free', music, onProgress = () => {}, signal } = {}) {
  const cfg = TIERS[tier] || TIERS.free, t0 = performance.now();
  const vcfg = await videoConfig(cfg.W, cfg.H, cfg.bitrate);
  const acfg = vcfg ? await audioConfig() : null;
  let out;
  if (vcfg && acfg) out = await viaWebCodecs(T, cfg, vcfg, acfg, music, onProgress, signal);
  else if (canRecord()) out = await viaRecorder(T, cfg, music, onProgress, signal);
  else if (vcfg) out = await viaWebCodecs(T, cfg, vcfg, null, music, onProgress, signal);   // last resort: no sound
  else throw new NoVideoSupport();
  return { ...out, seconds: (performance.now() - t0) / 1000 };
}

async function viaWebCodecs(T, cfg, vcfg, acfg, music, onProgress, signal) {
  const { W, H } = cfg, N = Math.ceil(T.dur / 1000 * FPS);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: W, height: H, frameRate: FPS },
    ...(acfg ? { audio: { codec: acfg.mux, numberOfChannels: 2, sampleRate: acfg.rate } } : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let err = null;
  if (acfg) {
    onProgress(0, 'Mixing the music…');
    const buf = await renderSoundtrack(T, acfg.rate, { music });
    aborted(signal);
    const ae = new AudioEncoder({ output: (ch, m) => muxer.addAudioChunk(ch, m), error: e => { err = e; } });
    ae.configure(acfg.k);
    const L = buf.getChannelData(0), R = buf.getChannelData(1), step = 4096;
    for (let i = 0; i < buf.length; i += step) {
      const n = Math.min(step, buf.length - i), d = new Float32Array(n * 2);
      d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: acfg.rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / acfg.rate * 1e6), data: d });
      ae.encode(ad); ad.close();
    }
    await ae.flush(); ae.close();
  }
  const ve = new VideoEncoder({ output: (ch, m) => muxer.addVideoChunk(ch, m), error: e => { err = e; } });
  ve.configure(vcfg);
  for (let i = 0; i < N; i++) {
    if (err) throw err;
    aborted(signal);
    draw(c, W, H, T, i * 1000 / FPS, { wm: cfg.wm });
    const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    ve.encode(fr, { keyFrame: i % 60 === 0 });
    fr.close();
    if (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 6));
    if (i % 6 === 0) { onProgress(i / N, 'Making your video…'); await tick(); }
  }
  await ve.flush(); ve.close();
  if (err) throw err;
  muxer.finalize();
  onProgress(1, 'Done');
  return { file: new File([muxer.target.buffer], fileName(T.to), { type: 'video/mp4' }), hasAudio: !!acfg, method: 'webcodecs' };
}

// ---------- fallback: real-time recording ----------
function recType() {
  for (const t of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) {
    try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) {}
  }
  return null;
}
function canRecord() {
  return typeof MediaRecorder !== 'undefined' && !!recType() && !!HTMLCanvasElement.prototype.captureStream;
}

async function viaRecorder(T, cfg, music, onProgress, signal) {
  const { W, H } = cfg, type = recType(), ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  onProgress(0, 'Mixing the music…');
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await renderSoundtrack(T, ac.sampleRate, { music });
  aborted(signal);
  const dest = ac.createMediaStreamDestination(), src = ac.createBufferSource();
  src.buffer = buf; src.connect(dest);
  draw(c, W, H, T, 0, { wm: cfg.wm });
  const stream = new MediaStream([...cv.captureStream(FPS).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: cfg.bitrate, audioBitsPerSecond: 128000 });
  const parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });
  if (ac.state === 'suspended') await ac.resume();
  rec.start(1000);
  const start = ac.currentTime + 0.05;
  src.start(start);
  await new Promise((resolve, reject) => {
    const step = () => {
      if (signal && signal.aborted) { reject(new DOMException('Stopped', 'AbortError')); return; }
      const t = Math.max(0, (ac.currentTime - start) * 1000);
      draw(c, W, H, T, Math.min(t, T.dur), { wm: cfg.wm });
      onProgress(Math.min(1, t / T.dur), 'Recording your video… (real time)');
      if (t >= T.dur + 200) resolve(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => { try { src.stop(); } catch (e) {} if (rec.state !== 'inactive') rec.stop(); });
  await done;
  ac.close().catch(() => {});
  const blob = new Blob(parts, { type: type.split(';')[0] });
  return { file: new File([blob], fileName(T.to, ext), { type: blob.type }), hasAudio: true, method: 'mediarecorder' };
}
