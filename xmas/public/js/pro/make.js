// make.js: the Pro sender (pro/make.html) for the 3D film card ("The Card That Comes Alive").
// Steps: names → film style → theme → photos (+ one memory line each) → music → 🎙️ voice → message.
// The preview on top shows the film's cover while you edit; "▶ Preview film" plays the 30-second film there (Three.js
// loads only then). Two actions: send the #f1 link on WhatsApp, or make the film as an MP4 (js/film/export.js).
// Photos are read here (createImageBitmap, object URL or FileReader), downscaled to 720 px and brightened; nothing is
// cropped. The preview and the video never upload anything. Only when the link is created (WhatsApp / Copy / QR) and
// the sender agrees, uploads go to Cloudinary (unsigned presets, deleted after 60 days): photos → "ph", the voice
// message → "vo"/"vd", the own song → "mu" {id, s}. Captions ("cp") and the family (Dinner Table) are text in the link.
// Pro is per card (the card id = its seed): all 10 styles, 6 photos, voice message, own song, HD video. Free: the
// Ornament tree style and 3 photos. Family Pack cards also get the Dinner Table style. Paid with Razorpay (pro.js +
// upgrade.js, through the vibequiz-pay Worker; nothing here changes the payment code).

import { encodeFilm, PRO_MAX_MSG, FILM_MAX_CAP, FILM_MAX_CAPS, FILM_MAX_FAM, FILM_MAX_MEMBERS, FILM_MAX_MEMBER } from '../core/payload.js';
import { proUrl, photoUrl } from '../core/site.js';
import { caption, waUrl } from '../sender/share.js';
import { churchPhotos, loadImage, THEME_IDS, DEFAULT_THEME, themesJson } from './themes.js';
import { defaultMessage } from './timeline.js';
import { isProCard, isFamilyCard, saveDraft, proCards } from './pro.js';
import { applyPrices } from '../core/prices.js';
import { CAROLS, carolOf, carolUrl, loadCarol, DEFAULT_CAROL } from '../film/carols.js';
import { upload } from './upload.js';
import { initVoice, initSong } from './proaudio.js';
import { STYLES, FAMILY_STYLE, FREE_STYLE, previewUrl } from '../film/styles.js';
import { createCover } from '../film/cover.js';
import { readImg, enhance } from '../film/photos.js';
// the film engine + Three.js load on "▶ Preview film"; the video code (sheet + exporter + mp4-muxer) on "Make video"
const PHOTOS = { free: 3, pro: 6 };   // also photos per link
const UPLOAD_MAX = 500 * 1024;     // a photo's limit
const STEP = { names: 0, style: 1, theme: 2, photos: 3, music: 4, voice: 5, msg: 6 };

const $ = s => document.getElementById(s);
const ROOT = new URL('../../', import.meta.url);

/** Ready-made messages. 0 = the card's default (not stored in the link). */
const READY = [
  null,
  'Wishing you a peaceful Christmas and a New Year full of good news and answered prayers.',
  'Thinking of you this Christmas. Thank you for every kind word and every shared laugh this year.',
];

/** photos: [{ c: canvas (720 px, brightened), cap: memory line, id }] in film order; bad / reading ones live only in the list UI. */
const st = { theme: DEFAULT_THEME, style: FREE_STYLE, seed: newSeed(), msgPick: 0, photos: [], fam: { name: '', members: ['', '', ''] }, skip: false, music: DEFAULT_CAROL, wantMusic: null };
/** photo canvas / voice blob / song file → Cloudinary short id (only set by an upload at link creation) */
const uploaded = new WeakMap();
let toastT = 0, AC = null, voice = null, song = null, cover = null, film = null, filmState = '', playing = false, phSeq = 0;
/** rows still being read (shown with their status, not yet in st.photos) */
const pending = [];
/** This card is Pro (paid, or one of a Family Pack's cards). */
const isPro = () => isProCard(st.seed);
const isFam = () => isPro() && isFamilyCard(st.seed);
const maxPhotos = () => (isPro() ? PHOTOS.pro : PHOTOS.free);
const styleOk = id => id === FREE_STYLE || (id === FAMILY_STYLE.id ? isFam() : isPro() && STYLES.some(s => s.id === id));

/**
 * Query-param prefill (SEO pages: "Make this card" + the embedded tool): ?to=&from=&msg=&theme=&style=
 * Values are plain text: they go into input values / textContent only, never into HTML.
 */
function prefill() {
  const q = new URLSearchParams(location.search), get = k => (q.get(k) || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  const to = get('to').slice(0, 24), from = get('from').slice(0, 24), msg = get('msg').slice(0, PRO_MAX_MSG);
  const theme = get('theme'), style = get('style');
  if (to) $('to').value = to;
  if (from) $('from').value = from;
  if (THEME_IDS.includes(theme)) st.theme = theme;
  if (style && STYLES.some(s => s.id === style)) st.style = style;   // a Pro style stays locked until paid (see applyPro)
  if (msg) {
    st.msgPick = 'own'; $('msg').value = msg; $('ownBox').hidden = false;
    $('count').textContent = `${msg.length} / ${PRO_MAX_MSG}`;
  }
  return !!(to && msg);
}

function newSeed() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const val = id => $(id).value.replace(/\s+/g, ' ').trim();
const message = () => (st.msgPick === 'own' ? val('msg') : (READY[st.msgPick] || defaultMessage(val('to') || 'Jake')));
const usedStyle = () => (styleOk(st.style) ? st.style : FREE_STYLE);
/** The carol in use: a 👑 track only on a Pro card (else the music box). */
const usedMusic = () => { const c = carolOf(st.music); return c.pro && !isPro() ? DEFAULT_CAROL : c.id; };
/** The music under the film: the own song (Pro) wins, else the chosen carol (null = the synthesised music box). */
const filmMusic = async ownOk => (ownOk && hasSong() ? song.segment() : loadCarol(usedMusic()));
const famData = () => ({ n: st.fam.name.trim(), m: st.fam.members.map(x => x.trim()).filter(Boolean) });

// ---------- what goes into the link ----------
const hasVoice = () => isPro() && !!(voice && voice.blob);
const hasSong = () => isPro() && !!(song && song.file);
const photosUsed = () => st.photos.slice(0, maxPhotos());
/** Uploads the link would carry (photos, voice, song), each { kind, key }. */
function wanted() {
  const L = photosUsed().map(p => ({ kind: 'photo', key: p.c }));
  if (hasVoice()) L.push({ kind: 'voice', key: voice.blob });
  if (hasSong()) L.push({ kind: 'song', key: song.file });
  return L;
}
/** Every wanted upload done (and not skipped) → ids for the link (+ the captions that belong to the photos). */
function ids() {
  if (st.skip) return {};
  const w = wanted();
  if (!w.every(x => uploaded.has(x.key))) return {};
  const o = {}, ph = photosUsed();
  if (ph.length) { o.ph = ph.map(p => uploaded.get(p.c)); o.cp = ph.map(p => p.cap); }
  if (hasVoice()) { o.vo = uploaded.get(voice.blob); o.vd = Math.round(voice.duration * 10) / 10; }
  if (hasSong()) o.mu = { id: uploaded.get(song.file), s: song.start };
  return o;
}
/** Something to upload that is neither uploaded nor skipped: the link needs the consent sheet first. */
const needsUpload = () => !st.skip && wanted().some(x => !uploaded.has(x.key));
const changed = () => { st.skip = false; updateActions(); };
const card = () => ({ st: usedStyle(), t: st.theme, to: val('to') || 'Jake', from: val('from') || 'Emma', msg: st.msgPick === 0 ? '' : message(), s: st.seed, fam: famData(), ms: usedMusic(), ...ids() });
const link = () => proUrl(encodeFilm(card()), { share: true });   // the link to send: always https://vibequiz.online (the preview plays in this page)

function unlockAudio() {   // synchronously inside a tap (iOS)
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
  return AC;
}

// ---------- preview: the cover while editing, the film on "▶ Preview film" ----------
let churchP = null;
/** The film's photos: the sender's, else the church paintings (no captions). */
async function filmPhotos() {
  const mine = photosUsed();
  if (mine.length) return { photos: mine.map(p => p.c), captions: mine.map(p => p.cap) };
  churchP ||= churchPhotos(st.seed, 3).then(files => Promise.all(files.map(f => loadImage(new URL(f, ROOT).href)))).then(a => a.filter(Boolean));
  return { photos: await churchP, captions: [] };
}
async function filmInput() {
  const { photos, captions } = await filmPhotos();
  return { to: val('to') || 'Jake', from: val('from') || 'Emma', msg: message(), style: usedStyle(), theme: st.theme, captions, photos,
    fam: { name: st.fam.name.trim() || 'Family', members: famData().m } };
}
let coverGen = 0;
async function paintCover() {
  if (playing) return;
  const my = ++coverGen, inp = { theme: st.theme, style: st.style, to: val('to') || 'Jake', from: val('from') || 'Emma', msg: message(), photo: (photosUsed()[0] || {}).c };
  cover ||= await createCover($('cv'));
  if (my === coverGen && !playing) await cover.paint(inp);
}
let deb = 0;
/** Something changed: stop a playing preview, repaint the cover (debounced), refresh the link. */
function later() { stopFilm(); updateActions(); clearTimeout(deb); deb = setTimeout(paintCover, 250); }
function caption2() {
  const bits = [photosUsed().length && 'your photos', hasSong() && 'your song', hasVoice() && 'your voice'].filter(Boolean);
  const sty = [...STYLES, FAMILY_STYLE].find(s => s.id === usedStyle());
  $('prevCap').textContent = `${sty ? sty.label : ''}${bits.length ? ' · with ' + bits.join(', ') : ''}`;
}
function stopFilm() {
  if (!playing) return; playing = false;
  if (film) film.stop(); importRetry('../film/sound.js').then(m => m.stopLive()).catch(() => {});
  $('playB').textContent = '▶ Preview film'; if (cover) cover.show();
}
/** import() once more with a fresh URL if the first try failed (a dropped connection: the browser keeps the failure). */
async function importRetry(rel) {
  const u = new URL(rel, import.meta.url).href;
  try { return await import(u); } catch (e) { await new Promise(r => setTimeout(r, 800)); return import(u + '?retry=' + Date.now()); }
}
async function playFilm() {
  if (playing) { stopFilm(); return; }
  const ac = unlockAudio();   // inside the tap
  const b = $('playB'); b.disabled = true; $('fmLoad').hidden = false;
  try {
    stopTrack();
    const [{ createFilm }, snd, inp, music] = await Promise.all([importRetry('../film/engine.js'), importRetry('../film/sound.js'), filmInput(), filmMusic(true)]);
    const key = JSON.stringify({ ...inp, photos: inp.photos.length, ph: photosUsed().map(p => p.id) });
    if (!film) film = await createFilm({ canvas: $('cv'), state: inp });
    else if (key !== filmState) await film.set(inp);
    filmState = key;
    playing = true; b.textContent = '■ Stop';
    film.play({ ended: () => { if (!playing) return; playing = false; b.textContent = '↺ Replay'; } });
    snd.playLive(film.F, { ctx: ac, song: music, voice: hasVoice() ? voice.buffer : null });
  } catch (e) { console.error(e); toast('Could not load the film preview. Check your connection.'); }
  finally { b.disabled = false; $('fmLoad').hidden = true; }
}

function updateActions() { $('waB').href = waUrl(caption(card().to, link())); persist(); caption2(); }
/** A Pro card's settings stay on this phone (continue it / make its video again until 31 Jan). */
function persist() {
  if (!isPro()) return;
  saveDraft(st.seed, { to: $('to').value, from: $('from').value, msgPick: st.msgPick, msg: $('msg').value, theme: st.theme, style: st.style, music: st.music, fam: st.fam, caps: st.photos.map(p => p.cap) });
}

// ---------- 🎵 music: the carol tracks (one preview at a time; a 👑 track opens the upgrade sheet on a free card) ----------
let trackAudio = null, trackPlaying = null, trackTurn = 0;
function stopTrack() {
  if (trackAudio) trackAudio.pause();
  trackPlaying = null; drawTracks();
}
function previewTrack(id) {
  if (trackPlaying === id) { stopTrack(); return; }
  const url = carolUrl(id);
  stopFilm();
  if (!url) {   // the music box has no file: the film preview plays it
    stopTrack(); toast('The music box plays in the film: tap ▶ Preview film'); return;
  }
  trackAudio ||= new Audio();
  trackAudio.src = url; trackAudio.currentTime = 0;
  trackAudio.onended = () => { trackPlaying = null; drawTracks(); };
  const want = ++trackTurn;   // switching tracks cancels the previous play(): only the latest one may report a failure
  trackAudio.play().then(() => { if (want === trackTurn) { trackPlaying = id; drawTracks(); } }).catch(e => {
    if (want !== trackTurn || (e && e.name === 'AbortError')) return;
    trackPlaying = null; drawTracks(); toast('Could not play the preview');
  });
  trackPlaying = id; drawTracks();
}
function pickTrack(id) {
  const c = carolOf(id);
  if (c.pro && !isPro()) { st.wantMusic = id; upgrade(`${c.name} is a 👑 Pro track. Pro unlocks all six carols (and your own song) for this card.`); return; }
  st.music = id; st.wantMusic = null; drawTracks(); drawMusicHint(); later();
}
function drawTracks() {
  const box = $('tracks'); if (!box) return;
  box.textContent = '';
  const pro = isPro(), used = usedMusic();
  for (const c of CAROLS) {
    const locked = c.pro && !pro, on = used === c.id;
    const card = document.createElement('div');
    card.className = 'trk' + (on ? ' on' : '') + (locked ? ' locked' : '');
    const pick = document.createElement('button'); pick.type = 'button'; pick.className = 'trk-pick';
    pick.setAttribute('role', 'radio'); pick.setAttribute('aria-checked', String(on));
    const ic = document.createElement('span'); ic.className = 'trk-ic'; ic.textContent = c.icon; ic.setAttribute('aria-hidden', 'true');
    const nm = document.createElement('b'); nm.textContent = c.short || c.name;
    const nt = document.createElement('small'); nt.textContent = locked ? '👑 Pro' : c.note;
    pick.append(ic, nm, nt);
    pick.addEventListener('click', () => pickTrack(c.id));
    const play = document.createElement('button'); play.type = 'button'; play.className = 'trk-play';
    const playingNow = trackPlaying === c.id;
    play.textContent = playingNow ? '❚❚' : '▶';
    play.setAttribute('aria-label', (playingNow ? 'Pause ' : 'Play a preview of ') + c.name);
    play.addEventListener('click', () => previewTrack(c.id));
    card.append(pick, play);
    box.appendChild(card);
  }
}

// ---------- steps ----------
let stylesShown = false;
function go(i) {
  document.querySelectorAll('#steps button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
  document.querySelectorAll('.panel').forEach((p, k) => { p.hidden = k !== i; });
  if (i !== STEP.music && song) song.stopPreview();
  if (i !== STEP.music && trackPlaying) stopTrack();
  if (i === STEP.style && !stylesShown) { stylesShown = true; document.querySelectorAll('#styles img[data-src]').forEach(im => { im.src = im.dataset.src; im.removeAttribute('data-src'); }); }
  const first = document.querySelector(`.panel[data-panel="${i}"] input, .panel[data-panel="${i}"] button`);
  if (first && matchMedia('(hover: hover)').matches) first.focus({ preventScroll: true });
}

// ---------- film styles ----------
function drawStyles() {
  const box = $('styles'); box.textContent = '';
  const list = [...STYLES, ...(isFam() ? [FAMILY_STYLE] : [])];
  if (!styleOk(st.style)) st.style = FREE_STYLE;
  list.forEach(s => {
    const ok = styleOk(s.id), b = document.createElement('button'); b.type = 'button'; b.dataset.style = s.id;
    b.className = 'fm-st' + (s.id === st.style ? ' on' : '') + (ok ? '' : ' locked'); b.setAttribute('aria-pressed', String(s.id === st.style));
    const im = document.createElement('img'); im.className = 'fm-pv'; im.alt = ''; im.width = 144; im.height = 256; im.decoding = 'async';
    if (stylesShown) im.src = previewUrl(s.id); else im.dataset.src = previewUrl(s.id);
    const t = document.createElement('span'); t.textContent = s.label;
    b.append(im, t);
    if (!ok) { const l = document.createElement('span'); l.className = 'fm-lk'; l.textContent = '🔒 Pro'; b.appendChild(l); b.setAttribute('aria-label', `${s.label} (Pro, locked)`); }
    b.addEventListener('click', () => {
      if (!styleOk(s.id)) { upgrade(`${s.label.replace(/^\S+\s/, '')} is a Pro film style. Pro unlocks all 10 styles for this card.`, s.id); return; }
      st.style = s.id; drawStyles(); drawFamily(); later();
    });
    box.appendChild(b);
  });
  $('styleHint').textContent = isPro() ? `👑 All 10 styles are unlocked for this card.${isFam() ? ' 🍽️ Dinner Table is your Family Pack film.' : ''}` : 'Each style is its own 30-second film. 🎄 Ornament tree is free · 👑 Pro unlocks all 10.';
}
function drawFamily() {
  const show = st.style === FAMILY_STYLE.id && isFam(); $('famBox').hidden = !show; if (!show) return;
  $('famName').value = st.fam.name;
  const box = $('famMembers'); box.textContent = '';
  st.fam.members.forEach((m, i) => {
    const inp = document.createElement('input'); inp.maxLength = FILM_MAX_MEMBER; inp.autocomplete = 'off'; inp.value = m; inp.placeholder = `Name ${i + 1}`; inp.setAttribute('aria-label', `Family member ${i + 1}`);
    inp.addEventListener('input', () => { st.fam.members[i] = inp.value; later(); });
    box.appendChild(inp);
  });
  $('famAdd').hidden = st.fam.members.length >= FILM_MAX_MEMBERS;
}

// ---------- photos: read (robust), downscale to 720 px, brighten; never cropped ----------
function downscale(img) {
  const s = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const orient = c => (c.width > c.height * 1.05 ? 'landscape' : c.height > c.width * 1.05 ? 'portrait' : 'square');
async function addPhotos(files) {
  const room = maxPhotos() - st.photos.length - pending.length;
  const full = () => toast(isPro() ? `Up to ${PHOTOS.pro} photos` : `Up to ${PHOTOS.free} photos free · 👑 Pro: ${PHOTOS.pro}`);
  if (!files.length) { $('phStat').textContent = 'No photo was received. If this page is open inside another app, open it in Chrome or Safari.'; return; }
  if (room <= 0) { full(); return; }
  const list = files.slice(0, room);
  const rows = list.map(f => ({ id: ++phSeq, name: f.name || 'photo', status: '⏳ Reading…', bad: false }));
  pending.push(...rows); drawPhotos();
  $('phStat').textContent = `Reading ${list.length} photo${list.length > 1 ? 's' : ''}…`;
  let ok = 0, bad = 0;
  for (let i = 0; i < list.length; i++) {
    const r = rows[i]; let c = null;
    try { const img = await readImg(list[i]); if (img && img.width) { c = downscale(img); try { c = enhance(c); } catch (e) { /* keep the plain copy */ } } } catch (e) { c = null; }
    pending.splice(pending.indexOf(r), 1);
    if (c) { st.photos.push({ id: r.id, c, cap: '' }); ok++; }
    else { r.bad = true; r.status = `⚠️ Couldn't open “${r.name}”. Please choose a JPG or PNG photo.`; pending.push(r); bad++; }
    drawPhotos();
  }
  $('phStat').textContent = bad ? `${ok} added, ${bad} couldn't be opened.` : `✓ ${ok} photo${ok > 1 ? 's' : ''} added. Add a memory line to each.`;
  if (files.length > room) full();
  st.skip = false; later();
}
const capsTotal = () => st.photos.reduce((a, p) => a + p.cap.length, 0);
function drawCount() { const n = capsTotal(), el = $('capCount'); el.textContent = `${n} / ${FILM_MAX_CAPS}`; el.classList.toggle('over', n >= FILM_MAX_CAPS); }
function thumb(c) {
  const t = document.createElement('canvas'); t.width = t.height = 112; const x = t.getContext('2d'), s = Math.min(112 / c.width, 112 / c.height);   // contain: never cropped
  x.drawImage(c, (112 - c.width * s) / 2, (112 - c.height * s) / 2, c.width * s, c.height * s); return t;
}
function drawPhotos() {
  const box = $('phs'); box.textContent = ''; const max = maxPhotos();
  st.photos.forEach((p, i) => {
    const row = document.createElement('div'); row.className = 'fm-ph'; row.dataset.i = i;
    const h = document.createElement('button'); h.type = 'button'; h.className = 'fm-h'; h.textContent = '⠿'; h.setAttribute('aria-label', `Move photo ${i + 1} (drag, or arrow keys)`);
    const pc = document.createElement('div'); pc.className = 'fm-pc';
    const inp = document.createElement('input'); inp.maxLength = FILM_MAX_CAP; inp.value = p.cap; inp.placeholder = `Memory ${i + 1} (one line, any language)`; inp.setAttribute('aria-label', `Memory line for photo ${i + 1}`); inp.dir = 'auto';
    inp.addEventListener('input', () => {
      if (inp.value.length > FILM_MAX_CAP) inp.value = inp.value.slice(0, FILM_MAX_CAP);   // pasted text too
      const room = FILM_MAX_CAPS - (capsTotal() - p.cap.length);
      if (inp.value.length > room) { inp.value = inp.value.slice(0, Math.max(0, room)); toast(`Memory lines: ${FILM_MAX_CAPS} characters in total`); }
      p.cap = inp.value; drawCount(); later();
    });
    const s = document.createElement('small'); s.textContent = `✓ Ready · ${orient(p.c)}${i >= max ? ' · not in this card (over the limit)' : ''}`;
    pc.append(inp, s);
    const x = document.createElement('button'); x.type = 'button'; x.className = 'fm-x'; x.textContent = '✕'; x.setAttribute('aria-label', `Remove photo ${i + 1}`);
    x.addEventListener('click', () => { st.photos.splice(i, 1); drawPhotos(); st.skip = false; later(); });
    row.append(h, thumb(p.c), pc, x); box.appendChild(row);
    dragRow(row, h, i);
  });
  pending.forEach(r => {
    const row = document.createElement('div'); row.className = 'fm-ph';
    const pc = document.createElement('div'); pc.className = 'fm-pc'; const s = document.createElement('small'); s.textContent = r.status; if (r.bad) s.className = 'bad';
    const n = document.createElement('span'); n.className = 'hint'; n.textContent = r.name; pc.append(n, s); row.append(pc);
    if (r.bad) { const x = document.createElement('button'); x.type = 'button'; x.className = 'fm-x'; x.textContent = '✕'; x.setAttribute('aria-label', 'Dismiss'); x.addEventListener('click', () => { pending.splice(pending.indexOf(r), 1); drawPhotos(); }); row.append(x); }
    box.appendChild(row);
  });
  const full = st.photos.length + pending.filter(r => !r.bad).length >= max;
  $('addPh').classList.toggle('off', full); $('file').disabled = full;
  $('phMax').textContent = `(optional, up to ${max})`;
  drawCount();
}
function move(from, to) {
  if (to < 0 || to >= st.photos.length || to === from) return false;
  const [p] = st.photos.splice(from, 1); st.photos.splice(to, 0, p); return true;
}
/** Drag the ⠿ handle up/down to reorder (mouse + touch); arrow keys on the handle do the same. */
function dragRow(row, h, i) {
  let drag = null;
  h.addEventListener('pointerdown', e => {
    e.preventDefault(); const rows = [...$('phs').querySelectorAll('.fm-ph[data-i]')];
    drag = { id: e.pointerId, y0: e.clientY, mids: rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; }) };
    try { h.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
    row.classList.add('drag');
  });
  h.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.id) row.style.transform = `translateY(${e.clientY - drag.y0}px)`; });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return; const y = drag.mids[i] + (e.clientY - drag.y0); drag = null;
    row.classList.remove('drag'); row.style.transform = '';
    let to = 0; $('phs').querySelectorAll('.fm-ph[data-i]').forEach((r, k) => { if (k !== i) { const b = r.getBoundingClientRect(); if (y > b.top + b.height / 2) to = k < i ? k + 1 : k; } });
    if (to > i) to = Math.min(to, st.photos.length - 1);
    if (move(i, to)) { drawPhotos(); st.skip = false; later(); }
  };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  h.addEventListener('keydown', e => {
    const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (!d) return; e.preventDefault();
    if (move(i, i + d)) { drawPhotos(); st.skip = false; later(); const nh = $('phs').querySelectorAll('.fm-h')[i + d]; if (nh) nh.focus(); }
  });
}

// ---------- uploads (only at link creation, only with consent) ----------
/**
 * The photo as an upload-ready JPEG data: URL, encoded right now with toDataURL (≤ 500 KB of JPEG). It is uploaded as a
 * text field, not a Blob: on low-memory devices Chrome can stall handing a Blob to the network ("UPLOAD_DATA_STREAM_INIT"
 * waits until the 25 s timeout, 3 tries, "The upload did not work"); text goes inline with the form.
 */
function jpeg(canvas) {
  let q = 0.85, s = canvas.toDataURL('image/jpeg', q);   // same quality as the preset (q_85): re-encoding at a matched quality loses the least
  const bytes = u => Math.floor((u.length - u.indexOf(',') - 1) * 3 / 4);
  while (bytes(s) > UPLOAD_MAX && q > 0.45) { q -= 0.1; s = canvas.toDataURL('image/jpeg', q); }
  return Promise.resolve(s.startsWith('data:image/jpeg') ? s : null);
}
async function uploadAll(onProgress) {
  const todo = wanted().filter(x => !uploaded.has(x.key));
  if (todo.some(x => x.kind !== 'photo') && !isPro()) throw new Error('pro');
  for (const x of todo) {
    if (x.kind === 'photo') { x.blob = await jpeg(x.key); x.name = 'photo.jpg'; if (!x.blob) throw new Error('jpeg'); }
    else if (x.kind === 'voice') { x.blob = voice.blob; x.name = voice.name; }
    else { x.blob = song.file; x.name = 'song.' + (song.file.name.split('.').pop() || 'mp3').toLowerCase(); }
  }
  const size = x => (typeof x.blob === 'string' ? x.blob.length : x.blob.size);
  const total = todo.reduce((a, x) => a + size(x), 0) || 1;
  let done = 0;
  for (const x of todo) {
    const id = await upload(x.kind === 'photo' ? 'image' : 'audio', x.blob, x.name, f => onProgress((done + f * size(x)) / total));
    uploaded.set(x.key, id);
    if (x.kind === 'photo') fetch(photoUrl(id), { mode: 'no-cors' }).catch(() => {});   // Cloudinary makes the receiver's size now, not when they open it (first make: ~8 s)
    done += size(x); onProgress(done / total);
  }
}

/** The video sheet, with the film link as it is now (after any uploads). */
async function openVideo() {
  const b = $('videoB'); b.disabled = true;
  try {
    const [{ openVideoSheet }, { lowMemory }] = await Promise.all([importRetry('./videosheet.js'), importRetry('../film/export.js')]);
    openVideoSheet({ to: card().to, link: link(), make: makeVideo, isPro, lowMemory: lowMemory(), houseAds: !FRAMED,
      onUpgrade: () => upgrade('HD video without the watermark is a Pro feature.') });
  } catch (e) { toast('Could not load the video maker. Check your connection.'); }
  finally { b.disabled = false; }
}

/** The consent sheet, shown when WhatsApp / Copy / QR / Make video is tapped with uploads that are not in the link yet. */
function linkSheet(kind) {
  const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
  const ov = el('div', 'vs-ov', null, document.body);
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Your uploads in the link');
  const sh = el('div', 'vs-sheet', null, ov), head = el('div', 'vs-head', null, sh);
  const title = el('h2', '', '', head);
  const x = el('button', 'vs-x', '✕', head); x.type = 'button'; x.setAttribute('aria-label', 'Close');
  const body = el('div', 'vs-body', null, sh);
  let busy = false;
  const close = () => { if (busy) return; ov.remove(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc);
  x.addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  const to = card().to;

  function ask(err) {
    const w = wanted(), n = w.filter(i => i.kind === 'photo').length, v = w.some(i => i.kind === 'voice'), s = w.some(i => i.kind === 'song');
    body.textContent = '';
    if (s && !song.rights) {   // no song upload without the tick
      title.textContent = '🎵 One more thing';
      el('p', 'vs-note', 'To send your own song, tick “I have the right to share this music” in 🎵 Music.', body);
      const g = el('button', 'btn gold', '🎵 Go to Music', body); g.type = 'button';
      g.addEventListener('click', () => { close(); go(STEP.music); $('songBox').hidden = false; setTimeout(() => $('songBox').scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); });
      const no = el('button', 'btn', 'Send without my song', body); no.type = 'button';
      no.addEventListener('click', () => { song.clear(); ask(false); });
      return;
    }
    const names = [n && `photo${n > 1 ? 's' : ''}`, v && 'voice message', s && 'song'].filter(Boolean);
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    const sense = n && (v || s) ? 'see and hear them' : n ? (n > 1 ? 'see them' : 'see it') : (names.length > 1 ? 'hear them' : 'hear it');
    title.textContent = `${n ? '📸' : v ? '🎙️' : '🎵'} Your ${list} in the link`;
    if (err) el('p', 'vs-note', '⚠️ The upload did not work. Check your connection and try again.', body);
    el('p', 'vs-note', `Your ${list} ${names.length > 1 || n > 1 ? 'are' : 'is'} saved for 60 days so ${to} can ${sense}, then deleted.`, body);
    const yes = el('button', 'btn gold', `⬆️ Upload & make the link`, body); yes.type = 'button';
    const no = el('button', 'btn', `Send without my ${names.length > 1 ? 'uploads' : names[0]}`, body); no.type = 'button';
    yes.addEventListener('click', run);
    no.addEventListener('click', () => { st.skip = true; ready('Your link (church paintings and the music box)'); });
  }
  async function run() {
    busy = true; x.disabled = true;
    body.textContent = ''; title.textContent = 'Uploading…';
    const bar = el('div', 'vs-bar', null, body), fill = el('i', '', null, bar), pct = el('div', 'vs-pct', '0%', body);
    try {
      await uploadAll(f => { const p = Math.round(f * 100); fill.style.width = p + '%'; pct.textContent = p + '%'; });
      busy = false; x.disabled = false;
      ready('✓ Everything is in the link');
    } catch (e) {
      busy = false; x.disabled = false; ask(true);
    }
  }
  function ready(msg) {
    updateActions();
    if (kind === 'video') { busy = false; ov.remove(); document.removeEventListener('keydown', esc); openVideo(); return; }   // uploads done: the video's link carries them
    body.textContent = ''; title.textContent = msg;
    const text = caption(card().to, link());
    if (kind === 'wa') {
      const a = el('a', 'btn wa', '💬 Send link on WhatsApp', body); a.href = waUrl(text); a.target = '_blank'; a.rel = 'noopener';
      a.addEventListener('click', () => setTimeout(close, 300));
    } else if (kind === 'qr') {
      const b = el('button', 'btn gold', '🖨️ Download the QR card (5×7)', body); b.type = 'button';
      b.addEventListener('click', async () => { await qrCard(); close(); });
    } else {
      const b = el('button', 'btn gold', '📋 Copy the link', body); b.type = 'button';
      b.addEventListener('click', async () => { await copy(text); close(); });
    }
  }
  ask(false);
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Link + message copied'); } catch (e) { toast(link()); }
}

// ---------- message ----------
function drawMessages() {
  const box = $('msgs'); box.textContent = '';
  const to = val('to') || 'Jake';
  READY.map((m, i) => [i, m || defaultMessage(to)]).concat([['own', '✏️ Write my own']]).forEach(([k, text]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'msg' + (st.msgPick === k ? ' on' : ''); b.textContent = text;
    b.setAttribute('aria-pressed', String(st.msgPick === k));
    b.addEventListener('click', () => { st.msgPick = k; $('ownBox').hidden = k !== 'own'; drawMessages(); if (k === 'own') $('msg').focus(); later(); });
    box.appendChild(b);
  });
}

// ---------- Pro (styles, photos, voice message, own song) ----------
function drawMusicHint() {
  $('musicHint').textContent = hasSong()
    ? '🎵 Your own song plays under the film instead of the carol. Tap ▶ Preview film to hear it.'
    : `🎶 ${carolOf(usedMusic()).name} plays under the film, with sounds for every scene. Tap ▶ on a carol to hear it.`;
}
/** Lock / unlock everything Pro for the current card (called at start and after a purchase / restore). */
function applyPro() {
  const pro = isPro(), fam = isFam();
  $('voiceLock').hidden = pro; $('voiceBox').hidden = !pro;
  $('songChip').textContent = pro ? '🎵 Use my own song 👑' : '🔒 Use my own song 👑';
  if (!pro) { $('songBox').hidden = true; } else $('songLock').hidden = true;
  document.querySelector('#steps [data-k="voice"]').textContent = pro ? '6 🎙️ Voice 👑' : '6 🎙️ Voice 🔒';
  $('proBadge').hidden = !pro; $('proBadge').textContent = fam ? '👑 Pro card · Family Pack' : '👑 Pro card';
  $('qrB').hidden = !fam;
  if (pro && !voice) {
    const getAC = () => unlockAudio();
    voice = initVoice($('voiceBox'), { toast, getAC, onChange: () => { changed(); later(); } });
    song = initSong($('songBox'), { toast, getAC, onChange: () => { changed(); drawMusicHint(); later(); } });
  }
  if (pro && st.wantMusic) { st.music = st.wantMusic; st.wantMusic = null; }
  drawStyles(); drawFamily(); drawPhotos(); drawTracks(); drawMusicHint(); drawContinue();
}

/** The upgrade sheet (Pro ₹49 / Family ₹99 / restore). wantStyle: the locked style that was tapped (selected after paying). */
async function upgrade(why, wantStyle) {
  if (FRAMED) { handOff(why, wantStyle); return; }   // in a page's maker panel: pay on the full maker page (the tested flow)
  let m;
  try { m = await import('./upgrade.js'); } catch (e) { toast('Could not load. Check your connection.'); return; }
  m.openUpgrade({
    card: st.seed, why,
    onUnlocked: () => { if (wantStyle) st.style = wantStyle; applyPro(); later(); },
    onRestored: d => {
      if (d.plan === 'pro' && d.card) adopt(d.card);
      else if (d.plan === 'family' && d.cards && d.cards[String(st.seed)] == null && Object.keys(d.cards).length && !isPro()) adopt(Object.keys(d.cards)[0]);
      applyPro(); later();
    },
  });
}

/** Open a paid card in the editor (its saved settings, if this phone has them). Photos stay on the phone that added them. */
function adopt(cardId) {
  st.seed = Number(cardId) >>> 0; churchP = null;
  const d = (proCards().find(x => x.card === String(cardId)) || {}).draft;
  if (d) {
    $('to').value = d.to || ''; $('from').value = d.from || ''; $('msg').value = d.msg || '';
    st.msgPick = d.msgPick ?? 0; $('ownBox').hidden = st.msgPick !== 'own';
    $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`;
    if (THEME_IDS.includes(d.theme)) st.theme = d.theme;
    if (d.style) st.style = d.style;
    if (CAROLS.some(c => c.id === d.music)) st.music = d.music;
    if (d.fam && Array.isArray(d.fam.members)) st.fam = { name: String(d.fam.name || '').slice(0, FILM_MAX_FAM), members: d.fam.members.map(String).slice(0, FILM_MAX_MEMBERS) };
    document.querySelectorAll('#themes .th').forEach(x => { const on = x.dataset.theme === st.theme; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    drawMessages();
  }
  st.skip = false;
  applyPro();
}

/** "👑 Continue your Pro card for Anna" (paid cards on this phone, not the one open now). */
function drawContinue() {
  const other = proCards().filter(x => x.card !== String(st.seed) && x.draft);
  const b = $('contB');
  b.hidden = !other.length;
  if (other.length) b.textContent = `👑 Continue your Pro card for ${other[0].draft.to || 'your friend'}`.slice(0, 80);
  b.onclick = () => { if (other.length) { adopt(other[0].card); later(); toast('Your Pro card is open'); } };
}

/** Family Pack: a printable 5×7 QR card for this name. */
async function qrCard() {
  try {
    const m = await import('./qrcard.js');
    await m.downloadQrCard({ to: card().to, from: card().from, link: link() });
    toast('QR card saved: print it at 5×7 in');
  } catch (e) { toast(/too long/i.test(String(e && e.message)) ? 'This link is too long for a QR code: shorten the memory lines or the message' : 'Could not make the QR card'); }
}

/** "🎬 Make video": the film as an MP4 (js/film/export.js). The preview's WebGL is released first (one GPU context at a
 *  time on low-memory phones) and made again on the next "▶ Preview film". */
async function makeVideo(tier, { onProgress, signal }) {
  stopFilm();
  if (film) { film.destroy(); film = null; filmState = ''; if (cover) cover.show(); }
  const [{ exportFilm }, inp] = await Promise.all([importRetry('../film/export.js'), filmInput()]);
  const music = await filmMusic(tier !== 'free');
  return exportFilm({ state: inp, tier, onProgress, signal, song: music, voice: hasVoice() && tier !== 'free' ? voice.buffer : null });
}

// ---------- hand-off: maker panel (iframe on a /xmas page) → the full maker page, for any purchase ----------
// Every Pro / Family Pack / restore action inside the panel lands here: the whole card (its id = seed, names, message,
// style, theme, family names, photos as JPEG + their memory lines) is kept in sessionStorage (same tab, nothing
// uploaded), the page closes its panel and opens make.html?handoff=1, which puts it all back and opens the upgrade sheet.
const FRAMED = (() => { try { return window.top !== window.self && window.top.location.origin === location.origin; } catch (e) { return false; } })();
const HANDOFF = 'vq-handoff';
function handOff(why, wantStyle) {
  stopFilm();
  const data = { v: 1, at: Date.now(), seed: st.seed, to: $('to').value, from: $('from').value, msgPick: st.msgPick, msg: $('msg').value,
    theme: st.theme, style: st.style, music: st.music, wantMusic: st.wantMusic, fam: st.fam, why, wantStyle: wantStyle || null, step: currentStep(),
    photos: st.photos.map(p => ({ d: p.c.toDataURL('image/jpeg', 0.9), cap: p.cap })) };
  let url = new URL('../../pro/make.html', import.meta.url).pathname + '?handoff=1';
  try { sessionStorage.setItem(HANDOFF, JSON.stringify(data)); }
  catch (e) {
    try { data.lost = data.photos.length; data.photos = []; sessionStorage.setItem(HANDOFF, JSON.stringify(data)); }
    catch (e2) {   // no storage at all (rare private modes): carry the text in the link; photos stay behind
      const q = new URLSearchParams({ to: data.to, from: data.from, theme: data.theme, style: data.style, upgrade: '1' });
      if (data.msgPick === 'own' && data.msg) q.set('msg', data.msg);
      url = url.replace('?handoff=1', '?' + q);
    }
  }
  toast('Opening the full card maker for the payment…');
  try { parent.postMessage({ vq: 'handoff', url }, location.origin); } catch (e) { /* no parent page */ }
  setTimeout(() => { try { top.location.assign(url); } catch (e) { location.assign(url); } }, 700);   // a page without the panel script
}
const currentStep = () => { const b = document.querySelector('#steps button.on'); return b ? +b.dataset.step : STEP.msg; };

/** make.html?handoff=1: put the card from the panel back (once). Returns { why, wantStyle, step, lost } or null. */
async function restoreHandoff() {
  const q = new URLSearchParams(location.search);
  if (q.get('upgrade') === '1') { history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]upgrade=1/, '').replace(/^&/, '?')); return { why: '' }; }
  if (q.get('handoff') !== '1') return null;
  history.replaceState(history.state, '', location.pathname);   // a reload starts a normal maker
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem(HANDOFF) || 'null'); sessionStorage.removeItem(HANDOFF); } catch (e) { d = null; }
  if (!d || d.v !== 1 || Date.now() - d.at > 30 * 60e3) return null;
  const clean = (v, n) => String(v || '').replace(/[ -<>]/g, '').slice(0, n);
  st.seed = Number(d.seed) >>> 0;
  $('to').value = clean(d.to, 24); $('from').value = clean(d.from, 24); $('msg').value = clean(d.msg, PRO_MAX_MSG);
  st.msgPick = d.msgPick === 'own' || READY[d.msgPick] !== undefined ? d.msgPick : 0;
  $('ownBox').hidden = st.msgPick !== 'own'; $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`;
  if (THEME_IDS.includes(d.theme)) st.theme = d.theme;
  if (STYLES.some(s => s.id === d.style)) st.style = d.style;
  if (CAROLS.some(c => c.id === d.music)) st.music = d.music;
  if (CAROLS.some(c => c.id === d.wantMusic)) st.wantMusic = d.wantMusic;
  if (d.fam && Array.isArray(d.fam.members)) st.fam = { name: clean(d.fam.name, FILM_MAX_FAM), members: d.fam.members.map(x => clean(x, FILM_MAX_MEMBER)).slice(0, FILM_MAX_MEMBERS) };
  $('famName').value = st.fam.name;
  for (const p of (Array.isArray(d.photos) ? d.photos : []).slice(0, PHOTOS.pro)) {
    if (typeof p.d !== 'string' || !p.d.startsWith('data:image/jpeg')) continue;
    try {
      const img = await loadImage(p.d), c = document.createElement('canvas');
      c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; c.getContext('2d').drawImage(img, 0, 0);
      st.photos.push({ id: ++phSeq, c, cap: clean(p.cap, FILM_MAX_CAP) });
    } catch (e) { /* a photo that can't be read back is left out */ }
  }
  return { why: clean(d.why, 200), wantStyle: d.wantStyle, step: d.step, lost: d.lost || 0 };
}
if (FRAMED) document.querySelectorAll('.snd-legal a').forEach(a => { a.target = '_top'; });

async function main() {
  const ready = prefill();
  const ho = await restoreHandoff();
  applyPro();   // first: the 🔒 / Pro state is right before anything loads
  const tj = await themesJson();
  THEME_IDS.forEach(k => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'th' + (k === st.theme ? ' on' : ''); b.dataset.theme = k;
    b.setAttribute('aria-pressed', String(k === st.theme));
    const img = document.createElement('img'); img.src = new URL(`art/themes/${k}/thumb.webp`, ROOT).href; img.alt = ''; img.width = 72; img.height = 128; img.loading = 'lazy';
    const s = document.createElement('span'); s.textContent = tj[k].name;
    b.append(img, s);
    b.addEventListener('click', () => {
      st.theme = k;
      document.querySelectorAll('#themes .th').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      later();
    });
    $('themes').appendChild(b);
  });
  drawMessages();
  if (ready) go(STEP.msg);
  $('songChip').addEventListener('click', () => {
    if (!isPro()) { $('songLock').hidden = false; upgrade('Your own song is a Pro feature.'); return; }
    $('songBox').hidden = !$('songBox').hidden;
  });
  $('voiceUp').addEventListener('click', () => upgrade('A voice message is a Pro feature.'));
  $('songUp').addEventListener('click', () => upgrade('Your own song is a Pro feature.'));
  $('qrB').addEventListener('click', () => { if (needsUpload()) linkSheet('qr'); else qrCard(); });
  $('famName').addEventListener('input', () => { st.fam.name = $('famName').value.slice(0, FILM_MAX_FAM); later(); });
  $('famAdd').addEventListener('click', () => { if (st.fam.members.length < FILM_MAX_MEMBERS) { st.fam.members.push(''); drawFamily(); const ins = $('famMembers').querySelectorAll('input'); if (ins.length) ins[ins.length - 1].focus(); } });

  $('steps').addEventListener('click', e => { const b = e.target.closest('button[data-step]'); if (b) go(+b.dataset.step); });
  document.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => go(+b.closest('.panel').dataset.panel + 1)));
  ['to', 'from'].forEach(id => $(id).addEventListener('input', () => { if (id === 'to') drawMessages(); later(); }));
  $('to').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('from').focus(); } });
  $('from').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(STEP.style); } });
  $('msg').addEventListener('input', () => { $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`; later(); });
  /* the photo input is wrapped in its label (no programmatic .click(): works in in-app browsers too) */
  $('file').addEventListener('change', function () { const f = [...(this.files || [])]; this.value = ''; addPhotos(f); });
  $('playB').addEventListener('click', playFilm);
  $('waB').addEventListener('click', e => {
    if (needsUpload()) { e.preventDefault(); linkSheet('wa'); return; }
    updateActions();
  });
  $('copyB').addEventListener('click', () => {
    if (needsUpload()) { linkSheet('copy'); return; }
    copy(caption(card().to, link()));
  });
  // "Make video": photos / voice / song not in the link yet are uploaded first (the consent sheet, asked once), so the
  // video's share text always carries the full film link with them, whichever button is tapped first
  $('videoB').addEventListener('click', () => { stopFilm(); if (needsUpload()) { linkSheet('video'); return; } openVideo(); });
  updateActions(); paintCover();
  applyPrices();   // the Pro buttons' price: USD outside India (from the Worker), else the ₹ in the HTML
  if (ho) {
    if (ho.step != null && ho.step >= 0 && ho.step <= STEP.msg) go(ho.step);
    if (ho.lost) toast(`Your ${ho.lost} photo${ho.lost > 1 ? 's' : ''} couldn't be carried over. Please add ${ho.lost > 1 ? 'them' : 'it'} again.`);
    upgrade(ho.why, ho.wantStyle);
  }
  try { sessionStorage.removeItem('vq-make-reload'); } catch (e) { /* private mode */ }   // loaded fine: a later failure may reload again
  /* test hooks (no effect on the page) */
  window.__maker = { st, card, link, isPro, filmInput, makeVideo, get playing() { return playing; }, get film() { return film; } };
}

if (/[?&]debug=1/.test(location.search)) import('../film/debug.js').catch(() => {});   // phone-test overlay (fps, memory, errors)
main();
