// ride.js: The Christmas Eve Express receiver (/xmas/express/ride/#e1.<…>).
// A port of the approved demo (xmas/_ref/express/index.html): same scenes, beats, copy, camera moves and timings.
// Differences: the names, the 4 letter lines and up to 3 photos come from the link (textContent only); no photo =
// the polaroid is hidden and the beat stays; each chapter's painting loads while the chapter before it plays;
// "Skip to the letter ›" jumps to the arrival with the whole letter; ?preview=1 = the sender's own preview.
import { decodeExpress } from '../core/payload.js';
import { adConfig, adSlot } from '../core/adslots.js';
import { photoUrl } from '../core/site.js';
import { PRESETS } from './presets.js';
import { SP, CHAPTER_MS, FROST_CLEAR, LANTERN_HOLD_MS, BOARD_MIN_CELLS, BOARD_MAX_CELLS, SNOW_FLAKES, LOAD_WAIT_MS } from './config.js';
import { audio, N, now, tone, noise, chime, bell, clink, whistle, startChug, stopChug, music } from './audio.js';

const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PREVIEW = new URLSearchParams(location.search).has('preview');
const card = decodeExpress(location.hash, PRESETS);   // #e2. (compact) and #e1. (full text) links
const S = { to: card ? card.to : '', from: card ? card.from : '' };
const LINES = card ? card.l : ['', '', '', ''];
const PIECES = n => LINES[n];
const graphemes = s => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : [...s]);

// ---- skip: every story wait belongs to a run "generation"; skipping starts a new one, so the old run stops where it is
let gen = 0;
const wait = ms => { const g = gen; return new Promise(r => setTimeout(() => { if (g === gen) r(); }, RM ? Math.min(ms, 300) : ms * SP)); };
const live = g => g === gen;

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
async function type(el, txt, ms = 42) { el.textContent = ''; for (const c of graphemes(txt)) { el.textContent += c; await wait(ms); } }
async function say(el, txt, ms) { el.style.transition = 'opacity .5s'; el.style.opacity = 0; await wait(450); el.style.opacity = 1; await type(el, txt, ms); }
const hint = (id, t) => { const e = $(id); e.textContent = t; e.style.display = t ? 'block' : 'none'; };
const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { /* iOS */ } };
function tap(el) { return new Promise(r => { el.classList.add('on'); el.onclick = e => { e.stopPropagation(); el.classList.remove('on'); el.onclick = null; r(); }; }); }
function cam(id, s, x, y, ms) { const c = $(id); if (ms != null) c.style.transitionDuration = (RM ? 0 : ms * SP) + 'ms'; c.style.transform = `translate(${x || 0}%,${y || 0}%) scale(${s})`; }

// ---- images: the hero is in the page; every other painting loads one chapter ahead
const ART = new URL('../../art/express/', import.meta.url).href;
let EXT = '.webp';
const SCENE_ART = { 1: ['platform'], 2: ['coach', 'lamp', 'loop'], 3: ['valley'], 4: ['dining', 'cloche'], 5: ['tunnel'], 6: ['viaduct'], 7: ['mailcar'], 8: ['arrival'] };
// photo slots: [coach window, tunnel wall, arrival]. 1 photo = the window and the arrival; 2 = window, tunnel, arrival = the first.
// photo sources: the link's Cloudinary ids; in the sender's preview (nothing uploaded yet) the maker's local photos
const localPh = () => { try { return (JSON.parse(sessionStorage.getItem('vq-xp-ph') || '[]') || []).map(p => p && p.src).filter(s => typeof s === 'string' && s.startsWith('data:image/jpeg')).slice(0, 3); } catch (e) { return []; } };
const PH = !card ? [] : card.ph.length ? card.ph.map(photoUrl) : PREVIEW ? localPh() : [];
const SLOT_PH = PH.length === 1 ? [PH[0], null, PH[0]] : PH.length === 2 ? [PH[0], PH[1], PH[0]] : [PH[0], PH[1], PH[2]];
const SLOT_SCENE = [2, 5, 8];
// the Christmas card at the end, by tone: Partner velvet, Friend gold night, Family kraft (the Pro card themes' art)
const THEME = card ? { p: 'velvet', f: 'goldnight', m: 'kraft' }[card.tn] : 'velvet';
const SCENE_CSS = { 1: ['ticket'], 2: ['piece1', 'piece2', 'piece3', 'piece4'],
  7: ['paper', 'seal', `card-${THEME}-bg`, `card-${THEME}-frame`, `card-${THEME}-corner`, 't-viaduct'] };
const loaded = {};
const imgDone = img => new Promise(r => { if (img.complete && img.naturalWidth) r(); else { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); } });
function load(n) {
  if (loaded[n]) return loaded[n];
  const jobs = (SCENE_ART[n] || []).map(name => {
    if (name === 'loop') {
      const i = new Image(); i.src = ART + 'loop' + EXT;
      return imgDone(i).then(() => $('win').style.setProperty('--loop', `url("${i.src}")`));
    }
    const img = document.querySelector(`img[data-img="${name}"]`); img.src = ART + name + EXT; return imgDone(img);
  });
  if (SCENE_CSS[n]) jobs.push(Promise.all(SCENE_CSS[n].map(name => { const i = new Image(); i.src = ART + name + EXT; return imgDone(i); }))
    .then(() => document.body.classList.add('a' + n)));
  SLOT_PH.forEach((id, slot) => {
    if (!id || SLOT_SCENE[slot] !== n) return;
    const p = document.querySelector(`.pola[data-slot="${slot}"]`), img = p.querySelector('img');
    img.src = id; p.hidden = false;   // id = the photo URL (Cloudinary, or a local preview photo)
    img.addEventListener('error', () => { p.hidden = true; }, { once: true });   // a deleted photo: hide it, keep the beat
    jobs.push(imgDone(img));
  });
  return (loaded[n] = Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, LOAD_WAIT_MS))]));
}

// ---- stage fit ("cover" in a column ≤ 520 px; positions are % of each painting)
let W, H, SW; const DPR = Math.min(2, devicePixelRatio || 1);
const sc = $('snow'), sx = sc.getContext('2d'), fc = $('fx'), fx = fc.getContext('2d');
function fit() {
  W = innerWidth; H = innerHeight; SW = Math.min(W, 520);
  document.querySelectorAll('.stage').forEach(s => {
    const iw = +s.dataset.w, ih = +s.dataset.h, k = Math.max(SW / iw, H / ih), w = iw * k, h = ih * k;
    s.style.width = w + 'px'; s.style.height = h + 'px';
    s.style.left = (s.dataset.pan ? 0 : (SW - w) / 2) + 'px';
    s.style.top = (H - h) * (s.dataset.ay != null ? +s.dataset.ay : 0.5) + 'px';
    s.style.setProperty('--dx', (SW - w) + 'px');
  });
  for (const c of [sc, fc]) { c.width = W * DPR; c.height = H * DPR; }
  sizeBoard();
}

// ---- snow + particles
const flk = []; for (let i = 0; i < (RM ? 30 : SNOW_FLAKES); i++) flk.push({ x: Math.random(), y: Math.random(), r: Math.random() * 2 + 0.6, s: Math.random() * 0.5 + 0.3 });
let snowOn = true;
function snow(t) {
  sx.setTransform(DPR, 0, 0, DPR, 0, 0); sx.clearRect(0, 0, W, H);
  if (snowOn && !document.hidden) {
    sx.fillStyle = '#fff';
    for (const f of flk) {
      f.y += f.s * f.r / H * 2; f.x += Math.sin(t / 1500 + f.r * 9) * 0.0004;
      if (f.y > 1) { f.y = -0.02; f.x = Math.random(); }
      sx.globalAlpha = 0.3 + f.r / 5; sx.beginPath(); sx.arc(f.x * W, f.y * H, f.r, 0, 7); sx.fill();
    }
  }
  requestAnimationFrame(snow);
}
let parts = [], fxOn = false;
function textPts(txt, size, cy, step) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  let s = size; x.font = `${s}px "Great Vibes"`;
  while (x.measureText(txt).width > SW * 0.86 && s > 20) { s -= 4; x.font = `${s}px "Great Vibes"`; }
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, cy);
  const d = x.getImageData(0, 0, W, H).data, p = [];
  for (let y = 0; y < H; y += step) for (let xx = 0; xx < W; xx += step) if (d[(y * W + xx) * 4 + 3] > 128) p.push([xx, y]);
  return p;
}
function fxLoop() {
  if (!fxOn) { fx.clearRect(0, 0, fc.width, fc.height); return; }
  fx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fx.globalCompositeOperation = 'destination-out'; fx.fillStyle = 'rgba(0,0,0,.3)'; fx.fillRect(0, 0, W, H);
  fx.globalCompositeOperation = 'lighter';
  parts = parts.filter(p => {
    if (p.tx != null) { p.x += (p.tx - p.x) * p.e; p.y += (p.ty - p.y) * p.e; } else { p.vx *= 0.98; p.vy = p.vy * 0.98 + p.g; p.x += p.vx; p.y += p.vy; p.a -= p.d; }
    if (p.a <= 0) return false;
    fx.globalAlpha = Math.min(1, p.a) * (0.65 + 0.35 * Math.sin(performance.now() / 260 + p.ph));
    fx.fillStyle = p.c; fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
    return true;
  });
  requestAnimationFrame(fxLoop);
}
function startFx() { if (fxOn) return; fxOn = true; requestAnimationFrame(fxLoop); }
function stopFx() { fxOn = false; parts = []; }
function sparks(x, y, n = 40, c) { startFx(); for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = Math.random() * 3 + 1; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.05, d: 0.02, a: 1, r: Math.random() * 1.5 + 0.6, c: c || (i % 3 ? '#ffd98a' : '#fff'), ph: i }); } }
const ctr = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function shootStar() { startFx(); const x0 = W * 0.15, y0 = H * 0.12; for (let i = 0; i < 18; i++) setTimeout(() => parts.push({ x: x0 + i * W * 0.03, y: y0 + i * H * 0.008, vx: 0, vy: 0.2, g: 0, d: 0.03, a: 1, r: i === 17 ? 2.5 : 1.4, c: '#fff3c8', ph: 0 }), i * 30); }
function confetti() { startFx(); for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2, s = Math.random() * 7 + 4; parts.push({ x: W / 2, y: H * 0.55, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 0.14, d: 0.007, a: 1, r: Math.random() * 2.4 + 1.2, c: ['#ffd35e', '#fff3c8', '#d6a23b', '#ffffff'][i % 4], ph: i }); } }

// ---- letter pieces
let got = 0;
function setPieces(n) {
  got = n; document.querySelectorAll('#pieces i').forEach((e, i) => e.classList.toggle('on', i < got));
  const p = $('pieces'); p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
}
function piece(n, el) {
  return new Promise(res => {
    const [x, y] = ctr(el); sparks(x, y); chime(); buzz(30); el.classList.remove('on'); el.style.display = 'none';
    document.querySelector('#piece .pp').dataset.n = n + 1;
    $('pn').textContent = `PIECE ${n + 1} OF 4`; fitPiece(PIECES(n)); $('pt').textContent = ''; $('piece').classList.add('on'); type($('pt'), PIECES(n), 30);
    $('piece').onclick = () => { $('piece').onclick = null; $('piece').classList.remove('on'); setPieces(n + 1); tone(N(96), now(), 0.5, 'sine', 0.06); res(); };
  });
}
/** The piece's text at a size that fits inside its paper (the paper keeps its image's shape): measured hidden, full text. */
function fitPiece(txt) {
  const pp = document.querySelector('#piece .pp'), pt = $('pt'); pt.style.fontSize = ''; pt.style.visibility = 'hidden'; pt.textContent = txt;
  let fs = parseFloat(getComputedStyle(pt).fontSize) || 21;
  while (pp.scrollHeight > pp.clientHeight + 1 && fs > 13) { fs -= 1; pt.style.fontSize = fs + 'px'; }
  pt.style.visibility = '';
}
function envTap(el) { return new Promise(r => { el.classList.add('on'); el.onclick = () => { el.onclick = null; r(); }; }); }

// ---- chapters + scenes
async function chapter(n, t, q, next) {
  chip(false);
  $('chN').textContent = n; $('chT').textContent = t; $('chQ').textContent = q; $('chap').classList.add('on');
  tone(N(55), now(), 2.5, 'sine', 0.05);
  const g = gen; await Promise.all([wait(CHAPTER_MS), next ? load(next) : null]);   // the painting is ready when the card lifts
  if (live(g)) $('chap').classList.remove('on');
}
const SC = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']; let cur = 0;
function show(n, label) { $(SC[cur]).classList.remove('on'); cur = n; $(SC[n]).classList.add('on'); $('coach').textContent = label; load(n); load(n + 1); }
const next = b => new Promise(r => { const e = $(b); e.classList.add('on'); e.onclick = () => { e.classList.remove('on'); e.onclick = null; r(); }; });

async function run() {
  // I · PLATFORM
  await chapter('CHAPTER I', 'Platform 25', 'Christmas Eve. One train leaves at midnight.', 1);
  show(1, 'PLATFORM 25'); $('hud').classList.add('on'); $('skip').hidden = false; cam('cam1', 1.35, 0, 8, 0); await wait(80); cam('cam1', 1, 0, 0, 5000);
  await say($('t1'), 'The station is quiet. Almost midnight…', 50);
  hint('h1', 'Tap the station clock'); await tap($('tClock')); hint('h1', ''); chip(true);
  cam('cam1', 2.3, 0, 30, 1600); for (let i = 0; i < 3; i++) bell(now() + i * 1.1); $('clockGlow').style.width = '60%'; await wait(1200);
  await say($('t1'), 'Twelve o\'clock. Right on time.', 45); await wait(1400); cam('cam1', 1, 0, 0, 1800);
  await say($('t1'), 'A ticket was waiting, with your name on it.', 45);
  $('tkTo').textContent = S.to; $('tkFrom').textContent = S.from; $('tk').classList.add('in'); chime(); await wait(900);
  hint('h1', 'Punch your ticket');
  await new Promise(r => { $('punch').onclick = () => { const p = $('punch'); if (p.classList.contains('done')) return; p.classList.add('done'); p.textContent = ''; noise(0.12, 3000, 1500, 0.5); buzz(25); const [x, y] = ctr(p); sparks(x, y, 26); r(); }; });
  hint('h1', ''); await type($('tkSeat'), 'Next to me', 50); await type($('tkDest'), 'Somewhere special', 40); chime(); await say($('t1'), 'All aboard!', 60);
  $('cord').classList.add('on'); hint('h1', 'Pull the whistle cord →');
  await new Promise(r => { $('cord').onclick = () => { const c = $('cord'); c.classList.remove('pull'); void c.offsetWidth; c.classList.add('pull'); $('cord').onclick = null; r(); }; });
  whistle(); buzz([60, 40, 120]); $('bigsteam').classList.add('on'); hint('h1', ''); await wait(1700);
  // II · MEMORY CAR
  await chapter('CHAPTER II', 'The Memory Car', 'Every journey starts somewhere.', 2);
  $('bigsteam').classList.remove('on'); snowOn = false; startChug(); show(2, 'COACH 1'); cam('cam2', 1.5, 0, 22, 0); await wait(80); cam('cam2', 1, 0, 0, 5500);
  await say($('t2'), 'Your compartment, First Class.', 45); await wait(1200);
  await say($('t2'), 'It\'s a little dark in here…', 45); hint('h2', 'Tap the lamp'); await tap($('tLamp')); hint('h2', ''); chip(true);
  $('s2').classList.add('lit'); $('lampGlow').classList.remove('off'); tone(N(79), now(), 1, 'sine', 0.05); await wait(1000);
  await say($('t2'), 'The window is frozen over.', 45); hint('h2', 'Wipe the frost off the window'); await frost();
  chime(); cam('cam2', 1.35, 0, 6, 2200); await say($('t2'), SLOT_PH[0] ? 'Where it all began.' : 'The whole world, rolling by.', 55); await wait(2200); cam('cam2', 1, 0, 0, 1800);
  hint('h2', 'Something is tucked into the seat…'); await envTap($('e1')); hint('h2', ''); await piece(0, $('e1'));
  await next('n2');
  // III · VALLEY
  await load(3);
  show(3, 'OUTSIDE');
  const c3 = $('cam3'), w3 = parseFloat($('s3').querySelector('.stage').style.width);
  c3.style.transitionDuration = '0ms'; c3.style.transform = 'translateX(0)'; await wait(100);
  c3.style.transitionDuration = (RM ? 0 : 10000 * SP) + 'ms'; c3.style.transform = `translateX(${Math.max(SW - w3, SW / 2 - 0.72 * w3)}px)`;
  await say($('t3'), 'Outside, the whole valley was sleeping…', 50); await wait(1500); await say($('t3'), '…except one little village.', 50);
  await wait(2500); hint('h3', 'Tap the village lights');
  const vl = $('vlights'); vl.replaceChildren(...Array.from({ length: 22 }, () => { const i = document.createElement('i'); i.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:${Math.random() * 1.5}s`; return i; }));
  await tap($('tVillage')); hint('h3', ''); vl.classList.add('on'); chime(); const [vx, vy] = ctr($('tVillage')); sparks(vx, vy, 50);
  await say($('t3'), 'Every light down there is a moment with you.', 45); await wait(1200);
  await next('n3');
  // IV · DINING
  await chapter('CHAPTER III', 'The Dining Car', 'A table, set for one special guest.', 4);
  show(4, 'COACH 2'); cam('cam4', 1.7, 0, 30, 0); await wait(80); cam('cam4', 1, 0, 0, 6000);
  await say($('t4'), 'Dinner is served…', 50); await wait(2500);
  await say($('t4'), '…but first, light the candle.', 45); hint('h4', 'Tap the candle'); await tap($('tCandle')); hint('h4', ''); chip(true);
  $('s4').classList.add('lit'); $('cg1').classList.remove('off'); setTimeout(() => $('cg2').classList.remove('off'), 500); noise(0.3, 3000, 800, 0.12); await wait(900);
  await say($('t4'), 'Someone reserved this table.', 45); hint('h4', 'Lift the silver cover'); await tap($('tCloche')); hint('h4', '');
  $('s4').classList.add('open'); $('cloche').classList.add('up'); tone(N(91), now(), 1.4, 'sine', 0.08); tone(N(98), now() + 0.05, 1.2, 'sine', 0.05); await wait(1600); chime();
  cam('cam4', 1.5, 0, -12, 1800); await wait(2400); cam('cam4', 1, 0, 0, 1600);
  await say($('t4'), 'Now, a toast.', 50); hint('h4', 'Raise the glass'); await tap($('tGlass')); hint('h4', ''); clink(); const [gx, gy] = ctr($('tGlass')); sparks(gx, gy, 40);
  await say($('t4'), `To ${S.to}, who makes every table warmer.`, 42); await wait(1200);
  hint('h4', 'A note slipped under the napkin…'); await envTap($('e2')); hint('h4', ''); await piece(1, $('e2'));
  await next('n4');
  // V · TUNNEL
  await chapter('CHAPTER IV', 'The Tunnel', 'Not every part of the year was bright.', 5);
  stopChug(); music('sil'); show(5, 'TUNNEL'); noise(2.5, 120, 60, 0.25, 'lowpass');
  await say($('t5'), 'Even in the dark…', 60); hint('h5', 'Touch and drag to carry the lantern'); await lantern(); chip(true);
  hint('h5', '');
  const echo = $('echo'); echo.replaceChildren(...['you', 'were', 'my', 'lantern.'].map(w => { const s = document.createElement('span'); s.textContent = w; return s; }));
  for (const s of echo.children) { await wait(600); s.classList.add('on'); tone(N(72 + Math.random() * 7 | 0), now(), 1.2, 'sine', 0.04); }
  await wait(800); hint('h5', 'A piece of the letter, glowing in the dark'); await envTap($('e3')); hint('h5', ''); await piece(2, $('e3'));
  $('flash').classList.add('on'); noise(1.5, 300, 2500, 0.12); await wait(250); $('dark').classList.add('gone'); $('ltn').classList.remove('on'); echo.replaceChildren(); $('flash').classList.remove('on');
  await say($('t5'), '…and then, light again.', 55); await next('n5');
  // VI · VIADUCT
  await chapter('CHAPTER V', 'The Viaduct', '2026, seen from very high up.', 6);
  music('jb'); snowOn = true; startChug(); show(6, 'COACH 2026');
  const st6 = $('s6').querySelector('.stage'); st6.classList.remove('go'); void st6.offsetWidth; st6.classList.add('go');
  await say($('t6'), 'Halfway across the sky…', 50); await wait(4000); await say($('t6'), '…the moon came out to see you.', 45); await wait(9000);
  hint('h6', 'Tap the moon and make a wish'); await tap($('moonT')); hint('h6', ''); chip(true); $('moonGlow').style.width = '34%'; shootStar(); chime();
  await say($('t6'), 'Wish granted.', 55); await wait(1200);
  startFx();
  textPts(S.to, Math.min(SW * 0.24, 110), H * 0.74, RM ? 7 : 4).forEach(([x, y]) => parts.push({ x: x + (Math.random() - 0.5) * 40, y: H + 20, tx: x, ty: y, e: 0.015 + Math.random() * 0.03, r: 1.2, a: 1, c: Math.random() < 0.6 ? '#ffd27a' : '#fff6d8', ph: Math.random() * 9 }));
  await say($('t6'), '…and the whole valley lit up your name.', 48); await wait(2500); await next('n6'); stopFx();
  // VII · MAIL CAR
  await chapter('CHAPTER VI', 'The Mail Car', 'Letters for 2027.', 7);
  show(7, 'COACH 2027'); cam('cam7', 1.7, 0, 32, 0); await wait(80); cam('cam7', 1, 0, 0, 6000);
  await say($('t7'), 'Thousands of letters, going everywhere…', 45); await wait(2600);
  await say($('t7'), '…one of them is for you.', 50); hint('h7', 'Open the mail sack'); await tap($('tSack')); hint('h7', ''); chip(true);
  const [sx0, sy0] = ctr($('tSack')); noise(0.6, 900, 300, 0.2);
  for (let i = 0; i < 16; i++) {
    const f = document.createElement('div'); f.className = 'fly'; f.style.left = sx0 - 23 + 'px'; f.style.top = sy0 - 15 + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${(Math.random() - 0.5) * SW}px,${-H * 0.2 - Math.random() * H * 0.5}px) rotate(${(Math.random() - 0.5) * 720}deg)`; f.style.opacity = 0; });
    setTimeout(() => f.remove(), 2600);
  }
  await wait(1400); await say($('t7'), 'Wait… one of them is glowing.', 45); $('gl').classList.add('on'); hint('h7', 'Pull out the glowing letter');
  await new Promise(r => { $('gl').onclick = () => { $('gl').onclick = null; r(); }; }); hint('h7', ''); $('gl').classList.add('out'); noise(0.5, 1500, 600, 0.15); await wait(700);
  const tmp = document.createElement('div'); tmp.className = 'env on'; tmp.dataset.n = '4'; tmp.style.cssText = 'left:50%;top:40%;position:absolute'; $('s7').appendChild(tmp); await piece(3, tmp);
  $('t7').textContent = ''; await assemble();
  // VIII · ARRIVAL
  await arrival(false);
}

// ---- frost (wipe the window)
function frost() {
  return new Promise(done => {
    const fcv = $('frost'), r = fcv.getBoundingClientRect();
    fcv.width = Math.max(10, r.width) * DPR; fcv.height = Math.max(10, r.height) * DPR;
    const c = fcv.getContext('2d', { willReadFrequently: true });
    const g = c.createLinearGradient(0, 0, fcv.width, fcv.height); g.addColorStop(0, 'rgba(214,226,244,.96)'); g.addColorStop(1, 'rgba(178,196,226,.93)');
    c.fillStyle = g; c.fillRect(0, 0, fcv.width, fcv.height);
    for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; c.beginPath(); c.arc(Math.random() * fcv.width, Math.random() * fcv.height, Math.random() * 3 * DPR, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(110,130,170,.8)'; c.font = `${24 * DPR}px "Great Vibes"`; c.textAlign = 'center'; c.fillText('wipe me', fcv.width / 2, fcv.height * 0.55);
    let down = false, chk = 0, cleared = false;
    const check = () => {
      if (cleared || ++chk % 8) return;
      const d = c.getImageData(0, 0, fcv.width, fcv.height).data; let n = 0, t = 0;
      for (let i = 3; i < d.length; i += 400) { t++; if (d[i] < 60) n++; }
      if (n / t > FROST_CLEAR) { cleared = true; fcv.style.transition = 'opacity 1.2s'; fcv.style.opacity = 0; fcv.style.pointerEvents = 'none'; done(); }
    };
    const rub = e => {
      if (!down) return;
      const b = fcv.getBoundingClientRect(), x = (e.clientX - b.left) * fcv.width / b.width, y = (e.clientY - b.top) * fcv.height / b.height;
      c.globalCompositeOperation = 'destination-out';
      const rr = 34 * DPR, rg = c.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, '#000'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
      if (Math.random() < 0.15) noise(0.08, 2500, 1800, 0.04);
      check();
    };
    fcv.onpointerdown = e => { down = true; try { fcv.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ } rub(e); };
    fcv.onpointermove = rub; fcv.onpointerup = fcv.onpointercancel = () => { down = false; };
  });
}
// ---- lantern (carry it through the dark)
function lantern() {
  return new Promise(res => {
    const dk = $('dark'), ln = $('ltn'); let hold = 0, lastT = 0, done = false;
    const lamp = e => {
      const b = dk.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      dk.style.setProperty('--x', x + 'px'); dk.style.setProperty('--y', y + 'px'); dk.style.setProperty('--r', '160px');
      ln.style.left = x + 'px'; ln.style.top = y + 'px'; ln.classList.add('on');
      const t = performance.now(); if (t - lastT < 120) hold += t - lastT; lastT = t;
      if (hold > LANTERN_HOLD_MS && !done) {
        done = true; dk.style.setProperty('--x', '50%'); dk.style.setProperty('--y', '50%'); dk.style.setProperty('--r', '340px');
        dk.style.pointerEvents = 'none'; ln.style.left = '50%'; ln.style.top = '50%'; chime(); res();
      }
    };
    dk.addEventListener('pointerdown', e => { try { dk.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ } lastT = performance.now(); lamp(e); tone(N(76), now(), 0.8, 'sine', 0.04); });
    dk.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') lamp(e); });
  });
}
// ---- the 4 pieces come together, then the wax seal
/** Shrink el's font (px, 1 px steps, bounded) until its content is no taller than maxH. No scrolling anywhere. */
function fitText(el, maxH, start, min = 12) {
  let fs = start; el.style.fontSize = fs + 'px';
  while (el.scrollHeight > maxH + 1 && fs > min) { fs -= 1; el.style.fontSize = fs + 'px'; }
}
function letterInto(el) {
  el.replaceChildren(...LINES.map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
  const sig = document.createElement('div'); sig.className = 'sig'; sig.textContent = '— ' + S.from; el.appendChild(sig);
}
async function assemble() {
  const cx = W / 2, cy = H / 2, fr = [];
  for (let i = 0; i < 4; i++) {
    const f = document.createElement('div'); f.className = 'frag'; f.dataset.n = i + 1;
    f.style.left = (i % 2 ? cx + SW / 2 - 90 : cx - SW / 2 + 20) + 'px'; f.style.top = (i < 2 ? H * 0.2 : H * 0.7) + 'px';
    f.style.transform = `rotate(${(Math.random() - 0.5) * 60}deg)`; document.body.appendChild(f); fr.push(f);
  }
  await wait(60);
  const fw = document.body.classList.contains('a2') ? 84 : 70, fh = document.body.classList.contains('a2') ? 76 : 44;
  fr.forEach((f, i) => { f.style.left = (cx - fw + (i % 2) * fw) + 'px'; f.style.top = (cy - fh + (i >> 1) * fh) + 'px'; f.style.transform = 'none'; });
  tone(N(72), now(), 0.4, 'sine', 0.06); await wait(1100); sparks(cx, cy, 60); chime(); fr.forEach(f => f.remove());
  const full = $('full'); letterInto(full);
  const seal = document.createElement('button'); seal.id = 'seal'; seal.setAttribute('aria-label', 'Seal the letter'); seal.textContent = 'SEAL IT'; full.appendChild(seal);
  fitText(full, innerHeight * 0.87 - 48, 19);   // the whole letter on screen, under the HUD, above the hint
  full.classList.add('on');
  for (const p of full.querySelectorAll('p')) { await wait(1100); p.classList.add('on'); }
  await wait(600); hint('h7', 'Press the wax seal');
  await new Promise(r => { seal.onclick = () => { if (seal.classList.contains('done')) return; seal.classList.add('done'); seal.textContent = (graphemes(S.from)[0] || '').toLocaleUpperCase(); noise(0.2, 500, 150, 0.3, 'lowpass'); buzz(40); r(); }; });
  hint('h7', ''); chime(); await wait(1200);
  const c7 = makeCard('xc7'); $('assemble').appendChild(c7);
  full.classList.add('fold'); c7.classList.add('in'); noise(0.5, 1800, 700, 0.1);
  await wait(1600); c7.classList.add('stamp'); noise(0.2, 500, 150, 0.3, 'lowpass'); buzz(40); chime();
  await next('n7');
}

// ---- the Christmas card: the theme's front (wreath with a picture, MERRY Christmas, for <name>), the letter inside,
//      the wax seal with the sender's initial on its edge
function makeCard(cls) {
  const el = (tag, c, text, parent) => { const e = document.createElement(tag); if (c) e.className = c; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const xc = el('div', 'xc ' + (cls || '')); xc.dataset.theme = THEME;
  const inside = el('div', 'xc-in', null, xc); letterInto(inside);
  const front = el('div', 'xc-front', null, xc);
  el('span', 'xc-bg', null, front); el('span', 'xc-corner', null, front); el('span', 'xc-corner b', null, front);
  const wr = el('span', 'xc-wreath', null, front), pic = el('img', '', null, wr);
  pic.alt = ''; pic.src = SLOT_PH[2] || ART + 't-viaduct' + EXT;   // their photo if there is one, else the Express on the viaduct
  el('span', 'xc-merry', 'MERRY', front); el('span', 'xc-xmas', 'Christmas', front); el('span', 'xc-for', 'for ' + S.to, front);
  el('span', 'xc-seal', (graphemes(S.from)[0] || '').toLocaleUpperCase(), xc);
  return xc;
}
function openCard(c8) {
  c8.classList.add('read');
  const inside = c8.querySelector('.xc-in');
  setTimeout(() => fitText(inside, inside.clientHeight, Math.min(19, parseFloat(getComputedStyle(inside).fontSize) || 16)), RM ? 0 : 950);   // after the card has grown c8.removeAttribute('role'); c8.removeAttribute('tabindex'); c8.removeAttribute('aria-label'); c8.onclick = c8.onkeydown = null;
  const xc = c8.querySelector('.xc'); noise(0.25, 900, 300, 0.25, 'lowpass'); buzz(30);
  setTimeout(() => { xc.classList.add('open'); chime(); }, RM ? 0 : 250);
}

// ---- split-flap on the station's own board (widens from 11 to 16 cells for long names)
const CH = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const up = s => graphemes(s.toLocaleUpperCase());
let NC = BOARD_MIN_CELLS;
function sizeBoard() {
  const b = $('bd'); if (!b || !b.clientWidth) return;
  const w = b.clientWidth, gap = NC > 13 ? 1 : 2;
  b.style.setProperty('--fg', gap + 'px');
  b.style.setProperty('--fw', Math.floor((w * 0.68 - gap * NC) / NC) + 'px');
  b.style.setProperty('--kf', Math.max(7, Math.floor(w * 0.032)) + 'px');
}
async function flapBoard(fast) {
  const rows = [['DESTINATION', up(S.to)], ['FROM', up(S.from)], ['PLATFORM', up('25')], ['STATUS', up('ARRIVED')]];
  NC = Math.min(BOARD_MAX_CELLS, Math.max(BOARD_MIN_CELLS, ...rows.map(r => r[1].length)));
  const B = $('bd');
  B.replaceChildren(...rows.map(([k]) => {
    const r = document.createElement('div'); r.className = 'r';
    const ks = document.createElement('span'); ks.className = 'k'; ks.textContent = k;
    const v = document.createElement('span'); v.className = 'v';
    for (let i = 0; i < NC; i++) { const c = document.createElement('b'); c.textContent = ' '; v.appendChild(c); }
    r.append(ks, v); return r;
  }));
  sizeBoard();
  const rowsEl = [...B.querySelectorAll('.v')], jobs = [];
  rows.forEach(([, v], ri) => {
    const cells = v.slice(0, NC); while (cells.length < NC) cells.push(' ');
    cells.forEach((ch, ci) => {
      const el = rowsEl[ri].children[ci];
      jobs.push((async () => {
        await wait((ri * 450 + ci * 70) * (fast ? 0.35 : 1));
        const n = (fast ? 4 : 8) + Math.random() * (fast ? 4 : 12) | 0;
        for (let i = 0; i < n; i++) { el.textContent = CH[Math.random() * CH.length | 0]; if (i % 2 === 0) tone(1800 + Math.random() * 400, now(), 0.02, 'square', 0.01); await wait(55); }
        el.textContent = ch;
      })());
    });
  });
  await Promise.all(jobs); chime();
}

// ---- VIII · arrival (also where "Skip to the letter" lands, with the whole letter)
async function arrival(skipped) {
  $('skip').hidden = true;
  if (!skipped) await chapter('CHAPTER VII', 'Arrival', 'Destination: you.', 8);
  else await Promise.all([load(2), load(7), load(8)]);
  stopChug(); show(8, 'ARRIVED');
  if (!skipped) { noise(2.2, 4000, 800, 0.12, 'highpass'); $('bigsteam').classList.add('on'); await wait(1300); $('bigsteam').classList.remove('on'); }
  await flapBoard(skipped); await wait(600);
  const photo = !!SLOT_PH[2] && !$('waiting').hidden;
  if (!skipped) await say($('t8'), photo ? 'Look who\'s waiting on the platform…' : 'And someone is waiting on the platform…', 45);
  if (photo) { $('waiting').classList.add('on'); chime(); }
  const c8 = $('xc8'); c8.replaceChildren(makeCard()); $('waiting').classList.add('aside');
  c8.classList.add('in'); chime();
  if (skipped) openCard(c8);
  else {
    await wait(900); $('t8').textContent = ''; hint('h8', 'Tap the card to open it');
    c8.setAttribute('role', 'button'); c8.tabIndex = 0; c8.setAttribute('aria-label', 'Open the card');
    await new Promise(r => { c8.onclick = r; c8.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r(); } }; });
    hint('h8', ''); openCard(c8); await wait(1700);
  }
  confetti();
  $('sheet').classList.add('on');
  if (!PREVIEW) setTimeout(endBanner, 1300);   // once the sheet has risen: below the letter, never in the sender's preview
}

// ---- the sponsored chip (free ride only; /xmas/ads.json express_chapter_chips): one muted "AD · Sponsored" link in the
// same place in every chapter, shown only after the chapter's main tap, hidden when a new chapter starts. Never a reward
// or a gate: nothing waits for it. It steps out of the way (hides) whenever a tap ring, hint, next button, "Skip to the
// letter" or a letter piece comes within 80 px of it.
let chipEl = null, chipWant = false, chipTimer = 0;
function makeChip(href) {
  const a = document.createElement('a'); a.id = 'adchip'; a.className = 'adchip'; a.href = href; a.target = '_blank'; a.rel = 'sponsored noopener';
  a.setAttribute('aria-label', 'Advertisement: sponsored link, opens in a new tab'); a.hidden = true;
  a.innerHTML = '<b>AD</b> · Sponsored <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M4 2h6v6M10 2 3 9" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  document.body.appendChild(a); chipEl = a; if (chipWant) chip(true);
}
function chip(on) {
  chipWant = on; if (!chipEl) return;
  clearInterval(chipTimer);
  if (!on) { chipEl.hidden = true; return; }
  const away = () => {
    const r = chipEl.getBoundingClientRect(), A = { l: r.left - 80, t: r.top - 80, r: r.right + 80, b: r.bottom + 80 };
    const busy = $('piece').classList.contains('on') || $('chap').classList.contains('on');
    const near = busy || [...document.querySelectorAll('.scene.on .tgt.on, .scene.on .env.on, .nextb.on, #skip:not([hidden]), .scene.on .hint, .scene.on .btn, .scene.on #punch, #ltn, .scene.on #cord, .scene.on #frost, .scene.on #dark:not(.gone), .scene.on #gl, #seal, .xc8.in')].some(e => {
      if (e.classList.contains('hint') && !e.textContent.trim()) return false;
      const q = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!q.width || !q.height || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
      return q.left < A.r && q.right > A.l && q.top < A.b && q.bottom > A.t;
    });
    chipEl.classList.toggle('away', near);
  };
  chipEl.hidden = false; away(); chipTimer = setInterval(away, 300);
}
/** ★1 (/xmas/ads.json express_ride_end): one banner below the open letter, in a sandboxed frame; 300x250 if there is room. */
function endBanner() {
  const sh = $('sheet'); if (!sh.classList.contains('on') || $('adEnd')) return;
  const el = document.createElement('div'); el.id = 'adEnd'; el.className = 'ad-slot ad-end'; el.dataset.adSlot = 'express_ride_end'; el.setAttribute('data-ad-sandbox', '');
  const card = $('xc8').getBoundingClientRect(), first = sh.firstElementChild.getBoundingClientRect();
  el.dataset.adSizes = first.top - card.bottom >= 280 ? '300x250,320x50' : '320x50';
  sh.appendChild(el); adSlot(el);
}

function skip() {
  gen++; chip(false);                                    // the running story stops where it is
  $('skip').hidden = true;
  ['piece', 'chap', 'full', 'bigsteam', 'flash', 'ltn'].forEach(id => $(id).classList.remove('on'));
  $('dark').classList.add('gone'); $('echo').replaceChildren();
  document.querySelectorAll('.frag,.fly,.tgt.on,.env.on,.nextb.on').forEach(e => (e.classList.contains('frag') || e.classList.contains('fly') ? e.remove() : e.classList.remove('on')));
  document.querySelectorAll('.hint').forEach(h => { h.textContent = ''; h.style.display = 'none'; });
  stopFx(); stopChug(); music('jb'); snowOn = true; setPieces(4);
  arrival(true);
}

// ---- start
function init() {
  document.querySelectorAll('.to').forEach(e => { e.textContent = S.to; });
  document.querySelectorAll('.from').forEach(e => { e.textContent = S.from; });
  if (!card) { $('s0low').hidden = true; $('s0err').hidden = false; return; }
  document.title = `🎟️ ${S.to}, a ticket on the Christmas Eve Express is waiting for you`;
  const hero = $('heroImg');
  imgDone(hero).then(() => { EXT = /\.avif(\?|$)/.test(hero.currentSrc || '') ? '.avif' : '.webp'; load(1); });
  $('board').onclick = () => { audio(); music('jb'); chime(); $('bars').classList.add('on'); $('board').disabled = true; run(); };
  $('skip').onclick = skip;
  $('re').onclick = () => location.reload();
  // the one labelled sponsored link (site.json); never in the sender's own preview
  const k = $('kiosk'), href = k.dataset.href || '';
  if (!PREVIEW && /^https:\/\/[^\s"'<>{}]+$/.test(href)) {
    k.href = href;
    adConfig().then(c => { k.hidden = !c.on('express_kiosk'); if (c.on('express_chapter_chips')) makeChip(href); });
  }
  if (PREVIEW) {
    const chip = document.createElement('div'); chip.className = 'preview-chip'; chip.textContent = 'Preview: this is what they will see'; document.body.appendChild(chip);
    const mk = $('mk'); mk.textContent = 'Back to my letter ✦'; mk.removeAttribute('href'); mk.setAttribute('role', 'button'); mk.tabIndex = 0;
    mk.onclick = () => (history.length > 1 ? history.back() : location.assign('../'));
  }
}
addEventListener('resize', fit); fit(); requestAnimationFrame(snow); init();
addEventListener('hashchange', () => location.reload());
// test hook (local only): the run's progress
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__express = { get scene() { return cur; }, get pieces() { return got; }, skip,
  // jump to the mail car's fold (debugging the card), localhost only
  async fold(o = {}) { await Promise.all([load(2), load(7)]); show(7, 'COACH 2027'); const full = $('full'); letterInto(full); full.classList.add('on');
    if (o.seal) { const sl = document.createElement('button'); sl.id = 'seal'; sl.className = o.press ? '' : 'done'; sl.textContent = o.press ? 'SEAL IT' : 'C'; full.appendChild(sl); }
    if (o.press) { await new Promise(r => setTimeout(r, 800)); const sl = $('seal'); sl.classList.add('done'); sl.textContent = 'A'; await new Promise(r => setTimeout(r, 1500)); if (o.stop) return 'pressed'; }
    if (o.fx) sparks(W / 2, H / 2, 60);
    if (o.on) full.querySelectorAll('p').forEach(p => p.classList.add('on'));
    await new Promise(r => setTimeout(r, 300)); const c7 = makeCard('xc7'); $('assemble').appendChild(c7); full.classList.add('fold'); c7.classList.add('in');
    await new Promise(r => setTimeout(r, 1600)); c7.classList.add('stamp'); return 'folded'; } };
