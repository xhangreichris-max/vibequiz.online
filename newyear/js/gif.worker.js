// gif.worker.js: encodes the New Year GIF off the main thread with gifenc (vendored in /xmas/vendor, 9 KB).
// One global 255-colour palette from 4 sample frames (+ one transparent index). Frame 1 is full; every later frame
// stores only the pixels that changed visibly (twinkles, shimmer, scene fx), the rest transparent over the previous frame (dispose 1),
// which keeps a 480 px loop small. Messages: {start}, {frame, i} × n → {p} progress, then {done, bytes}.
import { GIFEncoder, quantize, applyPalette } from '/xmas/vendor/gifenc.esm.js';

let cfg = null, frames = [];
self.onmessage = e => {
  const m = e.data;
  if (m.start) { cfg = m.start; frames = new Array(cfg.n); return; }
  if (!m.frame) return;
  frames[m.i] = new Uint8Array(m.frame);
  if (frames.filter(Boolean).length < cfg.n) return;
  const { W, H, n, delay } = cfg, px = W * H * 4, T = 255;
  const sample = new Uint8Array(px * 4);
  [0, Math.floor(n / 4), Math.floor(n / 2), Math.floor(3 * n / 4)].forEach((k, j) => sample.set(frames[k], j * px));
  const pal = quantize(sample, 255), full = pal.concat([[0, 0, 0]]);
  const gif = GIFEncoder();
  // what is on screen so far (RGB): a pixel is sent again only when it changed visibly (|dr|+|dg|+|db| >= 24), so soft
  // glows, fog and dither noise don't resend most of the frame (realistic scenes move a little everywhere)
  const shown = new Uint8Array(W * H * 3);
  for (let i = 0; i < n; i++) {
    const f = frames[i], idx = applyPalette(f, pal);
    if (i) {
      const out = new Uint8Array(idx.length);
      for (let k = 0, q = 0, r = 0; k < idx.length; k++, q += 4, r += 3) {
        if (Math.abs(f[q] - shown[r]) + Math.abs(f[q + 1] - shown[r + 1]) + Math.abs(f[q + 2] - shown[r + 2]) < 24) { out[k] = T; continue; }
        out[k] = idx[k]; const c = pal[idx[k]]; shown[r] = c[0]; shown[r + 1] = c[1]; shown[r + 2] = c[2];
      }
      gif.writeFrame(out, W, H, { delay, transparent: true, transparentIndex: T, dispose: 1 });
    } else {
      gif.writeFrame(idx, W, H, { palette: full, delay, dispose: 1 });
      for (let k = 0, r = 0; k < idx.length; k++, r += 3) { const c = pal[idx[k]]; shown[r] = c[0]; shown[r + 1] = c[1]; shown[r + 2] = c[2]; }
    }
    frames[i] = null;
    if (i % 6 === 0) self.postMessage({ p: i / n });
  }
  gif.finish();
  const bytes = gif.bytes();
  self.postMessage({ done: true, bytes }, [bytes.buffer]);
};
