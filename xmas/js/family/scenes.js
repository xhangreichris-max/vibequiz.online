// scenes.js: stage fit ("cover" in a ≤ 520 px column), the slot geometry (pixels of the 948×1659 stills, exactly as in
// the demo), and loading: each scene's still and video load when its scene comes (or the one before it), only the
// visible scene's video plays, the still stays under the video until it really plays (never a black frame).
import { view, sizeFx } from './fx.js';
import { ART, VIDS } from './config.js';

const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

/* ---------- fit ---------- */
export function fit() {
  view.W = innerWidth; view.H = innerHeight; view.SW = Math.min(view.W, 520);
  document.querySelectorAll('.stage').forEach(s => {
    const iw = +s.dataset.w, ih = +s.dataset.h, k = Math.max(view.SW / iw, view.H / ih), w = iw * k, h = ih * k, ax = s.dataset.ax != null ? +s.dataset.ax : 0.5;
    s.style.width = w + 'px'; s.style.height = h + 'px'; s.style.left = (view.SW - w) * ax + 'px'; s.style.top = (view.H - h) * (s.dataset.ay != null ? +s.dataset.ay : 0.5) + 'px'; s._w = w; s._h = h;
    s.querySelectorAll('.fz').forEach(e => { e.style.fontSize = (w * +e.dataset.fs / 100) + 'px'; });
  });
  sizeFx(); placeQuads(); placeOrns(); placeTargets();
}
export function ptScreen(scene, px, py) { const st = $(scene).querySelector('.stage'); return [parseFloat(st.style.left) + px / 948 * st._w, parseFloat(st.style.top) + py / 1659 * st._h]; }
function placeTargets() { for (const [id, s, x, y] of [['tK', 's9', 617, 335]]) { const [a, b] = ptScreen(s, x, y); $(id).style.left = a + 'px'; $(id).style.top = b + 'px'; } }

/* ---------- the memory corridor's 4 frames (perspective quads) ---------- */
const QUADS = [[[52, 412], [188, 440], [188, 820], [52, 845]], [[265, 530], [335, 548], [335, 785], [265, 800]], [[378, 600], [415, 610], [415, 770], [378, 780]], [[443, 640], [468, 646], [468, 755], [443, 762]]];
function homo(p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p; const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den; const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${h},0,0,1,0,${x0},${y0},0,1)`;
}
export function buildQuads() { $('quads').innerHTML = QUADS.map((q, i) => `<div class="slot q" style="left:0;top:0;width:100px;height:280px;transform-origin:0 0"><div class="ph" id="q${i}"></div><div class="sweep" id="qs${i}"></div></div>`).join(''); }
function placeQuads() { const st = $('s5').querySelector('.stage'); if (!st._w) return; const k = st._w / 948; document.querySelectorAll('#quads .q').forEach((d, i) => { d.style.transform = homo(QUADS[i].map(([x, y]) => [x * k, y * k])) + ' scale(.01,' + (1 / 280) + ')'; }); }

/* ---------- the lounge tree's 6 ornaments ---------- */
const ORN = [[657, 505, 62], [810, 630, 66], [590, 770, 66], [805, 900, 70], [568, 1062, 68], [770, 1185, 70]];
/** labels: 6 strings; photos: one image URL per photo ornament (the first photos.length are photo ornaments) */
export function buildOrns(labels, photos) {
  $('orns').innerHTML = ORN.map((o, i) => `<button class="orn" id="o${i}" aria-label="Ornament ${i + 1}: ${esc(labels[i])}"><span class="in"><span class="eng">${esc(labels[i])}</span>${i < photos.length ? `<span class="face" style="background-image:url('${photos[i]}')"><b>${esc(labels[i])}</b></span>` : ''}</span></button>`).join('');
  let h = ''; for (let i = 0; i < 46; i++) { const x = 55 + Math.random() * 42, y = 22 + Math.random() * 58; h += `<i style="left:${x}%;top:${y}%;animation-delay:${(Math.random() * 1.4).toFixed(2)}s"></i>`; }
  $('tw').innerHTML = h; placeOrns();
}
function placeOrns() {
  const st = $('s6').querySelector('.stage'); if (!st._w) return; const k = st._w / 948;
  ORN.forEach(([x, y, r], i) => { const e = $('o' + i); if (!e) return; e.style.left = x / 948 * 100 + '%'; e.style.top = y / 1659 * 100 + '%'; e.style.width = e.style.height = r * 2 * k + 'px'; const L = e.querySelector('.eng').textContent.length; e.querySelector('.eng').style.fontSize = r * k * (L > 5 ? 0.42 : L > 3 ? 0.56 : 0.72) + 'px'; const b = e.querySelector('.face b'); if (b) b.style.fontSize = r * k * 0.42 + 'px'; });
}

/* ---------- loading: stills + video loops, one scene ahead ---------- */
const loaded = {};
/** Load a scene's stills (and mount its video, preloading) without playing it. */
export function prepare(id) {
  if (!id || loaded[id]) return; loaded[id] = true; const sc = $(id);
  sc.querySelectorAll('img[data-src]').forEach(img => { img.src = img.dataset.src; img.removeAttribute('data-src'); });
  if (id === 's2') $('leaf').style.setProperty('--doorImg', `url("${ART}door.webp")`);
  if (RM) return;   // reduced motion: stills only
  sc.querySelectorAll('img.bg[data-v]').forEach(img => {
    const n = img.dataset.v; if (!VIDS.has(n) || img._v) return;
    const v = document.createElement('video'); v.className = 'bg'; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.preload = 'auto'; v.poster = img.src || img.dataset.src || ''; v.style.cssText = img.style.cssText; v.dataset.src = v.src = `${ART}vid/${n}.mp4`;
    v.addEventListener('playing', () => { v.classList.add('ready'); sc.classList.add('vid'); });   // .vid: slots follow the video's frame
    v.addEventListener('error', () => { if (v.getAttribute('src')) { sc.classList.remove('vid'); v.remove(); img._v = null; } });   // no video: the still stays (not when we empty it)   // no video: the still stays
    img.after(v); img._v = v;
  });
}
/** Only the visible scene's videos play; only the visible and the next scene's videos keep a src (the others are emptied
 *  and set to preload="none", so the phone never holds more than two video decoders). */
export function playOnly(id, nextId) {
  document.querySelectorAll('video.bg').forEach(v => {
    const sid = v.closest('.scene').id;
    if (sid === id || sid === nextId) {
      if (!v.getAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.src; }
      if (sid === id) { const p = v.play(); if (p) p.catch(() => {}); } else if (!v.paused) v.pause();
    } else if (v.getAttribute('src')) { v.pause(); v.classList.remove('ready'); v.closest('.scene').classList.remove('vid'); v.removeAttribute('src'); v.preload = 'none'; v.load(); }
  });
}
