// gallery.js: /newyear/ — filters (relation, style, reveal) and the card grid. Each visible thumb twinkles softly
// (one shared requestAnimationFrame for all thumbs, ~30 fps, paused off screen / hidden tab / reduced motion).
// Tap → /newyear/make/?card=<id>&rel=<relation>&reveal=<mode>.
import { $, esc } from './ui.js';
import { loadCards, asset, applyTheme, twinkle, reduced } from './cards.js';
import { REL_NAME, MODES, FABRIC_THUMB } from './data.js';
import { mount, isOn } from './ads.js';

const cards = await loadCards();
const REL = ['All', 'Mom', 'Dad', 'Friend', 'Love', 'Sibling', 'Colleague', 'Far', 'Everyone'];
// "Festive Loom": cards whose default wrapping is the woven ribbon, a cloth bundle or a curtain
const LOOM = 'festive-loom', isLoom = c => !!c.wrap && (c.wrap.ribbon === 'loom' || c.wrap.reveal === 'bundle' || c.wrap.reveal === 'curtain');
// "Raivat Heritage": cards that open in the Raivat Heritage cloth bundle by default (their tile wears a small knot badge)
const HER = 'raivat-heritage', isHer = c => !!c.wrap && c.wrap.reveal === 'bundle' && c.wrap.fabric === 'heritage';
const REAL = 'realistic';                                // "Realistic scenes": the photo-real scene cards (kind scene)
const styles = ['All', LOOM, HER, REAL, ...new Set(cards.flatMap(c => (c.tags && c.tags.style) || []).filter(s => s !== REAL))];
const f = { rel: 'All', sty: 'All', rev: '' };
const chips = (el, list, key, label = x => x) => {
  el.innerHTML = list.map(v => `<button type="button" class="chip${f[key] === v ? ' on' : ''}" data-v="${esc(v)}">${esc(label(v))}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; f[key] = f[key] === b.dataset.v && key === 'rev' ? '' : b.dataset.v; chips(el, list, key, label); draw(); };
};
chips($('fRel'), REL, 'rel', v => (v === 'All' ? 'All' : REL_NAME[v]));
chips($('fSty'), styles, 'sty', v => (v === LOOM ? 'Festive Loom' : v === HER ? 'Raivat Heritage' : v === REAL ? 'Realistic scenes' : v[0].toUpperCase() + v.slice(1)));
chips($('fRev'), MODES.map(m => m.id), 'rev', v => MODES.find(m => m.id === v).name);

const tiles = new Map();
// in-feed ads: ONE native after card 6 (Adsterra's native works once per page, so the same element is reused on every
// redraw), then a 300×250 (ny-gallery-2) after every further 6 cards; each labelled "Sponsored", only when switched on
let nativeOn = false, bannerOn = false;                 // known later: ads never delay the cards
let nativeCell = null;
const adCell = slot => { const d = document.createElement('div'); d.className = 'ad-cell ' + (slot === 'ny-gallery' ? 'nat' : 'ban');   // its height is kept from the start (ny.css)
  d.innerHTML = `<div class="ad-slot" data-ad-slot="${slot}"${slot === 'ny-gallery' ? ' data-ad-type="native"' : ' data-ad-sizes="300x250"'} data-ad-manual></div>`; return d; };
function placeAds() {
  const list = [...$('grid').querySelectorAll('.tile')];
  list.forEach((a, i) => {
    const n = i + 1; if (n % 6 || n === list.length) return;
    if (n === 6 && nativeOn) { nativeCell ||= adCell('ny-gallery'); a.after(nativeCell); mount(nativeCell.firstChild); }
    else if (n > 6 && bannerOn) { const d = adCell('ny-gallery-2'); a.after(d); mount(d.firstChild); }
  });
}
function draw() {
  const list = cards.filter(c => (f.rel === 'All' || (c.tags.relation || []).includes(f.rel)) && (f.sty === 'All' || (f.sty === LOOM ? isLoom(c) : f.sty === HER ? isHer(c) : (c.tags.style || []).includes(f.sty))));
  const q = new URLSearchParams(); if (f.rel !== 'All') q.set('rel', f.rel); if (f.rev) q.set('reveal', f.rev);
  if (nativeCell) nativeCell.remove();
  $('grid').innerHTML = list.map(c => {
    const p = new URLSearchParams(q); p.set('card', c.id);
    return `<a class="tile" href="/newyear/make/?${esc(p.toString())}" data-id="${esc(c.id)}"><img src="${esc(asset(c.thumb))}" alt="${esc(c.name)} New Year card" loading="lazy" width="270" height="480"><canvas aria-hidden="true"></canvas>${isHer(c) ? `<img class="kb" src="${FABRIC_THUMB.heritage}" alt="Raivat Heritage cloth bundle" title="Raivat Heritage cloth bundle" width="22" height="35" loading="lazy">` : ''}<span>${esc(c.name)}</span></a>`;
  }).join('');
  $('empty').hidden = list.length > 0;
  tiles.clear();
  $('grid').querySelectorAll('.tile').forEach(a => { const c = cards.find(x => x.id === a.dataset.id); tiles.set(a, { c, cv: a.querySelector('canvas'), pts: [], vis: false }); io.observe(a); twinkle(c).then(p => { const t = tiles.get(a); if (t) t.pts = p.map(x => ({ x: x[0], y: x[1], r: x[2], b: x[3], s: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28 })); }); });
  if (list[0]) applyTheme(list[0]);
  placeAds();
}
const io = new IntersectionObserver(es => es.forEach(e => { const t = tiles.get(e.target); if (t) t.vis = e.isIntersecting; }), { rootMargin: '100px' });
$('grid').addEventListener('pointerover', e => { const a = e.target.closest('.tile'); if (a && tiles.get(a)) applyTheme(tiles.get(a).c); });
$('grid').addEventListener('click', e => { const a = e.target.closest('.tile'); if (a && tiles.get(a)) applyTheme(tiles.get(a).c); });

// the shared twinkle loop for the thumbs
const glow = (() => { const s = document.createElement('canvas'); s.width = s.height = 32; const x = s.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.3, 'rgba(255,230,170,.5)'); g.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return s; })();
let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (document.hidden || ts - last < 33) return; last = ts;
  const t = ts / 1000;
  tiles.forEach(o => {
    if (!o.vis || !o.pts.length) return;
    const w = o.cv.clientWidth, h = o.cv.clientHeight; if (!w) return;
    if (o.cv.width !== w) { o.cv.width = w; o.cv.height = h; }
    const x = o.cv.getContext('2d'); x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
    for (const p of o.pts) { const a = p.b * (0.1 + 0.9 * Math.pow(Math.max(0, Math.sin(t * p.s + p.ph)), 3)); if (a < 0.03) continue; const r = Math.max(2, p.r * w * 2.4); x.globalAlpha = a; x.drawImage(glow, p.x * w - r, p.y * h - r, r * 2, r * 2); }
    x.globalAlpha = 1;
  });
}
draw();
Promise.all([isOn('ny-gallery'), isOn('ny-gallery-2')]).then(([a, b]) => { nativeOn = a; bannerOn = b; if (a || b) placeAds(); });
if (!reduced()) requestAnimationFrame(loop);
