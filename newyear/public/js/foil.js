// foil.js: gold foil lettering on a canvas, for the wallpapers (tools/make_wallpapers.mjs, in Node) and for the
// "Type your own word" / "Save as image" tools on /newyear/vision-board/ (in the browser). Same five foil colours per
// card as the live card (cards.json text.foil), with a second light band, a soft bevel and fine grain so it reads as foil.
//   foilText(ctx, text, { x, y, size, font, foil, emb, track, mk })   centred on x, baseline y
//   fit(ctx, text, font, maxW, max, min)                              the largest size that fits maxW
export const GOLD = ['#8a6526', '#f7e4a8', '#c79a4c', '#fff6d8', '#b98d43'];
export const BRONZE = ['#4a2a16', '#a8754e', '#5e3a24', '#c49068', '#4e2e1a'];
export const FONT = { caps: s => `700 ${s}px Cinzel, serif`, script: s => `${s}px "Great Vibes", cursive`, serif: s => `italic 500 ${s}px "Cormorant Garamond", serif` };
const dom = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

let grain = null;
function noise(mk) {
  if (grain) return grain;
  const n = 256, c = mk(n, n), x = c.getContext('2d'), d = x.createImageData(n, n); let s = 7;
  for (let i = 0; i < n * n; i++) { s = (s * 1664525 + 1013904223) >>> 0; const v = s / 4294967296; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v > 0.5 ? 255 : 0; d.data[i * 4 + 3] = Math.abs(v - 0.5) * 46; }
  x.putImageData(d, 0, 0); return (grain = c);
}
/** the drawn width, letter-spacing included (track = share of the size) */
export function widthOf(c, text, font, track = 0) { c.save(); c.font = font; const w = c.measureText(text).width; c.restore(); return w + track * Math.max(0, [...text].length - 1); }
export function fit(c, text, font, maxW, max, min = 24, track = 0) {
  const w = widthOf(c, text, font(100), track * 100); return Math.max(min, Math.min(max, Math.floor(100 * maxW / Math.max(1, w))));
}
function put(c, text, x, y, track) {                         // letters one by one only when they are tracked
  if (!track) { c.textAlign = 'center'; c.fillText(text, x, y); return; }
  const ch = [...text], ws = ch.map(k => c.measureText(k).width), tot = ws.reduce((a, b) => a + b, 0) + track * (ch.length - 1);
  c.textAlign = 'left'; let p = x - tot / 2; ch.forEach((k, i) => { c.fillText(k, p, y); p += ws[i] + track; });
}
export function foilText(c, text, { x, y, size, font = FONT.caps, foil = GOLD, emb = '#0a0909', track = 0, light = false, mk = dom } = {}) {
  const f = font(size), tr = track * size, tw = widthOf(c, text, f, tr), pad = Math.ceil(size * 0.5);
  const w = Math.ceil(tw + pad * 2), h = Math.ceil(size * 1.9), bx = w / 2, by = Math.round(size * 1.25);
  const layer = fill => { const k = mk(w, h), q = k.getContext('2d'); q.font = f; q.textBaseline = 'alphabetic'; q.fillStyle = fill; put(q, text, bx, by, tr); return [k, q]; };
  const [k, q] = layer('#000');
  q.globalCompositeOperation = 'source-in';                  // the foil: two light bands, tilted as in the live card
  const g = q.createLinearGradient(0, h * 0.2, w, h * 0.8), st = [0, 1, 2, 3, 4, 2, 1, 2, 3, 4];
  st.forEach((i, n) => g.addColorStop(n / (st.length - 1), foil[i])); q.fillStyle = g; q.fillRect(0, 0, w, h);
  q.globalCompositeOperation = 'source-atop';
  const v = q.createLinearGradient(0, by - size * 0.75, 0, by + size * 0.1);   // light from above
  v.addColorStop(0, light ? 'rgba(60,34,8,.12)' : 'rgba(255,248,222,.5)'); v.addColorStop(0.5, 'rgba(255,250,232,0)'); v.addColorStop(1, light ? 'rgba(50,26,6,.35)' : 'rgba(92,52,8,.42)'); q.fillStyle = v; q.fillRect(0, 0, w, h);
  const n = noise(mk); for (let i = 0; i < w; i += 256) for (let j = 0; j < h; j += 256) q.drawImage(n, i, j);
  const X = x - bx, Y = y - by, e = Math.max(1, size * 0.012);
  c.save();
  const [sh] = layer(emb); c.shadowColor = light ? 'rgba(90,60,30,.22)' : 'rgba(0,0,0,.6)'; c.shadowBlur = size * 0.12; c.shadowOffsetY = size * 0.03; c.drawImage(sh, X, Y + e);
  c.shadowColor = 'transparent';
  if (!light) { const [hi] = layer('rgba(255,246,214,.5)'); c.drawImage(hi, X, Y - e * 0.5); }
  c.drawImage(k, X, Y); c.restore();
  return tw;
}
/** "Happy New Year 2027", centred around cy (share of H; cx = share of W), inside the part every phone shows (iPhones crop the sides) */
export function newYear(c, W, H, { foil, emb, light, cy = 0.46, cx = 0.5, mk } = {}) {
  const o = { x: W * cx, foil, emb, light, mk }, a = fit(c, 'Happy New Year', FONT.script, W * 0.62, W * 0.14), b = W * 0.185;
  foilText(c, 'Happy New Year', { ...o, y: H * cy, size: a, font: FONT.script });
  foilText(c, '2027', { ...o, y: H * cy + b * 1.08, size: b, font: FONT.caps, track: 0.05 });
}
