// board.js: /newyear/vision-board/ — Copy, "Save as image" and "Type your own word". Everything is drawn on the phone
// (canvas, foil.js); nothing is uploaded. The finished picture opens on the page as well, because some in-app browsers
// (Pinterest, Instagram) ignore downloads: there people press and hold the picture to save it.
import { $, toast, copyText, track } from './ui.js';
import { foilText, fit, widthOf, FONT, GOLD, BRONZE } from './foil.js';

export const SIZE = { phone: [1080, 1920], square: [1080, 1080] };
const INK = { K: ['#1a1512', '#0a0807', 0], E: ['#0f4a35', '#0a3325', 0], B: ['#5e1224', '#400b18', 0], I: ['#f3ead8', '#e8dbc1', 1], C: ['#e9d3b0', '#dcc198', 1] };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const cache = new Map();
const img = src => { if (!cache.has(src)) cache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { cache.delete(src); no(new Error('image')); }; i.src = src; })); return cache.get(src); };
const fonts = () => (document.fonts ? Promise.all(['700 40px Cinzel', '40px "Great Vibes"', 'italic 500 40px "Cormorant Garamond"'].map(f => document.fonts.load(f).catch(() => {}))) : Promise.resolve());

function lines(c, text, size, maxW) {
  c.font = FONT.serif(size); const out = []; let l = '';
  for (const w of text.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (c.measureText(t).width > maxW && l) { out.push(l); l = w; } else l = t; }
  out.push(l); return out;
}
/** the narrowest wrap with the same number of lines, so no single word is left on the last line */
function balanced(c, text, size, maxW) { let ls = lines(c, text, size, maxW); for (let w = maxW * 0.96; w > maxW * 0.45; w *= 0.96) { const t = lines(c, text, size, w); if (t.length > ls.length || t.some(l => c.measureText(l).width > w)) break; ls = t; } return ls; }
/** a quote or a goal on its own colour, with a thin gold double line */
export function drawQuote(c, W, H, text, ink) {
  const [a, b, light] = INK[ink] || INK.K, g = c.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, H * 0.75);
  g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const foil = light ? BRONZE : GOLD, m = W * 0.115, l = c.createLinearGradient(m, m, W - m, H - m); foil.forEach((k, i) => l.addColorStop(i / 4, k));
  c.strokeStyle = l; c.lineWidth = 3; c.strokeRect(m, m, W - 2 * m, H - 2 * m); c.lineWidth = 1.2; c.strokeRect(m + 12, m + 12, W - 2 * m - 24, H - 2 * m - 24);
  let s = 104, ls; do { ls = lines(c, text, s, W * 0.62); s -= 4; } while (s > 48 && ls.length * s * 1.2 > H * 0.52); s += 4; ls = balanced(c, text, s, W * 0.62);
  const calm = light ? ['#4a2a16', '#6f4529', '#4e2e1a', '#7a4d2f', '#4a2a16'] : ['#e2c17c', '#f7e4a8', '#d9b468', '#fbeec4', '#e0bf78'];
  let y = H / 2 - (ls.length - 1) * s * 0.6 + s * 0.28;
  for (const t of ls) { foilText(c, t, { x: W / 2, y, size: s, font: FONT.serif, foil: calm, emb: light ? '#fff8ef' : '#0a0706', light: !!light }); y += s * 1.2; }
}
/** a word on the ivory card of the woven picture (square) */
export function drawLoom(c, W, H, bg, text) {
  c.drawImage(bg, 0, 0, W, H); const t = text.toUpperCase(), s = fit(c, t, FONT.caps, W * 0.56, W * 0.125, 40, 0.05);
  foilText(c, t, { x: W / 2, y: H / 2 + s * 0.35, size: s, foil: BRONZE, emb: '#fff8ef', light: true, track: 0.05 });
}
/** the visitor's own word in foil on a card background, phone size; two short lines when it is long */
export function drawWord(c, W, H, bg, { text, face = 'caps', line = true, light = false, panel = false } = {}) {
  c.drawImage(bg, 0, 0, W, H);
  const foil = light ? BRONZE : GOLD, emb = light ? '#fff8ef' : '#0a0706', script = face === 'script', f = script ? FONT.script : FONT.caps, tr = script ? 0 : 0.04;
  const t = script ? text : text.toUpperCase(), max = script ? W * 0.27 : W * 0.17, room = W * 0.62;
  let ls = [t], s = fit(c, t, f, room, max, 30, tr); const w = t.split(' ');
  if (w.length > 1) {                                       // break where the two lines come out most even
    let best = null; for (let i = 1; i < w.length; i++) { const p = [w.slice(0, i).join(' '), w.slice(i).join(' ')], k = Math.min(...p.map(q => fit(c, q, f, room, max, 30, tr))); if (!best || k > best[1]) best = [p, k]; }
    if (best[1] > s * 1.15) [ls, s] = best;
  }
  const lh = s * (script ? 1.05 : 1.16), cy = H * 0.5, small = W * 0.037, tall = (ls.length - 1) * lh + s * 0.75 + (line ? small * 3.2 : 0);
  if (panel) {                                              // on the woven picture the word sits on a dark band
    const ph = tall + W * 0.2, y0 = cy - ph / 2; c.fillStyle = '#0d0b0a'; c.fillRect(0, y0, W, ph); c.fillStyle = '#c9a24a'; c.fillRect(0, y0 + 10, W, 3); c.fillRect(0, y0 + ph - 13, W, 3);
  }
  let y = cy - tall / 2;
  if (line) { foilText(c, 'MY WORD FOR 2027', { x: W / 2, y: y + small * 0.8, size: small, foil: light ? ['#4a2a16', '#6f4529', '#4e2e1a', '#7a4d2f', '#4a2a16'] : ['#e2c17c', '#f7e4a8', '#d9b468', '#fbeec4', '#e0bf78'], emb, light, track: 0.16 }); y += small * 3.2; }
  y += s * 0.75; for (const l of ls) { foilText(c, l, { x: W / 2, y, size: s, font: f, foil, emb, light, track: tr }); y += lh; }
}

const blobOf = cv => new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.93));
const slug = s => s.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'word';
let url = '';
/** show the picture and start the download */
export async function deliver(cv, name) {
  const file = new File([await blobOf(cv)], name, { type: 'image/jpeg' });
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(file);
  const d = $('pic'), get = () => { const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); };
  $('picImg').src = url; $('picImg').width = cv.width; $('picImg').height = cv.height;
  $('picSave').onclick = get; const sh = $('picShare'), can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  sh.hidden = !can; sh.onclick = () => navigator.share({ files: [file] }).catch(() => {});
  if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  get();
}
const busy = async (b, fn) => { b.disabled = true; try { await fonts(); await fn(); } catch (e) { toast("That picture didn't load. Check your connection and try again."); } b.disabled = false; };

export function start() {
  let shape = 'phone';
  $('picX').onclick = () => ($('pic').close ? $('pic').close() : $('pic').removeAttribute('open'));
  $('shape').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; shape = b.dataset.v; [...$('shape').children].forEach(k => { k.classList.toggle('on', k === b); k.setAttribute('aria-pressed', k === b); }); };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-do]'); if (!b) return; const q = b.closest('.q'), text = q.querySelector('p').textContent.trim();
    if (b.dataset.do === 'copy') return toast(await copyText(text) ? 'Copied' : 'Press and hold the words to copy them');
    if (b.dataset.do === 'send') return navigator.share({ text: text + ' ' + location.origin + '/newyear/vision-board/#funny' }).catch(() => {});
    busy(b, async () => {
      if (q.dataset.loom != null) { const cv = canvas(1080, 1080); drawLoom(cv.getContext('2d'), 1080, 1080, await img('/newyear/vision-board/loom-card.jpg'), text); return deliver(cv, `2027-vision-board-${slug(text)}.jpg`); }
      const [W, H] = SIZE[shape], cv = canvas(W, H); drawQuote(cv.getContext('2d'), W, H, text, q.dataset.ink); await deliver(cv, `2027-vision-board-${slug(text)}.jpg`);
    });
  });
  if (navigator.share) document.querySelectorAll('[data-do="send"]').forEach(b => { b.hidden = false; });

  /* your word */
  const st = { bg: null, face: 'caps' }, inp = $('word'), pv = $('wordPv'), P = $('bgs');
  const pick = (box, b) => [...box.children].forEach(k => { k.classList.toggle('on', k === b); k.setAttribute('aria-pressed', k === b); });
  const opts = () => ({ text: inp.value.trim().replace(/\s+/g, ' ') || inp.placeholder, face: st.face, line: $('wline').checked, light: st.bg.dataset.light === '1', panel: st.bg.dataset.id === 'festive-loom' });
  let n = 0;
  async function draw() {
    const me = ++n; await fonts(); let bg; try { bg = await img(st.bg.dataset.small); } catch (e) { return; }
    if (me === n) drawWord(pv.getContext('2d'), pv.width, pv.height, bg, opts());
  }
  st.bg = P.querySelector('.on');
  P.onclick = e => { const b = e.target.closest('.chip'); if (b) { st.bg = b; pick(P, b); draw(); } };
  $('faces').onclick = e => { const b = e.target.closest('.chip'); if (b) { st.face = b.dataset.v; pick($('faces'), b); draw(); } };
  inp.oninput = draw; $('wline').onchange = draw;
  document.querySelectorAll('.words button').forEach(b => { b.onclick = () => { inp.value = b.textContent.trim(); draw(); $('your-word').scrollIntoView(); }; });
  $('wordSave').onclick = e => busy(e.currentTarget, async () => {
    const o = opts(), cv = canvas(...SIZE.phone); drawWord(cv.getContext('2d'), 1080, 1920, await img(st.bg.dataset.full), o); await deliver(cv, `my-word-2027-${slug(o.text)}.jpg`);
    track('vision_word_saved');                            // the word itself is never sent
  });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); draw(); } }, { rootMargin: '300px' }); io.observe(pv); } else draw();
}
if (typeof document !== 'undefined' && document.getElementById('wordPv')) start();
