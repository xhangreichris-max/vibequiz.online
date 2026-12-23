// fx.js: snow and the spark / firework particles (two canvases), ported from the demo. The particle loop runs only
// while particles exist; snow pauses its drawing while the tab is hidden.
import { noise } from './audio.js';

const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const view = { W: 0, H: 0, SW: 0, DPR: Math.min(2, devicePixelRatio || 1) };
let sc, sx, fc, fx, snowOn = true, fxOn = false;
const parts = [], pool = [];   // live particles, and dead ones kept for reuse (no garbage while the sparks fly)
/** a particle from the pool (or a new one), with these values */
const part = (x, y, vx, vy, g, d, r, c, ph) => { const p = pool.pop() || {}; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.g = g; p.d = d; p.a = 1; p.r = r; p.c = c; p.ph = ph; parts.push(p); };
const flk = []; for (let i = 0; i < (RM ? 25 : 60); i++) flk.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2 + 0.6, s: Math.random() * 0.5 + 0.3 });

export function initFx() { sc = $('snow'); sx = sc.getContext('2d'); fc = $('fx'); fx = fc.getContext('2d'); requestAnimationFrame(snow); }
export function sizeFx() { for (const c of [sc, fc]) { c.width = view.W * view.DPR; c.height = view.H * view.DPR; } }
export const setSnow = on => { snowOn = on; };
function snow(t) {
  const { W, H, DPR } = view; sx.setTransform(DPR, 0, 0, DPR, 0, 0); sx.clearRect(0, 0, W, H);
  if (snowOn && !document.hidden) {
    sx.fillStyle = '#fff';
    for (const f of flk) { f.y += f.s * f.r / H * 2; f.x += Math.sin(t / 1500 + f.r * 9) * 0.0004; if (f.y > 1) { f.y = -0.02; f.x = Math.random(); } sx.globalAlpha = 0.22 + f.r / 7; sx.beginPath(); sx.arc(f.x * W, f.y * H, f.r, 0, 7); sx.fill(); }
  }
  requestAnimationFrame(snow);
}
function loop() {
  const { W, H, DPR } = view;
  if (!fxOn) { fx.clearRect(0, 0, fc.width, fc.height); return; }
  fx.setTransform(DPR, 0, 0, DPR, 0, 0); fx.globalCompositeOperation = 'destination-out'; fx.fillStyle = 'rgba(0,0,0,.3)'; fx.fillRect(0, 0, W, H); fx.globalCompositeOperation = 'lighter';
  let k = 0; const t = performance.now();   // compact in place: no new array per frame
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; p.vx *= 0.98; p.vy = p.vy * 0.98 + p.g; p.x += p.vx; p.y += p.vy; p.a -= p.d;
    if (p.a <= 0) { pool.push(p); continue; }
    fx.globalAlpha = Math.min(1, p.a) * (0.65 + 0.35 * Math.sin(t / 260 + p.ph)); fx.fillStyle = p.c; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill(); parts[k++] = p;
  }
  parts.length = k;
  if (!parts.length) { fxOn = false; fx.clearRect(0, 0, fc.width, fc.height); return; }
  requestAnimationFrame(loop);
}
function start() { if (fxOn) return; fxOn = true; requestAnimationFrame(loop); }
const cap = () => { if (parts.length > 600) pool.push(...parts.splice(0, parts.length - 600)); };   // never more than 600 particles
export function sparks(x, y, n = 40, c) { if (RM) return; for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = Math.random() * 3 + 1; part(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.05, 0.02, Math.random() * 1.5 + 0.6, c || (i % 3 ? '#ffd98a' : '#fff'), i); } cap(); start(); }
export function shootStar() { if (RM) return; const { W, H } = view, x0 = W * 0.1, y0 = H * 0.08; for (let i = 0; i < 20; i++) setTimeout(() => { part(x0 + i * W * 0.035, y0 + i * H * 0.009, 0, 0.2, 0, 0.03, i === 19 ? 2.6 : 1.4, '#fff3c8', 0); start(); }, i * 28); }
export function firework(x, y) {
  if (!RM) { const col = ['#ffd35e', '#fff3c8', '#ff8a9a', '#9ad0ff', '#ffffff'][Math.floor(Math.random() * 5)]; for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, s = 3 + Math.random() * 2.5; part(x, y, Math.cos(a) * s, Math.sin(a) * s, 0.06, 0.012, 1.6, col, i); } cap(); start(); }
  noise(0.5, 1200, 300, 0.06, 'lowpass');
}
export const ctr = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
