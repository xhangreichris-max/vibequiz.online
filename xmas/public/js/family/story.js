// story.js: Family Express ride (/xmas/family/ride/#fx1.…), ported from the approved demo (xmas/tools/ref/family).
// Same story, order, copy, waits and camera moves. Data from the link (codec.js) or, without one, the sample family
// (fictional AI people, labelled SAMPLE). 2–6 passengers + an optional +1 seat; the sealed 2027 ticket at the end.
import { localPrices, priceText } from '../core/prices.js';
import { SP, ART, SEATS, SAMPLE, faceUrl, memUrl, familyUrl } from './config.js';
import { decodeFamily, readPreview } from './codec.js';
import { audio, audioStats, toggleSound, N, now, tone, noise, chime, bell, tick, engrave, scratch, click, creak, paper, step, screech, sizzle, whistle, startChug, stopChug, ambient, music } from './audio.js';
import { view, initFx, setSnow, sparks, shootStar, firework, ctr } from './fx.js';
import { fit, ptScreen, buildQuads, buildOrns, prepare, playOnly, esc } from './scenes.js';

const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const frame = () => new Promise(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); });   // never waits on a stalled rAF   // let the browser paint, then go on
const wait = ms => new Promise(r => setTimeout(r, RM ? Math.min(ms, 300) : ms * SP));
const MOODS = ['#ff8a3a22', '#ff6a8a1c', '#ffd27a22', '#7ab0ff1c', '#c48aff1c', '#7affc81c'];
let F = null;

/* ---------- photos: the link's Cloudinary ids, the sample's files, or a monogram ---------- */

/** A gold monogram for someone without a photo, as a small blob: URL. toBlob encodes off the main thread (Chrome) and the
 *  URL stays short in the DOM (a data: URL of ~60 KB per avatar / ornament / ticket made the lounge and Board slow). */
async function monoBlob(letter, sub, hue) {
  const c = document.createElement('canvas'); c.width = 360; c.height = 432; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(0.6, 0.6);   // a CPU canvas: no GPU read-back before the JPEG   // drawn at 600×720
  const g = x.createRadialGradient(300, 300, 40, 300, 360, 520); g.addColorStop(0, `hsl(${hue},38%,34%)`); g.addColorStop(0.6, `hsl(${hue},40%,16%)`); g.addColorStop(1, '#0a0404'); x.fillStyle = g; x.fillRect(0, 0, 600, 720);
  x.fillStyle = 'rgba(255,230,180,.04)'; for (let i = 0; i < 160; i++) x.fillRect(Math.random() * 600, Math.random() * 720, 2, 2);
  const t = x.createLinearGradient(0, 200, 0, 520); t.addColorStop(0, '#fff0c4'); t.addColorStop(0.5, '#d6a84c'); t.addColorStop(1, '#a8782a'); x.fillStyle = t; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '300px "Great Vibes"'; x.fillText(letter, 300, 340);
  if (sub) { x.font = '700 26px Cinzel'; x.fillStyle = '#e9c46acc'; x.fillText(sub, 300, 600); }
  const b = await new Promise(r => { try { c.toBlob(r, 'image/jpeg', 0.85); } catch (e) { r(null); } });
  return b ? URL.createObjectURL(b) : c.toDataURL('image/jpeg', 0.85);
}
const mono = { m: [], x: '', fam: '' };
/** the monograms this family needs, one at a time (after the fonts, on Board) */
async function buildMonos() {
  for (let i = 0; i < F.m.length; i++) if (!F.m[i].photo) mono.m[i] = await monoBlob(initial(F.m[i].n), F.m[i].n.toUpperCase(), HUES[i % 6]);
  if (hasX() && !F.x.photo) mono.x = await monoBlob(initial(F.x.n), F.x.n.toUpperCase(), 330);
  if (!F.famPhoto) mono.fam = await monoBlob(initial(F.fam), F.fam.toUpperCase(), 20);
}
const HUES = [14, 350, 28, 200, 270, 150];
const initial = s => ([...String(s).replace(/^(the|grandma|grandpa|nana|nan|granny)\s+/i, '')][0] || '♥').toUpperCase();
const photo = i => F.m[i].photo || mono.m[i] || '';
const xPhoto = () => F.x.photo || mono.x;
const famPhoto = () => F.famPhoto || mono.fam;
const memPhoto = i => (F.mem[i] && F.mem[i].photo) || photo(i % F.m.length);
const memCap = i => (F.mem[i] ? F.mem[i].cap : '') || F.m[i % F.m.length].n;
const hasX = () => !!(F.x && F.x.n);

/** the decoded family → the ride's F; local = the preview's photos, already image URLs (no Cloudinary) */
function fromLink(d, local = false) {
  const face = local ? u => u : faceUrl, mem = local ? u => u : memUrl, fam = local ? u => u : familyUrl;
  return { fam: d.fam, from: d.from, letter: d.letter, sample: false,
    m: d.m.map(m => ({ n: m.n, role: m.role, line: m.line, photo: m.photo ? face(m.photo) : null })),
    x: d.x ? { n: d.x.n, line: d.x.line, photo: d.x.photo ? face(d.x.photo) : null } : null,
    famPhoto: d.famPhoto ? fam(d.famPhoto) : null, mem: d.mem.map(x => ({ photo: mem(x.photo), cap: x.cap })) };
}
function sample() {
  return { ...SAMPLE, sample: true, m: SAMPLE.m.map(m => ({ ...m, photo: ART + m.photo })), x: { ...SAMPLE.x, photo: ART + SAMPLE.x.photo },
    famPhoto: ART + SAMPLE.famPhoto, mem: SAMPLE.mem.map(x => ({ photo: ART + x.photo, cap: x.cap })) };
}

/* ---------- small helpers (as in the demo) ---------- */
function toast(t, ms = 2800, top = false) { const e = $('toast'); e.textContent = t; e.classList.toggle('top', top); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); }
async function type(el, txt, ms = 40) { el.textContent = ''; for (const c of txt) { el.textContent += c; await wait(ms); } }
async function say(el, txt, ms) { el.style.transition = 'opacity .5s'; el.style.opacity = 0; await wait(400); el.style.opacity = 1; await type(el, txt, ms); }
const hint = (id, t) => { const e = $(id); e.textContent = t; e.style.display = t ? 'block' : 'none'; };
const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { /* iOS */ } };
/** The safety net: if a step waiting for the reader gets no input for 20 s, a small "Continue" button appears and does
 *  the step for them (the ride must never hang). Any tap or key restarts the 20 s. → a function that switches it off. */
const stats = { board: 0, waited: 0, steps: 0 };   // the reader's reaction time per step (the ride time = total - waited)
function guard(advance) {
  const b = $('cont'); let t = 0, t0 = performance.now(); stats.steps++;
  const arm = e => { if (e && e.target === b) return; if (t0) { stats.waited += performance.now() - t0; t0 = 0; } clearTimeout(t); b.hidden = true; t = setTimeout(() => { b.hidden = false; }, 20000); };
  const off = () => { clearTimeout(t); b.hidden = true; b.onclick = null; removeEventListener('pointerdown', arm, true); removeEventListener('keydown', arm, true); };
  b.onclick = e => { e.stopPropagation(); if (t0) { stats.waited += performance.now() - t0; t0 = 0; } off(); advance(); };
  addEventListener('pointerdown', arm, true); addEventListener('keydown', arm, true); clearTimeout(t); t = setTimeout(() => { b.hidden = false; }, 20000);
  off.again = () => { t0 = performance.now(); };   // a step with several taps: time the next reaction too
  return off;
}
function tap(el) { return new Promise(r => { el.classList.add('on'); const off = guard(() => el.onclick && el.onclick({ stopPropagation() {} })); el.onclick = e => { e.stopPropagation(); off(); el.classList.remove('on'); el.onclick = null; buzz(12); r(); }; }); }
/** press-and-hold (pointer, or Enter / Space on the keyboard); onTick(progress, dt) while held; resolves at 1 */
function hold(el, ring, ms, onTick) {
  return new Promise(r => {
    el.classList.add('on'); let p = 0, down = false, last = 0, raf; const off = guard(() => el.onkeydown && el.onkeydown({ key: 'Enter', preventDefault() {} }));
    const loop = t => { if (!down) return; const dt = last ? t - last : 16; last = t; p = Math.min(1, p + dt / (ms * SP)); if (ring) ring.style.setProperty('--p', p * 100 + '%'); if (onTick) onTick(p, dt); if (p >= 1) { end(); el.classList.remove('on'); if (ring) ring.style.setProperty('--p', '0%'); r(); return; } raf = requestAnimationFrame(loop); };
    const start = e => { e.preventDefault(); if (down) return; down = true; last = 0; audio(); buzz(10); raf = requestAnimationFrame(loop); };
    const stop = () => { down = false; cancelAnimationFrame(raf); };
    const end = () => { stop(); off(); el.removeEventListener('pointerdown', start); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); el.onkeydown = null; };
    el.addEventListener('pointerdown', start); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p = 1; if (onTick) onTick(1, 0); end(); el.classList.remove('on'); r(); } };
  });
}
function cam(id, s, x, y, ms) { const c = $(id); if (ms != null) c.style.transitionDuration = (RM ? 0 : ms * SP) + 'ms'; c.style.transform = `translate(${x || 0}%,${y || 0}%) scale(${s})`; }
const next = b => new Promise(r => { const e = $(b); e.classList.add('on'); const off = guard(() => e.onclick && e.onclick()); e.onclick = () => { off(); e.classList.remove('on'); e.onclick = null; buzz(12); r(); }; });
const flash = async () => { $('flash').classList.add('on'); await wait(160); $('flash').classList.remove('on'); };

/* ---------- chapters / scenes ---------- */
async function chapter(n, t, q) { $('chN').textContent = n; $('chT').textContent = t; $('chQ').textContent = q; $('chap').classList.add('on'); tone(N(55), now(), 2.5, 'sine', 0.05); await wait(2400); $('chap').classList.remove('on'); }
let cur = 's0';
/** show a scene: its still + video now, the next scene's loaded in the background */
function show(id, label, nextId) { prepare(id); $(cur).classList.remove('on'); cur = id; $(id).classList.add('on'); if (label) $('coach').textContent = label; if (nextId) prepare(nextId); playOnly(id, nextId); }
function buildPax() { const all = F.m.map((m, i) => photo(i)); if (hasX()) all.push(xPhoto()); $('pax').innerHTML = all.map((p, i) => `<i id="px${i}" style="background-image:url('${p}')"></i>`).join(''); }
async function engraveText(el, txt) { el.innerHTML = [...txt].map(c => `<span>${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join(''); for (const s of el.children) { s.classList.add('on'); if (s.textContent.trim()) engrave(); await wait(50); } }
async function handwrite(el, txt) { el.innerHTML = [...txt].map(c => `<i>${esc(c)}</i>`).join(''); let k = 0; for (const s of el.children) { s.classList.add('on'); if (k++ % 3 === 0) scratch(); await wait(26); } }
function ticketHTML(m, i, extra) {
  return `<div class="m"><div><div class="k">FIRST CLASS · FAMILY EXPRESS</div><div class="nm">${esc(m.n)}</div></div><div class="h">${extra ? 'WITH LOVE' : esc(F.fam.toUpperCase())}</div><div class="row"><span>${extra ? 'SEAT ♥' : 'COMPARTMENT ' + SEATS[i]}</span><span>24 DEC 2026</span></div></div><div class="stub"><div class="av" style="background-image:url('${extra ? xPhoto() : photo(i)}')"></div><div class="st">DESTINATION<br>2027</div></div>`;
}
const passengers = () => { const a = F.m.map((m, i) => ({ m, i, extra: false })); if (hasX()) a.push({ m: F.x, i: F.m.length, extra: true }); return a; };
const DOOR_LINES = ['Next door. Another name.', 'And this one…', 'One more name on the brass.', 'Another door, another seat.'];

async function member(i, first) {
  const m = F.m[i], lastOne = i === F.m.length - 1;
  show('s2', 'COMPARTMENT ' + SEATS[i], 's3'); $('leaf').classList.remove('open'); $('spill').classList.remove('on'); $('plate').innerHTML = ''; $('c2').textContent = 'COMPARTMENT ' + SEATS[i]; $('t2').textContent = '';
  cam('cam2', 1.25, -4, -4, 0); await wait(60); cam('cam2', 1.4, -8, -6, 2600); await wait(1300);
  await engraveText($('plate'), 'RESERVED · ' + m.n.toUpperCase()); sparks(...ctr($('plate')), 26); chime();
  await say($('t2'), first ? 'This door has a name on it.' : lastOne ? 'Last door. Saved the best for last.' : DOOR_LINES[(i - 1) % DOOR_LINES.length], 32);
  hint('h2', first ? 'Press and hold the handle' : 'Hold the handle');
  await hold($('tD'), $('hD'), first ? 900 : 600, p => { if (p > 0.2 && !$('tD')._c) { $('tD')._c = 1; click(); } }); $('tD')._c = 0; hint('h2', '');
  creak(); buzz(20); $('leaf').classList.add('open'); $('spill').classList.add('on'); cam('cam2', 1.2, 0, 0, 1400); await wait(1700);
  cam('cam2', 2.6, -10, -4, 900); step(); await wait(300); step();
  show('s3', null, 's4'); const px = $('px' + i); if (px) px.classList.add('on');
  $('c3').textContent = m.n.toUpperCase() + (m.role ? ' · ' + m.role.toUpperCase() : ''); $('t3').textContent = ''; $('mood').style.background = MOODS[i % MOODS.length];
  const ph = $('ph3'); ph.classList.remove('on'); ph.parentElement.classList.remove('lit'); ph.style.backgroundImage = `url('${photo(i)}')`; $('cone').classList.remove('on');
  cam('cam3', 1.45, 0, 12, 0); await wait(60); step(); cam('cam3', 1.12, 0, 8, 2600); await wait(900);
  $('cone').classList.add('on'); click(); await wait(500); ph.classList.add('on'); ph.parentElement.classList.add('lit'); const sw = $('sw3'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go'); tone(N(79), now(), 1.8, 'sine', 0.05);
  await wait(500); await say($('t3'), first ? `A first-class seat, reserved for ${m.n}.` : `${m.n}'s seat.`, 30); await wait(first ? 1200 : 700);
  cam('cam3', 1.3, 0, 26, 900); await wait(500);
  show('s4', null, lastOne ? 's5' : 's2'); cam('cam4', 2, 0, -10, 0); $('tgN').textContent = m.n.toUpperCase(); $('tgN').classList.remove('on'); $('tgY').classList.remove('on'); $('tgL').innerHTML = '';
  await wait(60); cam('cam4', 1.55, 0, 6, 2200); await wait(800); $('tgN').classList.add('on'); await wait(300); const tl = m.line || 'Here for every moment of 2026.'; fitTag(tl); await handwrite($('tgL'), tl); $('tgY').classList.add('on'); chime();
  await wait(first ? 1500 : 1000);
}

async function walkCorridor() {
  const c = $('cam5'); let ph = 0, stepAcc = 0, shown = 0; const TH = [0.12, 0.3, 0.48, 0.64];
  for (let i = 0; i < 4; i++) $('q' + i).classList.remove('on');
  c.style.transitionDuration = '0ms'; c.style.transform = 'scale(1)'; hint('h5', 'Hold to walk');   // the walk moves the camera each frame: no CSS transition
  await hold($('tC'), $('hC'), 9000, (p, dt) => {
    ph += dt / 1000 * 7; const s = 1 + p * 1.35, bob = Math.sin(ph) * 0.35, sw = Math.sin(ph / 2) * 0.25; if (!RM) c.style.transform = `translate(${sw}%,${bob}%) scale(${s})`;
    stepAcc += dt; if (stepAcc > 450) { stepAcc = 0; step(); buzz(6); }
    while (shown < 4 && p >= TH[shown]) { const i = shown++; $('q' + i).classList.add('on'); const s2 = $('qs' + i); s2.classList.remove('go'); void s2.offsetWidth; s2.classList.add('go'); tone(N(76 + i * 2), now(), 1.6, 'sine', 0.05); say($('t5'), memCap(i), 30); }
  });
  hint('h5', '');
}
async function pile() {
  const pics = [...F.m.map((m, i) => [photo(i), m.n]), ...F.mem.map((x, i) => [memPhoto(i), '']), [famPhoto(), F.fam]]; if (hasX()) pics.splice(F.m.length, 0, [xPhoto(), F.x.n]);
  $('pile').innerHTML = pics.map(([p, n]) => `<div class="pol"><div style="background-image:url('${p}')"></div><b>${esc(n)}</b></div>`).join('');
  const els = [...$('pile').children];
  for (let i = 0; i < els.length; i++) { const e = els[i], x = 18 + Math.random() * 64, y = 24 + Math.random() * 48, r = (Math.random() - 0.5) * 30; e.style.left = x + '%'; e.style.top = y + '%'; e.style.zIndex = i; await wait(40); e.style.transform = `translate(-50%,-50%) rotate(${r}deg)`; noise(0.12, 1500, 600, 0.05); await wait(170); }
  await wait(500); $('our').classList.add('on'); chime();
}
/** one star per passenger (2–7 with the +1), across the dome's sky, in a gentle zigzag */
const starPts = c => Array.from({ length: c }, (_, k) => [c === 1 ? 530 : Math.round(260 + 540 * k / (c - 1)), k % 2 ? 370 : 480]);
async function constellation() {
  const pas = passengers(), pts = starPts(pas.length);
  $('stars').innerHTML = pts.map(([x, y], i) => `<button class="star show" id="st${i}" style="left:${x / 9.48}%;top:${y / 16.59}%" aria-label="Star for ${esc(pas[i].m.n)}"><b>${esc(pas[i].m.n)}</b></button>`).join('');
  $('sky').innerHTML = pts.slice(1).map(([x, y], i) => `<line id="ln${i}" x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${x}" y2="${y}"/>`).join('');
  await new Promise(done => {
    let left = pts.length, idle; const lit = new Array(pts.length).fill(false);
    const light = i => {
      if (lit[i]) return; lit[i] = true; const s = $('st' + i); s.onclick = null; s.classList.remove('next'); s.classList.add('lit'); sparks(...ctr(s), 24, '#fff3c8'); tone(N([79, 83, 86, 88, 91, 95, 98][i % 7]), now(), 2, 'sine', 0.07); buzz(12);
      for (let k = 0; k < pts.length - 1; k++) if (lit[k] && lit[k + 1]) $('ln' + k).classList.add('on');
      if (pas[i].extra) setTimeout(() => toast('A star for ' + F.x.n + '. Always with us.'), 300);
      clearTimeout(idle); if (--left === 0) { done(); return; } idle = setTimeout(auto, 8000);
    };
    const auto = () => { const i = lit.indexOf(false); if (i >= 0) light(i); };
    let rt0 = performance.now(); for (let i = 0; i < pts.length; i++) { const s = $('st' + i); s.classList.add('next'); s.onclick = () => { stats.waited += performance.now() - rt0; light(i); rt0 = performance.now(); }; }
    idle = setTimeout(auto, 8000);
  });
}

async function run() {
  // I · TICKETS
  await chapter('CHAPTER I', 'First Class', 'Tonight, the whole family travels together.');
  show('s1', 'FIRST CLASS', 's2'); $('hud').classList.add('on'); $('sample').classList.add('inhud');   // the SAMPLE label moves into the HUD row: it must not cover the scene titles $('w2').textContent = F.fam; $('lamp1').style.opacity = 0.82; cam('cam1', 1.35, 0, -6, 0); await wait(80); cam('cam1', 1.12, 0, -3, 4000);
  await say($('t1'), 'A dark compartment. Something on your seat…', 42);
  hint('h1', 'Tap to switch on the light'); await tap($('tL')); hint('h1', ''); click();
  const lp = $('lamp1'); for (const o of [0.2, 0.7, 0.1, 0.5, 0]) { lp.style.opacity = o; await wait(90); }
  await say($('t1'), 'A ticket wallet. With your name on it.', 40);
  hint('h1', 'Open the wallet'); await tap($('tW')); hint('h1', '');
  for (const id of ['w1', 'w2', 'w3']) { const e = $(id); e.style.opacity = 1; e.classList.add('shine'); sparks(...ctr(e), 18); tone(N(id === 'w2' ? 91 : 86), now(), 1.2, 'sine', 0.06); await wait(600); }
  const rise = $('rise'); rise.innerHTML = ''; const pas = passengers();
  pas.forEach(({ m, i, extra }) => { const d = document.createElement('div'); d.className = 'tk' + (extra ? ' extra' : ''); d.innerHTML = ticketHTML(m, i, extra); rise.appendChild(d); });
  await wait(200); const tks = [...rise.children]; paper();
  for (let k = 0; k < tks.length; k++) {
    const n = tks.length, off = (k - (n - 1) / 2); if (pas[k].extra) { await say($('t1'), 'Wait… there is one more ticket.', 38); await wait(300); }
    tks[k].style.transform = `translate(calc(-50% + ${off * 9}%),${-k * 12 - 8}%) rotate(${off * 5}deg)`; tick(); noise(0.2, 3000, 1200, 0.03); await wait(pas[k].extra ? 900 : 420);
  }
  if (hasX()) { sparks(view.W / 2, view.H * 0.35, 40, '#ffb3c0'); chime(); const px = $('px' + F.m.length); if (px) px.classList.add('on'); await say($('t1'), `A seat for ${F.x.n}. There is always room.`, 36); }
  else await say($('t1'), `${F.m.length} seats. All reserved.`, 40);
  await wait(500); whistle(); startChug();
  await next('b1');
  // II · RESERVED
  await chapter('CHAPTER II', 'Reserved for You', 'Every passenger has their own compartment.');
  music('jb');
  for (let i = 0; i < F.m.length; i++) await member(i, i === 0);
  // III · CORRIDOR
  await chapter('CHAPTER III', 'The Memory Corridor', 'Walk slowly. Every frame is a year we lived.');
  show('s5', 'THE CORRIDOR', 's6'); for (let i = 0; i < 4; i++) $('q' + i).style.backgroundImage = `url('${memPhoto(i)}')`; $('t5').textContent = ''; $('our').classList.remove('on'); $('pile').innerHTML = '';
  await wait(500); await walkCorridor();
  await wait(900); await say($('t5'), 'And at the end of the corridor…', 36); await pile();
  await next('b5');
  // IV · LOUNGE
  await chapter('CHAPTER IV', 'The Lounge Car', 'A tree with a place for everyone.');
  show('s6', 'THE LOUNGE CAR', 's7'); ambient('fire'); buildOrnaments(); fit(); $('tw').classList.remove('on'); $('letter').classList.remove('on'); $('lsg').classList.remove('on'); cam('cam6', 1.18, -4, -3, 0); await wait(80); cam('cam6', 1.04, 0, 0, 3000);
  await say($('t6'), 'Six golden ornaments. Still blank…', 40);
  hint('h6', 'Tap each glowing ornament');
  const nPhoto = Math.min(6, F.m.length);
  await new Promise(res => { let left = nPhoto; const off = guard(() => { for (let i = 0; i < nPhoto; i++) { const o = $('o' + i); if (o.onclick) o.onclick(); } }); for (let i = 0; i < nPhoto; i++) { const o = $('o' + i); o.classList.add('ring'); o.onclick = () => { o.onclick = null; o.classList.remove('ring'); o.classList.add('spin', 'lit'); setTimeout(() => sparks(...ctr(o), 30), 450 * SP); tone(N([84, 88, 91, 96, 98, 100][i]), now(), 1.4, 'sine', 0.07); noise(0.5, 5000, 2000, 0.03); buzz(15); if (--left === 0) { off(); res(); } else off.again(); }; } });
  hint('h6', ''); await wait(900); for (let i = nPhoto; i < 6; i++) { const o = $('o' + i); o.classList.add('eng-on'); sparks(...ctr(o), 20); engrave(); await wait(500); }
  sizzle(); $('tw').classList.add('on'); cam('cam6', 1.1, 0, -2, 1600); chime(); await say($('t6'), `The ${F.fam.replace(/^the\s+/i, '')} tree. Complete.`, 38); await wait(900);
  $('t6').textContent = ''; $('letter').classList.add('on'); paper(); await wait(900); await type($('ltx'), F.letter, 30); $('lsg').textContent = '— ' + F.from; $('lsg').classList.add('on');
  await next('b6'); $('letter').classList.remove('on'); ambient(null);
  // V · DOME
  await chapter('CHAPTER V', 'Under the Stars', 'Every one of us has a star tonight.');
  show('s7', 'THE GLASS DOME', 's8'); music('sil'); stopChug(); ambient('wind'); cam('cam7', 1.12, 0, 5, 0); $('dline').textContent = ''; await wait(80); cam('cam7', 1, 0, 0, 4000);
  await say($('t7'), 'Look up. The stars are waiting for names.', 40);
  hint('h7', 'Tap the stars, one by one'); await constellation(); hint('h7', '');
  await wait(600); shootStar(); chime(); $('t7').textContent = ''; await type($('dline'), 'Different stars. One sky. Wherever 2027 takes us, we ride together.', 32);
  await next('b7'); ambient(null);
  // VI · ARRIVAL: braking, steam, the portrait
  await chapter('CHAPTER VI', 'Arrival', 'The last stop is always home.');
  startChug(); music(null); await wait(900); screech(); $('steam').classList.add('on'); const s7 = $('s7'); s7.classList.add('shake'); buzz([60, 40, 60]); await wait(1100); stopChug(); s7.classList.remove('shake');
  show('s8', 'ARRIVALS', 's9'); $('ph8').classList.remove('on'); $('ph8').parentElement.classList.remove('lit'); $('ph8').style.backgroundImage = `url('${famPhoto()}')`; $('plq').style.opacity = 0; $('plq').innerHTML = '';
  cam('cam8', 1.1, 0, -4, 0); await wait(400); $('steam').classList.remove('on'); cam('cam8', 1, 0, 0, 3200); whistle();
  await say($('t8'), 'Someone left a frame on the platform…', 42);
  hint('h8', 'Tap the frame'); await tap($('tP')); hint('h8', '');
  step(); cam('cam8', 1.35, 0, 6, 2200); $('ph8').classList.add('on'); $('ph8').parentElement.classList.add('lit'); const s8 = $('sw8'); s8.classList.remove('go'); void s8.offsetWidth; s8.classList.add('go'); chime();
  await wait(1300); $('plq').style.opacity = 1; await engraveText($('plq'), F.fam.toUpperCase() + ' · CHRISTMAS 2026'); sparks(...ctr($('plq')), 30);
  await say($('t8'), 'Every year, one more memory.', 40); await wait(1500);
  // midnight: hold to count down
  show('s9', 'PLATFORM 1', 's10'); music('jb'); $('big').classList.remove('on'); $('cd').classList.remove('on'); cam('cam9', 1, 0, 0, 0); await wait(400);
  await say($('t9'), 'Ten seconds to midnight…', 44);
  hint('h9', 'Hold the clock to count down'); let shownN = 11;
  await hold($('tK'), $('hK'), 4400, p => { const n = Math.max(1, 10 - Math.floor(p * 10)); if (n !== shownN) { shownN = n; const e = $('cd'); e.textContent = n; e.classList.add('on'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); tick(); tone(N(60 + (10 - n)), now(), 0.25, 'sine', 0.04); buzz(8); } });
  hint('h9', ''); $('cd').classList.remove('on'); $('t9').textContent = '';
  cam('cam9', 1.25, -8, 12, 1800); for (let i = 0; i < 3; i++) bell(now() + i * 0.5);
  await flash(); buzz([30, 40, 30]); $('big').classList.add('on');
  for (let i = 0; i < 7; i++) { firework(view.W * (0.2 + Math.random() * 0.6), view.H * (0.12 + Math.random() * 0.3)); await wait(330); }
  await wait(900); await next('b9');
  // the tickets + the sealed 2027 ticket
  show('s10', 'YOUR TICKETS'); buildFan();
}
function buildOrnaments() {
  const n = Math.min(6, F.m.length), fill = ['2026', '♥', initial(F.fam)];
  const labels = [...F.m.slice(0, n).map(m => m.n), ...fill].slice(0, 6); while (labels.length < 6) labels.push('★');
  buildOrns(labels, F.m.slice(0, n).map((m, i) => photo(i)));
}
async function buildFan() {
  const fan = $('fan'); fan.innerHTML = ''; $('saves').innerHTML = ''; $('seal').classList.remove('on'); const pas = passengers();
  pas.forEach(({ m, i, extra }) => {   // 5+ passengers: short save labels ("⤓ Name"), so they fit in 2 rows
    const d = document.createElement('div'); d.className = 'tk' + (extra ? ' extra' : ''); d.innerHTML = ticketHTML(m, i, extra); d.style.transform = 'translate(-50%,40px)'; fan.appendChild(d);
    const b = document.createElement('button'); b.className = 'save'; b.textContent = pas.length > 4 ? '⤓ ' + m.n.split(' ')[0] : m.n.split(' ')[0] + "'s ticket"; b.setAttribute('aria-label', 'Save ' + m.n + "'s ticket"); b.onclick = () => (F.preview ? toast('Available after you get the pack', 2400, true) : saveTicket(m, i, extra)); $('saves').appendChild(b);
  });
  await wait(200); const n = pas.length; let gap = n > 5 ? 46 : n > 4 ? 60 : 70;
  // the fan + the sealed ticket must fit above "with love" and the buttons (6 + 1 on a short phone did not): tighten the spread
  { const th = fan.lastElementChild.offsetHeight, sh = fan.lastElementChild.offsetWidth / 2.05, top = fan.getBoundingClientRect().top, low = $('s10').querySelector('.low').getBoundingClientRect().top;
    const room = low - top - 14, need = g => th * ((n - 1) * g / 100 + 1) + 12 + sh;
    while (gap > 22 && need(gap) > room) gap -= 2; }
  [...fan.children].forEach((d, k) => { setTimeout(() => { d.style.opacity = 1; d.style.transform = `translate(-50%,${k * gap}%) rotate(${k % 2 ? 2.5 : -2.5}deg)`; tick(); }, k * 240 * SP); });
  await wait(n * 240 + 900); const sl = $('seal'), last = fan.lastElementChild; sl.style.top = `calc(9% + ${last.offsetHeight * ((n - 1) * gap / 100 + 1) + 12}px)`;
  sl.classList.add('on'); chime(); sparks(view.W / 2, view.H * 0.62, 30); toast('One more ticket appeared…', 2000, true);   // above the tickets, never over the save buttons
  sl.onclick = () => { sl.classList.remove('wig'); void sl.offsetWidth; sl.classList.add('wig'); tick(); toast('Sealed until 24 December 2027. See you on board next year.', 2800, true); };
}
function loadImg(src) { return new Promise(r => { if (!src) { r(null); return; } const im = new Image(), t = setTimeout(() => r(null), 8000); im.crossOrigin = 'anonymous'; im.onload = () => { clearTimeout(t); r(im); }; im.onerror = () => { clearTimeout(t); r(null); }; im.src = src; }); }   // never waits forever
/** A 1080×1350 PNG of one passenger's ticket (canvas, as in the demo), saved with a plain download link. */
async function saveTicket(m, i, extra) {
  await document.fonts.ready; const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const bg = x.createRadialGradient(540, 600, 100, 540, 700, 900); bg.addColorStop(0, '#3d0a12'); bg.addColorStop(1, '#0b0204'); x.fillStyle = bg; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = '#e9c46a'; x.textAlign = 'center'; x.font = '700 30px Cinzel'; x.fillText('FAMILY EXPRESS', 540, 150); x.font = '64px "Great Vibes"'; x.fillStyle = '#fbe7b5'; x.fillText('First Class for the Family', 540, 230);
  const cx = 90, cy = 330, cw = 900, ch = 700; for (let k = 5; k >= 1; k--) { x.fillStyle = `rgba(0,0,0,${0.09})`; rr(x, cx - k * 6, cy + 20 - k * 4, cw + k * 12, ch + k * 12, 24 + k * 6); x.fill(); }   // a soft shadow without shadowBlur (a 50 px canvas blur is slow on phones)
  x.save(); const g = x.createLinearGradient(cx, cy, cx + cw, cy + ch); g.addColorStop(0, extra ? '#f7e7ea' : '#fbf3e1'); g.addColorStop(1, extra ? '#e9cdbf' : '#ead7ab'); x.fillStyle = g; rr(x, cx, cy, cw, ch, 24); x.fill(); x.restore();
  x.strokeStyle = '#b48a3c'; x.lineWidth = 3; rr(x, cx + 16, cy + 16, cw - 32, ch - 32, 14); x.stroke();
  x.setLineDash([12, 10]); x.beginPath(); x.moveTo(cx + cw - 260, cy + 30); x.lineTo(cx + cw - 260, cy + ch - 30); x.stroke(); x.setLineDash([]);
  x.textAlign = 'left'; x.fillStyle = '#8a5a20'; x.font = '700 24px Cinzel'; x.fillText(extra ? 'RESERVED WITH LOVE' : 'PASSENGER', cx + 60, cy + 100);
  x.fillStyle = '#3a2412'; let fs = 150; x.font = `${fs}px "Great Vibes"`; while (x.measureText(m.n).width > 560 && fs > 60) { fs -= 8; x.font = `${fs}px "Great Vibes"`; } x.fillText(m.n, cx + 56, cy + 250);
  x.fillStyle = '#6d1121'; x.font = '700 30px Cinzel'; x.fillText(F.fam.toUpperCase().slice(0, 22), cx + 60, cy + 345);
  x.fillStyle = '#4b2c12'; x.font = 'italic 500 34px "Cormorant Garamond"'; wrap(x, '“' + (m.line || 'Here for every moment of 2026.') + '”', cx + 60, cy + 425, 540, 44);
  x.fillStyle = '#8a5a20'; x.font = '700 22px Cinzel'; x.fillText(extra ? 'SEAT' : 'COMPARTMENT', cx + 60, cy + 590); x.fillText('DEPARTS', cx + 300, cy + 590);
  x.fillStyle = '#3a2412'; x.font = '700 40px Cinzel'; x.fillText(extra ? '♥' : SEATS[i], cx + 60, cy + 640); x.font = '700 30px Cinzel'; x.fillText('24 DEC 2026', cx + 300, cy + 638);
  await frame(); const im = await loadImg(extra ? xPhoto() : photo(i)); await frame(); const sx0 = cx + cw - 130, sy0 = cy + 230; x.save(); x.beginPath(); x.arc(sx0, sy0, 95, 0, 7); x.clip(); if (im) { const s = Math.max(190 / im.width, 190 / im.height); x.drawImage(im, sx0 - im.width * s / 2, sy0 - im.height * s / 2, im.width * s, im.height * s); } x.restore(); x.strokeStyle = '#c9a24f'; x.lineWidth = 6; x.beginPath(); x.arc(sx0, sy0, 95, 0, 7); x.stroke();
  x.textAlign = 'center'; x.fillStyle = '#8a5a20'; x.font = '700 22px Cinzel'; x.fillText('DESTINATION', sx0, cy + 420); x.fillStyle = '#6d1121'; x.font = '96px "Great Vibes"'; x.fillText('2027', sx0, cy + 520);
  x.fillStyle = '#e9c46a'; x.font = 'italic 34px "Cormorant Garamond"'; x.fillText('with love, ' + F.from, 540, 1150); x.font = '600 20px Cinzel'; x.fillStyle = '#a8874a'; x.fillText('VIBEQUIZ.ONLINE/XMAS', 540, 1260);
  if (F.sample) { x.fillStyle = '#f1e4c4'; x.font = '700 20px Cinzel'; x.fillText('SAMPLE', 540, 1300); }
  await frame(); const fn = `${m.n}-first-class-ticket.png`.replace(/[^\w.-]+/g, '-');
  c.toBlob(b => { if (!b) { toast('Could not make the picture'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Ticket saved'); }, 'image/png');
}
/** The luggage tag's 2026 line: wrapped inside the tag, and smaller when long, so it never runs off the tag. Sizes the
 *  full line first (hidden), then handwrite() writes it at that size. */
function fitTag(line) {
  const L = $('tgL'), box = L.parentElement, st = $('s4').querySelector('.stage'); if (!st._w) return;
  L.style.visibility = 'hidden'; L.textContent = line; let fs = 1.75;
  for (let k = 0; k < 12; k++) { L.style.fontSize = st._w * fs / 100 + 'px'; if (box.scrollHeight <= box.clientHeight + 1 && L.scrollWidth <= L.clientWidth + 1) break; fs *= 0.9; }
  L.dataset.fs = fs.toFixed(3); L.textContent = ''; L.style.visibility = '';
}
function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function wrap(x, t, a, b, mw, lh) { let line = '', y = b; for (const w of t.split(' ')) { const tt = line ? line + ' ' + w : w; if (x.measureText(tt).width > mw) { x.fillText(line, a, y); line = w; y += lh; } else line = tt; } x.fillText(line, a, y); }

/** The maker's preview: a "PREVIEW · only on this phone" pill all the way, and at the end "Get the Family Pack" back to
 *  the maker's buy box (the maker keeps the family; nothing here can share or save). */
function startPreview() {
  $('pv').hidden = false; $('mkown').hidden = true;   // the preview has its own "Get the Family Pack"
  const g = $('getpack'); g.hidden = false;
  localPrices().then(p => { g.textContent = `Get the Family Pack · ${priceText('family', p)}`; }).catch(() => {});
  g.onclick = () => { try { sessionStorage.setItem('vq-fam-pay', '1'); } catch (e) { /* private mode: the maker opens at the start */ } location.href = '../#make'; };
}

/* ---------- start ---------- */
async function init() {
  initFx(); buildQuads();
  // ?preview=1: the maker's "Preview with my photos" (sessionStorage, only on that phone, never a link); any hash is ignored
  const PV = /[?&]preview=1(&|$)/.test(location.search);
  let pv = null; if (PV) { try { pv = readPreview(JSON.parse(sessionStorage.getItem('vq-fam-preview') || 'null')); } catch (e) { pv = null; } }
  const hash = PV ? '' : location.hash.slice(1), d = hash ? await decodeFamily(hash) : null;
  if ((hash && !d) || (PV && !pv)) {
    if (PV) $('s0err').querySelector('.err').innerHTML = 'This preview only works on the phone that made it, right after the maker. <a href="../#make">Back to the Family Express maker</a>.';
    $('go').hidden = true; $('s0err').hidden = false; document.querySelector('#s0 .low:not(#s0err)').hidden = true; fit(); return;
  }
  F = pv ? { ...fromLink(pv, true), preview: true } : d ? fromLink(d) : sample();
  if (F.preview) startPreview();
  document.querySelectorAll('.fam').forEach(e => { e.textContent = F.fam; }); document.querySelectorAll('.from').forEach(e => { e.textContent = F.from; });
  $('sample').hidden = !F.sample;
  $('note').textContent = F.preview ? `Your preview · only on this phone · sound on 🔊 · about 3 minutes` : F.sample ? 'A sample family (fictional people). Sound on 🔊 · about 3 minutes.' : `from ${F.from} · sound on 🔊 · about 3 minutes`;
  fit(); addEventListener('resize', fit); playOnly('s0');
  $('snd').onclick = () => { const m = toggleSound(); $('snd').textContent = m ? '🔇' : '🔊'; $('snd').setAttribute('aria-label', m ? 'Sound off. Turn the sound on' : 'Sound on. Turn the sound off'); $('snd').setAttribute('aria-pressed', String(m)); };   // ornaments + avatars are built on Board, once the fonts are in
  const first = document.querySelector('#s0 img.bg'); (first.complete ? Promise.resolve() : new Promise(r => first.addEventListener('load', r, { once: true }))).then(() => { prepare('s0'); prepare('s1'); playOnly('s0', 's1'); });
  $('go').onclick = async () => {
    $('go').disabled = true; audio(); buzz(20); stats.board = performance.now();
    await frame();   // the AudioContext start (inside the tap, for iOS) and the rest are separate tasks
    try { await Promise.race([Promise.all([document.fonts.load('300px "Great Vibes"'), document.fonts.load('700 26px Cinzel')]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* fonts later */ }
    await buildMonos(); await frame();
    buildPax(); buildOrnaments(); fit(); await run();
  };
  $('again').onclick = () => location.reload();
}
init();
// test hook (local only)
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__family = { get scene() { return cur; }, get F() { return F; }, stats, audioStats, fitTag, prepare, playOnly, cam, handwrite };
