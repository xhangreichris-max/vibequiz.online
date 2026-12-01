// gif.js: the share GIF (references/share-gif.md).
// 320×400, 24 frames at ~12 fps (83 ms), one global palette from frames 0/8/16, < 1.5 MB.
// The envelope is the gate SVG rendered WITHOUT text (fonts don't load in SVG-as-image).
// "For {to}", the monogram and "tap the link below ⬇️" are drawn on the canvas after document.fonts.load().

import { envelopeSVG, SEAL } from '../core/gate.js';
import { hash } from '../core/seed.js';
import { GIFEncoder, quantize, applyPalette } from '../../vendor/gifenc.esm.js';

export const MAX_BYTES = 1.5 * 1024 * 1024;
const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const FONTS = ['46px "Pinyon Script"', '700 24px Cinzel'];

let envImgP = null;
/** The envelope (no text) as an Image, cached. */
function envelopeImage() {
  if (!envImgP) {
    envImgP = new Promise(res => {
      const im = new Image();
      im.onload = () => res(im); im.onerror = () => res(null);
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(envelopeSVG('gif'));
    });
  }
  return envImgP;
}

async function fontsReady() {
  try { await Promise.all(FONTS.map(f => document.fonts.load(f))); } catch (e) {}
}

/** One frame (ported from the prototype's drawFrame). Draws in a 320×400 coordinate space. */
export function drawFrame(c, im, f, N, to, from) {
  const W = 320, H = 400, p = f / N;
  c.save();
  c.fillStyle = '#120a08'; c.fillRect(0, 0, W, H);
  // wobble between 55 % and 85 % of the loop
  let wob = 0;
  if (p > 0.55 && p < 0.85) { const q = (p - 0.55) / 0.3; wob = Math.sin(q * Math.PI * 4) * (1 - q) * 0.06; }
  c.translate(W / 2, H / 2); c.rotate(wob); c.translate(-W / 2, -H / 2);
  const ex = 10, ey = 6;                                   // envelope drawn at 300×380
  if (im) c.drawImage(im, ex, ey, 300, 380);
  const sx = ex + SEAL.x, sy = ey + SEAL.y;
  // monogram on the seal (canvas text, real font)
  c.font = '700 24px Cinzel, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,243,192,.75)'; c.fillStyle = '#8a5a0a';
  const ini = (String(from || '').trim().charAt(0) || '✦').toUpperCase();
  c.strokeText(ini, sx, sy + 1); c.fillText(ini, sx, sy + 1);
  // seal glint
  const gx = sx - 30 + ((f * 4) % 60);
  const gr = c.createRadialGradient(gx, sy, 0, gx, sy, 18);
  gr.addColorStop(0, 'rgba(255,250,220,.75)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(gx, sy, 18, 0, 7); c.fill();
  c.globalCompositeOperation = 'source-over';
  // name band
  c.fillStyle = 'rgba(20,6,4,.72)'; c.beginPath();
  if (c.roundRect) c.roundRect(28, 300, 264, 74, 14); else c.rect(28, 300, 264, 74);
  c.fill(); c.strokeStyle = 'rgba(217,180,90,.8)'; c.lineWidth = 1.5; c.stroke();
  const name = `For ${to}`;
  const fs = Math.min(46, 520 / Math.max(6, String(to).length + 4));
  c.font = `${fs}px "Pinyon Script", cursive`;
  const lg = c.createLinearGradient(0, 316, 0, 350);
  lg.addColorStop(0, '#fff6d0'); lg.addColorStop(0.5, '#f3cf72'); lg.addColorStop(1, '#b8861a');
  c.fillStyle = lg; c.fillText(name, W / 2, 332, 250);
  // shimmer sweep across the name (only over the letters)
  const swx = -80 + p * 480;
  const sg = c.createLinearGradient(swx - 40, 0, swx + 40, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,240,.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  c.save();
  c.beginPath(); c.rect(28, 304, 264, 52); c.clip();
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55;
  c.fillStyle = sg; c.fillText(name, W / 2, 332, 250);
  c.restore();
  c.font = `700 12px ${UI_FONT}`; c.fillStyle = '#f6efe0'; c.fillText('tap the link below ⬇️', W / 2, 362);
  // sparkles
  for (let i = 0; i < 7; i++) {
    const a = ((f / N) * 2 + i / 7) % 1, x = (hash('s' + i) % 280) + 20, y = (hash('y' + i) % 250) + 20, al = Math.sin(a * Math.PI);
    c.fillStyle = `rgba(255,236,170,${al.toFixed(2)})`;
    c.beginPath(); c.moveTo(x, y - 6 * al); c.lineTo(x + 1.6, y); c.lineTo(x, y + 6 * al); c.lineTo(x - 1.6, y); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x - 6 * al, y); c.lineTo(x, y + 1.6); c.lineTo(x + 6 * al, y); c.lineTo(x, y - 1.6); c.closePath(); c.fill();
  }
  c.restore();
}

/** Live animated preview on a visible canvas while the real GIF is being made. Returns stop(). */
export function startPreview(canvas, { to, from }) {
  let raf = 0, f = 0, last = 0, stopped = false;
  const N = 24, c = canvas.getContext('2d');
  Promise.all([envelopeImage(), fontsReady()]).then(([im]) => {
    if (stopped) return;
    const lp = t => {
      if (stopped) return;
      if (t - last > 83) { last = t; c.setTransform(canvas.width / 320, 0, 0, canvas.height / 400, 0, 0); drawFrame(c, im, f, N, to, from); f = (f + 1) % N; }
      raf = requestAnimationFrame(lp);
    };
    raf = requestAnimationFrame(lp);
  });
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

const tick = () => new Promise(r => setTimeout(r, 0));   // let the page breathe between chunks

async function encode({ to, from, frames: N, w, h }, onProgress, isCancelled) {
  const im = await envelopeImage();
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const data = [];
  for (let f = 0; f < N; f++) {
    if (isCancelled()) return null;
    c.setTransform(w / 320, 0, 0, h / 400, 0, 0);
    drawFrame(c, im, f, N, to, from);
    data.push(c.getImageData(0, 0, w, h).data);
    onProgress(0.05 + 0.45 * (f + 1) / N);
    if (f % 3 === 2) await tick();
  }
  const px = w * h * 4, picks = [0, Math.round(N / 3), Math.round(2 * N / 3)];
  const big = new Uint8Array(px * 3);
  picks.forEach((k, i) => big.set(data[k], px * i));
  const pal = quantize(big, 256);
  await tick();
  const gif = GIFEncoder();
  for (let i = 0; i < N; i++) {
    if (isCancelled()) return null;
    gif.writeFrame(applyPalette(data[i], pal), w, h, { palette: i ? undefined : pal, delay: 83 });
    onProgress(0.5 + 0.48 * (i + 1) / N);
    if (i % 3 === 2) await tick();
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

let job = 0;
/**
 * Build the GIF. A newer call cancels an older one (e.g. "Send to another friend").
 * Resolves to { blob, frames, w, h } or null if cancelled. Keeps it under 1.5 MB:
 * 24 frames 320×400 → 20 frames → 20 frames 300×375.
 */
export async function makeGif({ to, from }, { onProgress = () => {} } = {}) {
  const my = ++job;
  const isCancelled = () => my !== job;
  await fontsReady();
  onProgress(0.03);
  const tries = [{ frames: 24, w: 320, h: 400 }, { frames: 20, w: 320, h: 400 }, { frames: 20, w: 300, h: 375 }];
  let blob = null, used = tries[0];
  for (const t of tries) {
    used = t;
    blob = await encode({ to, from, ...t }, onProgress, isCancelled);
    if (!blob) return null;
    if (blob.size <= MAX_BYTES) break;
  }
  onProgress(1);
  return { blob, ...used };
}
