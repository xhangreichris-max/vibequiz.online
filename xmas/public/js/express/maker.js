// maker.js: The Christmas Eve Express maker (/xmas/express/).
// Names, a tone (Partner / Friend / Family) that pre-fills the 4 letter pieces (every piece editable), up to 3 photos
// (read + brightened like the film maker; uploaded to Cloudinary only on "Get my link", after a consent step), a preview
// (the receiver page with ?preview=1, local photos from sessionStorage) and the share screen (WhatsApp, copy, share).
// The house ad (js/pro/house.js, our own Pro / Family Pack card) shows once, after the first share. No ad networks.
import { encodeExpressCompact, EXP_MAX_NAME, EXP_MAX_LINE, EXP_MAX_PHOTOS } from '../core/payload.js';
import { expressUrl, photoUrl } from '../core/site.js';
import { waUrl } from '../sender/share.js';
import { toneLines } from './tones.js';
import { PRESETS, CURRENT } from './presets.js';

const $ = id => document.getElementById(id);
const DRAFT = 'vq-xp-draft', PHOTOS = 'vq-xp-ph';           // sessionStorage (this tab only); ride.js reads PHOTOS in preview
const UPLOAD_MAX = 500 * 1024;
const LINES = [0, 1, 2, 3].map(i => $('l' + i));
const st = { tn: 'p', edited: [false, false, false, false], photos: [] };   // photos: [{ key, src (JPEG data: URL), id? }]
const ss = { get: k => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
const clean = (s, n) => [...String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
const nameTo = () => clean($('to').value, EXP_MAX_NAME);
const nameFrom = () => clean($('from').value, EXP_MAX_NAME);
const ready = () => toneLines(st.tn, nameTo() || '…');

// ---- letter pieces: a tone fills the pieces the sender hasn't changed; the name follows into them
function fillLines() { const r = ready(); LINES.forEach((t, i) => { if (!st.edited[i]) t.value = r[i]; count(i); }); }
function count(i) { const n = [...LINES[i].value].length, c = $('c' + i); c.textContent = `${n} / ${EXP_MAX_LINE}`; c.classList.toggle('full', n >= EXP_MAX_LINE); }
function save() { ss.set(DRAFT, { to: $('to').value, from: $('from').value, tn: st.tn, l: LINES.map(t => t.value), edited: st.edited }); }

LINES.forEach((t, i) => t.addEventListener('input', () => { st.edited[i] = t.value !== ready()[i]; count(i); save(); }));
// the Pro clips open the Pro film maker on their style, with the names already typed
function proLinks() {
  document.querySelectorAll('[data-pro-link]').forEach(a => {
    const u = new URL('/xmas/pro/make.html', location.origin);
    if (a.dataset.style) u.searchParams.set('style', a.dataset.style);
    if (nameTo()) u.searchParams.set('to', nameTo());
    if (nameFrom()) u.searchParams.set('from', nameFrom());
    a.href = u.pathname + u.search;
  });
}
for (const id of ['to', 'from']) $(id).addEventListener('input', () => { fillLines(); save(); proLinks(); });
document.querySelectorAll('input[name="tn"]').forEach(r => r.addEventListener('change', () => {
  st.tn = r.value; fillLines(); save();
  if (st.edited.some(Boolean)) toast('Kept the pieces you changed');
}));

// ---- photos (optional, up to 3)
function drawPhotos() {
  const box = $('xpPhotos'), add = $('xpAdd');
  box.querySelectorAll('.xp-ph').forEach(e => e.remove());
  st.photos.forEach((p, i) => {
    const d = document.createElement('div'); d.className = 'xp-ph';
    const im = document.createElement('img'); im.src = p.src; im.alt = `Photo ${i + 1}`; d.appendChild(im);
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', `Remove photo ${i + 1}`);
    x.addEventListener('click', () => { st.photos.splice(i, 1); savePhotos(); drawPhotos(); $('xpPhStat').textContent = 'Photo removed.'; });
    d.appendChild(x); box.insertBefore(d, add);
  });
  add.hidden = st.photos.length >= EXP_MAX_PHOTOS;
}
function savePhotos() { if (!ss.set(PHOTOS, st.photos)) ss.set(PHOTOS, st.photos.map(p => ({ ...p, src: '' }))); }
function jpeg(canvas) {
  const bytes = u => Math.floor((u.length - u.indexOf(',') - 1) * 3 / 4);
  let q = 0.85, s = canvas.toDataURL('image/jpeg', q);
  while (bytes(s) > UPLOAD_MAX && q > 0.45) { q -= 0.1; s = canvas.toDataURL('image/jpeg', q); }
  return s.startsWith('data:image/jpeg') ? s : null;
}
function downscale(img) {
  const s = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
}
$('xpFile').addEventListener('change', async e => {
  const files = [...(e.target.files || [])]; e.target.value = '';
  const room = EXP_MAX_PHOTOS - st.photos.length;
  if (!files.length) { $('xpPhStat').textContent = 'No photo was received. If this page is open inside another app, open it in Chrome or Safari.'; return; }
  if (room <= 0) { toast(`Up to ${EXP_MAX_PHOTOS} photos`); return; }
  $('xpPhStat').textContent = 'Reading your photos…';
  const { readImg, enhance } = await import('../film/photos.js');
  let ok = 0, bad = 0;
  for (const f of files.slice(0, room)) {
    let src = null;
    try { const img = await readImg(f); if (img && img.width) { let c = downscale(img); try { c = enhance(c); } catch (_) { /* plain copy */ } src = jpeg(c); } } catch (_) { src = null; }
    if (src) { st.photos.push({ key: Math.random().toString(36).slice(2), src }); ok++; } else bad++;
    drawPhotos();
  }
  savePhotos();
  $('xpPhStat').textContent = (ok ? `✓ ${ok} photo${ok > 1 ? 's' : ''} added.` : '') + (bad ? ` ${bad} couldn't be opened. Please choose a JPG or PNG photo.` : '')
    + (files.length > room ? ` Up to ${EXP_MAX_PHOTOS} photos.` : '');
});

// ---- check + the card
function check() {
  const err = (msg, el) => { const e = $('xpErr'); e.textContent = msg; e.hidden = false; el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false; };
  $('xpErr').hidden = true;
  if (!nameTo()) return err('Add their name: it goes on the ticket and the station board.', $('to'));
  if (!nameFrom()) return err('Add your name: they see it on the ticket and under the letter.', $('from'));
  const empty = LINES.findIndex(t => !clean(t.value, EXP_MAX_LINE));
  if (empty >= 0) return err(`Piece ${empty + 1} of the letter is empty.`, LINES[empty]);
  if (LINES.some(t => t.value.includes('…,'))) { fillLines(); }
  return true;
}
// the link stores only the preset id for every piece that wasn't changed (compact #e2. link)
const card = ph => ({ to: nameTo(), from: nameFrom(), k: CURRENT[st.tn], l: LINES.map(t => clean(t.value, EXP_MAX_LINE)), ph });
const encode = c => encodeExpressCompact(c, PRESETS);

$('xpPreview').addEventListener('click', () => {
  if (!check()) return;
  save(); savePhotos();
  location.assign(expressUrl(encode(card([])), { preview: true }));
});

// ---- Get my link (photos: a consent step, then the upload)
$('xpForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!check()) return;
  const todo = st.photos.filter(p => !p.id);
  if (!todo.length) { done(st.photos.map(p => p.id)); return; }
  const n = st.photos.length;
  $('xpConsentT').textContent = `Your ${n === 1 ? 'photo' : n + ' photos'} will be uploaded so ${nameTo()} can see ${n === 1 ? 'it' : 'them'} in the journey. Photos are deleted after 60 days.`;
  $('xpConsent').hidden = false; $('xpUp').focus();
});
$('xpNoPh').addEventListener('click', () => { $('xpConsent').hidden = true; done([]); });
let busy = false;
$('xpUp').addEventListener('click', async () => {
  if (busy) return; busy = true;
  const bar = $('xpBar'), stat = $('xpUpStat'); bar.hidden = false; stat.textContent = 'Uploading…';
  try {
    const { upload } = await import('../pro/upload.js');
    const todo = st.photos.filter(p => !p.id);
    for (let i = 0; i < todo.length; i++) {
      todo[i].id = await upload('image', todo[i].src, 'photo.jpg', f => { bar.firstChild.style.width = Math.round((i + f) / todo.length * 100) + '%'; });
      fetch(photoUrl(todo[i].id), { mode: 'no-cors' }).catch(() => {});   // Cloudinary makes the receiver's size now
    }
    savePhotos();
    stat.textContent = ''; bar.hidden = true; $('xpConsent').hidden = true;
    done(st.photos.map(p => p.id));
  } catch (err) {
    stat.textContent = 'The upload did not work. Check your connection and try again, or get the link without photos.';
  } finally { busy = false; }
});

// ---- the ticket is ready
let shareText = '', adShown = false;
function done(ids) {
  const payload = encode(card(ids.filter(Boolean)));
  const link = expressUrl(payload, { share: true });   // always https://vibequiz.online/…, whatever server the maker runs on
  shareText = `🎟️ ${nameTo()}, a ticket on the Christmas Eve Express is waiting for you… ${link}`;
  $('xpDoneH').textContent = `${nameTo()}'s ticket is ready`;
  $('xpLink').value = link;
  $('xpWa').href = waUrl(shareText);
  $('xpOpen').href = expressUrl(payload, { preview: true });
  $('xpShare').hidden = !navigator.share;
  $('xpEdit').hidden = true; $('xpDone').hidden = false;
  $('xpDone').focus({ preventScroll: true }); $('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function afterShare() {
  if (adShown) return; adShown = true;
  setTimeout(() => import('../pro/house.js')
    .then(m => m.showHouseAd({ reason: 'sent', onUpgrade: () => location.assign('/xmas/pro/make.html?upgrade=1') })).catch(() => {}), 900);
}
$('xpWa').addEventListener('click', afterShare);
$('xpCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(shareText); } catch (e) { const l = $('xpLink'); l.select(); try { document.execCommand('copy'); } catch (_) { /* old browsers */ } }
  toast('Link copied. Paste it into a chat.'); afterShare();
});
$('xpShare').addEventListener('click', async () => {
  try { await navigator.share({ text: shareText }); afterShare(); } catch (e) { /* cancelled */ }
});
$('xpLink').addEventListener('focus', e => e.target.select());
$('xpEditAgain').addEventListener('click', () => { $('xpDone').hidden = true; $('xpEdit').hidden = false; $('to').focus(); });

// ---- start: the draft of this tab (after a preview), else a fresh Partner letter
(function init() {
  const d = ss.get(DRAFT);
  if (d && Array.isArray(d.l)) {
    $('to').value = d.to || ''; $('from').value = d.from || '';
    st.tn = ['p', 'f', 'm'].includes(d.tn) ? d.tn : 'p';
    st.edited = Array.isArray(d.edited) ? d.edited.map(Boolean).slice(0, 4) : st.edited;
    LINES.forEach((t, i) => { t.value = String(d.l[i] || ''); });
  } else {
    const q = new URLSearchParams(location.search);   // ?to= from a "make one" link
    if (q.get('to')) $('to').value = clean(q.get('to'), EXP_MAX_NAME);
  }
  const r = document.querySelector(`input[name="tn"][value="${st.tn}"]`); if (r) r.checked = true;
  fillLines();
  const ph = ss.get(PHOTOS);
  if (Array.isArray(ph)) st.photos = ph.filter(p => p && typeof p.src === 'string' && p.src.startsWith('data:image/jpeg')).slice(0, EXP_MAX_PHOTOS);
  drawPhotos(); proLinks();
})();

// the Pro clips (~300 KB each) load only when their section comes near the screen (native lazy-loading starts
// fetching up to ~2500 px early, which on this page meant the first screen)
(function lazyClips() {
  const imgs = [...document.querySelectorAll('.xp-clips img[data-src]')];
  const go = () => imgs.forEach(i => { if (i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } });
  if (!imgs.length) return;
  if (!('IntersectionObserver' in window)) { go(); return; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '300px 0px' });
  io.observe(document.querySelector('.xp-clips'));
})();
