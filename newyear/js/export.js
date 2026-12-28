// export.js: the real files, made on the phone (nothing uploaded):
//   makeVideo(R, { teaser, onProgress, signal }) → File  Status video MP4 9:16 (~10 s full reveal + music + end frame;
//                                                        teaser: ~6 s wrapped gift). Same pipeline as the Pro
//                                                        "Make video" (xmas/js/pro/export.js): WebCodecs H.264 + AAC
//                                                        muxed with /xmas/vendor/mp4-muxer.mjs, real-time
//                                                        MediaRecorder fallback, else NoVideoSupport ("Use Chrome").
//   makePNG(R, '9x16' | '4x5') → File                   JPG q92 (≤ 800 KB), 1080×1920 or 1080×1350
//   makeGIF(R, { onProgress }) → File                    480 px wide, 3.5 s loop of the open card (every wrapping),
//                                                        encoded in a Worker (gifenc)
// Every file carries the small gold vibequiz.online/newyear watermark; never an ad.
import { Muxer, ArrayBufferTarget } from '/xmas/vendor/mp4-muxer.mjs';
import { drawCard, drawTeaser, drawOpen, VIDEO_SECONDS, REVEAL, boomTimes, rustleCues, TEASER_UNFOLD } from './render.js';
import { renderSoundtrack } from './audio.js';

const FPS = 30, V = { W: 720, H: 1280, bitrate: 3_000_000 };
export class NoVideoSupport extends Error { constructor() { super('Use Chrome to make the video'); this.name = 'NoVideoSupport'; } }
const slug = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
export const fileName = (R, kind, ext) => `happy-new-year-${slug(R.cfg.who === 'all' ? 'everyone' : R.cfg.to)}${kind ? '-' + kind : ''}.${ext}`;
const tick = () => new Promise(r => setTimeout(r, 0));
const aborted = s => { if (s && s.aborted) throw new DOMException('Stopped', 'AbortError'); };

async function videoConfig() {
  if (!('VideoEncoder' in window)) return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f']) {
    const k = { codec, width: V.W, height: V.H, bitrate: V.bitrate, framerate: FPS, avc: { format: 'avc' } };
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
function recType() {
  for (const t of ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) { try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (e) {} }
  return null;
}
const canRecord = () => typeof MediaRecorder !== 'undefined' && !!recType() && !!HTMLCanvasElement.prototype.captureStream;

export async function makeVideo(R, { teaser = false, onProgress = () => {}, signal } = {}) {
  const dur = teaser ? 6 : VIDEO_SECONDS;
  const draw = teaser ? (c, t) => drawTeaser(c, V.W, V.H, R, t) : (c, t) => drawCard(c, V.W, V.H, R, t, { video: true });
  const music = teaser ? 'none' : R.cfg.music;
  const x = R.extra || 0;                                       // the card opens later behind a cloth bundle / curtain
  // the cloth rustles of the unfold land on the same frames as the drawn flaps (unfold.js, also the live card's sound)
  const rustles = R.wrap !== 'bundle' ? [] : rustleCues(teaser ? TEASER_UNFOLD : REVEAL);
  const sound = rate => renderSoundtrack(music, dur, rate, teaser ? { reveal: 99, rustles } : { reveal: REVEAL + x, booms: boomTimes.map(b => b + x), rustles });
  const vcfg = await videoConfig(), acfg = vcfg ? await audioConfig() : null;
  const name = fileName(R, teaser ? 'teaser' : '', 'mp4');
  if (vcfg && acfg) return viaWebCodecs(draw, dur, vcfg, acfg, sound, name, onProgress, signal);
  if (canRecord()) return viaRecorder(draw, dur, sound, name, onProgress, signal);
  if (vcfg) return viaWebCodecs(draw, dur, vcfg, null, sound, name, onProgress, signal);
  throw new NoVideoSupport();
}

async function viaWebCodecs(draw, dur, vcfg, acfg, sound, name, onProgress, signal) {
  const N = Math.ceil(dur * FPS), cv = document.createElement('canvas'); cv.width = V.W; cv.height = V.H; const c = cv.getContext('2d');
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: V.W, height: V.H, frameRate: FPS },
    ...(acfg ? { audio: { codec: acfg.mux, numberOfChannels: 2, sampleRate: acfg.rate } } : {}), fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let err = null;
  if (acfg) {
    onProgress(0, 'Mixing the music…');
    const buf = await sound(acfg.rate); aborted(signal);
    const ae = new AudioEncoder({ output: (ch, m) => muxer.addAudioChunk(ch, m), error: e => { err = e; } }); ae.configure(acfg.k);
    const L = buf.getChannelData(0), Rr = buf.getChannelData(1), step = 4096;
    for (let i = 0; i < buf.length; i += step) {
      const n = Math.min(step, buf.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n), 0); d.set(Rr.subarray(i, i + n), n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate: acfg.rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / acfg.rate * 1e6), data: d });
      ae.encode(ad); ad.close();
    }
    await ae.flush(); ae.close();
  }
  const ve = new VideoEncoder({ output: (ch, m) => muxer.addVideoChunk(ch, m), error: e => { err = e; } }); ve.configure(vcfg);
  for (let i = 0; i < N; i++) {
    if (err) throw err; aborted(signal);
    draw(c, i / FPS);
    const fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    ve.encode(fr, { keyFrame: i % 60 === 0 }); fr.close();
    if (ve.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 6));
    if (i % 6 === 0) { onProgress(i / N, 'Making your video…'); await tick(); }
  }
  await ve.flush(); ve.close(); if (err) throw err;
  muxer.finalize(); onProgress(1, 'Done');
  return new File([muxer.target.buffer], name, { type: 'video/mp4' });
}

async function viaRecorder(draw, dur, sound, name, onProgress, signal) {
  const type = recType(), ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
  const cv = document.createElement('canvas'); cv.width = V.W; cv.height = V.H; const c = cv.getContext('2d');
  onProgress(0, 'Mixing the music…');
  const ac = new (window.AudioContext || window.webkitAudioContext)(); const buf = await sound(ac.sampleRate); aborted(signal);
  const dest = ac.createMediaStreamDestination(), src = ac.createBufferSource(); src.buffer = buf; src.connect(dest);
  draw(c, 0);
  const stream = new MediaStream([...cv.captureStream(FPS).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: V.bitrate, audioBitsPerSecond: 128000 }), parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });
  if (ac.state === 'suspended') await ac.resume();
  rec.start(1000); const start = ac.currentTime + 0.05; src.start(start);
  await new Promise((res, rej) => {
    const step = () => {
      if (signal && signal.aborted) return rej(new DOMException('Stopped', 'AbortError'));
      const t = Math.max(0, ac.currentTime - start); draw(c, Math.min(t, dur));
      onProgress(Math.min(1, t / dur), 'Recording your video… (real time)');
      if (t >= dur + 0.2) res(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }).finally(() => { try { src.stop(); } catch (e) {} if (rec.state !== 'inactive') rec.stop(); });
  await done; ac.close().catch(() => {});
  const blob = new Blob(parts, { type: type.split(';')[0] });
  return new File([blob], name.replace(/\.mp4$/, '.' + ext), { type: blob.type });
}

export async function makePNG(R, format = '9x16') {
  const W = 1080, H = format === '4x5' ? 1350 : 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  drawOpen(cv.getContext('2d'), W, H, R, 1.75, { compact: format === '4x5' });
  // JPG quality 92, at most 800 KB (steps the quality down only if a very detailed card would be bigger)
  let blob = null;
  for (const q of [0.92, 0.88, 0.84, 0.8]) { blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', q)); if (blob && blob.size <= 800 * 1024) break; }
  return new File([blob], fileName(R, format === '4x5' ? 'post' : '', 'jpg'), { type: 'image/jpeg' });
}

/** the GIF: the opened card looping (3.5 s), for every wrapping (the unfold is in the MP4 and the teaser only) */
export async function makeGIF(R, { onProgress = () => {}, signal } = {}) {
  const W = 480, H = 854, fps = 12, loop = 3.5, n = Math.round(loop * fps);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
  const worker = new Worker(new URL('./gif.worker.js', import.meta.url), { type: 'module' });
  try {
    const out = new Promise((res, rej) => { worker.onmessage = e => { if (e.data.done) res(e.data.bytes); else if (e.data.p != null) onProgress(0.5 + e.data.p / 2, 'Making your GIF…'); }; worker.onerror = e => rej(e); });
    worker.postMessage({ start: { W, H, n, delay: Math.round(1000 / fps) } });
    for (let i = 0; i < n; i++) {
      aborted(signal); drawOpen(c, W, H, R, i / fps, { loop, gif: true });
      const d = c.getImageData(0, 0, W, H).data; worker.postMessage({ frame: d.buffer, i }, [d.buffer]);
      if (i % 4 === 0) { onProgress(i / n / 2, 'Drawing your GIF…'); await tick(); }
    }
    const bytes = await out;
    return new File([bytes], fileName(R, '', 'gif'), { type: 'image/gif' });
  } finally { worker.terminate(); }
}
