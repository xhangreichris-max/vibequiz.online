// photos.js (film): read, brighten, balance and sharpen a photo. Never cropped (any aspect ratio).

import { cl, lerp, hash } from './timeline.js';
import { UI } from './fonts.js';

export const loadImg = src => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

/** Auto levels + a little white balance + gamma + unsharp mask; max 1200 px. Returns a canvas. */
export function enhance(img) {
  const s = Math.min(1, 1200 / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s);
  const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), d = id.data, n = w * h, hist = new Uint32Array(256); let sr = 0, sg = 0, sb = 0;
  for (let i = 0; i < d.length; i += 4) { hist[(d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) | 0]++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; }
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * .006) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * .006) { hi = v; break; } }
  if (hi - lo < 40) { lo = 0; hi = 255; }
  const m = (sr + sg + sb) / 3 / n, wr = lerp(1, m / (sr / n), .35), wg = lerp(1, m / (sg / n), .35), wb = lerp(1, m / (sb / n), .35);
  let mean = 0; for (let v = 0; v < 256; v++) mean += v * hist[v]; mean /= n; const gam = mean < 95 ? .82 : mean > 165 ? 1.08 : 1;
  const lut = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(cl((v - lo) / (hi - lo)), gam);
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[cl(d[i] * wr, 0, 255) | 0]; d[i + 1] = lut[cl(d[i + 1] * wg, 0, 255) | 0]; d[i + 2] = lut[cl(d[i + 2] * wb, 0, 255) | 0]; }
  x.putImageData(id, 0, 0);
  const bl = document.createElement('canvas'); bl.width = w; bl.height = h; const bx = bl.getContext('2d', { willReadFrequently: true });
  bx.filter = 'blur(1.2px)'; bx.drawImage(k, 0, 0); if (bx.filter !== 'blur(1.2px)') return k;
  const a = x.getImageData(0, 0, w, h), b = bx.getImageData(0, 0, w, h), ad = a.data, bd = b.data;
  for (let i = 0; i < ad.length; i += 4) { ad[i] += (ad[i] - bd[i]) * .5; ad[i + 1] += (ad[i + 1] - bd[i + 1]) * .5; ad[i + 2] += (ad[i + 2] - bd[i + 2]) * .5; }
  x.putImageData(a, 0, 0); return k;
}

/** "Your photo here" card (used until the sender adds photos). */
export function placeholder() {
  const k = document.createElement('canvas'); k.width = 600; k.height = 760; const x = k.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 760); g.addColorStop(0, '#3a2a22'); g.addColorStop(1, '#14100e'); x.fillStyle = g; x.fillRect(0, 0, 600, 760);
  for (let i = 0; i < 26; i++) { const r = 20 + hash(i) * 60, xx = hash(i + 1) * 600, yy = hash(i + 2) * 760, gg = x.createRadialGradient(xx, yy, 0, xx, yy, r); gg.addColorStop(0, `rgba(255,${190 + hash(i + 3) * 50 | 0},120,.45)`); gg.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = gg; x.fillRect(xx - r, yy - r, r * 2, r * 2); }
  x.fillStyle = 'rgba(255,240,220,.9)'; x.textAlign = 'center'; x.font = '90px serif'; x.fillText('📸', 300, 360);
  x.font = `800 34px ${UI}`; x.fillText('Your photo here', 300, 440);
  x.font = `600 22px ${UI}`; x.fillStyle = 'rgba(255,240,220,.6)'; x.fillText('any shape · never cropped', 300, 480);
  return k;
}

/** A File → a drawable (createImageBitmap, then <img> via object URL, then FileReader). null if it can't be read. */
export async function readImg(f) {
  try { if (window.createImageBitmap) { const b = await createImageBitmap(f); const k = document.createElement('canvas'); k.width = b.width; k.height = b.height; k.getContext('2d').drawImage(b, 0, 0); if (b.close) b.close(); return k; } } catch (e) { /* next */ }
  try { const i = await loadImg(URL.createObjectURL(f)); if (i && i.width) return i; } catch (e) { /* next */ }
  try { const u = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); return await loadImg(u); } catch (e) { return null; }
}
