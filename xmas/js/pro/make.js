// make.js: the Pro sender (pro/make.html). Steps: names → theme → photos → music → 🎙️ voice → message,
// live preview always on top, two actions: send the v3 link on WhatsApp, or make the MP4 video.
// Sender photos are downscaled to 720 px here. The preview and the video never upload anything. Only when the
// link is created (WhatsApp / Copy) and the sender agrees, uploads go to Cloudinary (unsigned presets, deleted
// after 60 days): photos → "ph", the voice message → "vo"/"vd", the own song → "mu" {id, s}.
// Pro is per card (the card id = its seed): HD video, 6 photos, voice message, own song. Paid with Razorpay
// (pro.js + upgrade.js, through the vibequiz-pay Worker). A paid card's settings are kept so it can be continued.

import { encodePro, PRO_MAX_MSG } from '../core/payload.js';
import { proUrl } from '../core/site.js';
import { caption, waUrl } from '../sender/share.js';
import { loadTheme, loadEnvelope, churchPhotos, loadImage, THEME_IDS, DEFAULT_THEME, themesJson } from './themes.js';
import { build, defaultMessage } from './timeline.js';
import { renderSoundtrack, TRACKS, DEFAULT_MUSIC } from './audio.js';
import { createPlayer } from './player.js';
import { loadFonts } from './fonts.js';
import { isProCard, isFamilyCard, saveDraft, proCards } from './pro.js';
import { upload } from './upload.js';
import { initVoice, initSong } from './proaudio.js';
// the video code (sheet + exporter + mp4-muxer, ~95 KB) loads only when "Make video" is tapped
const PHOTOS = { free: 3, pro: 6 };   // same as export.js TIERS; also photos per link
const UPLOAD_MAX = 500 * 1024;     // a photo's limit
const STEP_MSG = 5;

const $ = s => document.getElementById(s);
const ROOT = new URL('../../', import.meta.url);

/** Ready-made messages. 0 = the card's default (not stored in the link). */
const READY = [
  null,
  'Wishing you a peaceful Christmas and a New Year full of good news and answered prayers.',
  'Thinking of you this Christmas. Thank you for every kind word and every shared laugh this year.',
];

const st = { theme: DEFAULT_THEME, music: DEFAULT_MUSIC, seed: newSeed(), msgPick: 0, photos: [], skip: false };
/** photo canvas / voice blob / song file → Cloudinary short id (only set by an upload at link creation) */
const uploaded = new WeakMap();
let player = null, gen = 0, toastT = 0, AC = null, voice = null, song = null;
/** This card is Pro (paid, or one of a Family Pack's cards). */
const isPro = () => isProCard(st.seed);
const maxPhotos = () => (isPro() ? PHOTOS.pro : PHOTOS.free);

/**
 * Query-param prefill (SEO pages: "Make this card" + the embedded tool): ?to=&from=&msg=&theme=&music=
 * Values are plain text: they go into input values / textContent only, never into HTML.
 */
function prefill() {
  const q = new URLSearchParams(location.search), get = k => (q.get(k) || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  const to = get('to').slice(0, 24), from = get('from').slice(0, 24), msg = get('msg').slice(0, PRO_MAX_MSG);
  const theme = get('theme'), music = get('music');
  if (to) $('to').value = to;
  if (from) $('from').value = from;
  if (THEME_IDS.includes(theme)) st.theme = theme;
  if (Object.prototype.hasOwnProperty.call(TRACKS, music)) st.music = music;
  if (msg) {
    st.msgPick = 'own'; $('msg').value = msg; $('ownBox').hidden = false;
    $('count').textContent = `${msg.length} / ${PRO_MAX_MSG}`;
  }
  // straight to the step that still needs something: names first, else the message
  return !!(to && msg);
}

function newSeed() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const val = id => $(id).value.replace(/\s+/g, ' ').trim();
const message = () => (st.msgPick === 'own' ? val('msg') : (READY[st.msgPick] || ''));

// ---------- what goes into the link ----------
const hasVoice = () => isPro() && !!(voice && voice.blob);
const hasSong = () => isPro() && !!(song && song.file);
/** Uploads the link would carry (photos, voice, song), each { kind, key, blob, name }. */
function wanted() {
  const L = st.photos.slice(0, maxPhotos()).map(c => ({ kind: 'photo', key: c }));
  if (hasVoice()) L.push({ kind: 'voice', key: voice.blob });
  if (hasSong()) L.push({ kind: 'song', key: song.file });
  return L;
}
/** Every wanted upload done (and not skipped) → ids for the link. */
function ids() {
  if (st.skip) return {};
  const w = wanted();
  if (!w.every(x => uploaded.has(x.key))) return {};
  const o = {}, ph = w.filter(x => x.kind === 'photo').map(x => uploaded.get(x.key));
  if (ph.length) o.ph = ph;
  if (hasVoice()) { o.vo = uploaded.get(voice.blob); o.vd = Math.round(voice.duration * 10) / 10; }
  if (hasSong()) o.mu = { id: uploaded.get(song.file), s: song.start };
  return o;
}
/** Something to upload that is neither uploaded nor skipped: the link needs the consent sheet first. */
const needsUpload = () => !st.skip && wanted().some(x => !uploaded.has(x.key));
const changed = () => { st.skip = false; updateActions(); };
const card = () => ({ t: st.theme, to: val('to') || 'Jake', from: val('from') || 'Emma', msg: message(), m: st.music, s: st.seed, ...ids() });
const link = () => proUrl(encodePro(card()));

function unlockAudio() {   // synchronously inside a tap (iOS)
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
  return AC;
}

/**
 * The card for the preview / the video. Photo reel: the sender's photos if any, else the church paintings.
 * Pro audio (voice message, own song window) comes from the phone directly (no download).
 * lazy: only the first church painting is awaited; the others fill in later (the reel needs them ~8 s in).
 */
async function makeT(c, nPhotos, { lazy = false, onPhoto } = {}) {
  const [theme, env, files] = await Promise.all([loadTheme(c.t), loadEnvelope(), st.photos.length ? null : churchPhotos(c.s, nPhotos)]);
  let photos;
  if (st.photos.length) photos = st.photos.slice(0, nPhotos);
  else if (lazy) photos = [await loadImage(new URL(files[0], ROOT).href), ...files.slice(1).map(() => null)];
  else photos = await Promise.all(files.map(f => loadImage(new URL(f, ROOT).href)));
  await loadFonts([c.to, c.from, c.msg]);
  const vbuf = hasVoice() ? voice.buffer : null;
  const T = build({ theme, env, to: c.to, from: c.from, msg: c.msg, photos, seed: c.s, voiceDur: vbuf ? vbuf.duration : 0 });
  T.audio = { voice: vbuf, song: hasSong() ? song.segment() : null };
  if (lazy && files) files.slice(1).forEach((f, i) => loadImage(new URL(f, ROOT).href).then(img => { T.photos[i + 1] = img; onPhoto && onPhoto(); }));
  return T;
}

/** Rebuild the preview (silent unless withSound, which must come from a tap). */
async function preview(withSound = false) {
  const my = ++gen, c = card();
  updateActions();
  const T = await makeT(c, maxPhotos(), { lazy: true, onPhoto: () => player && player.redraw() });
  if (my !== gen) return;   // a newer change came in while loading
  if (player) player.destroy();
  let sound = null;
  player = createPlayer($('cv'), T, {
    interactive: false,
    audioContext: withSound ? AC : null,
    soundtrack: withSound ? () => (sound ||= renderSoundtrack(T, 44100, { music: c.m })) : null,
  });
  player.start();
  const bits = [st.photos.length && 'your photos', hasSong() && 'your song', hasVoice() && 'your voice'].filter(Boolean);
  $('prevCap').textContent = bits.length ? `Live preview with ${bits.join(', ')}` : 'Live preview';
}
let deb = 0;
const later = () => { clearTimeout(deb); deb = setTimeout(() => preview(false), 400); };

function updateActions() { $('waB').href = waUrl(caption(card().to, link())); persist(); }
/** A Pro card's settings stay on this phone (continue it / make its video again until 31 Jan). */
function persist() {
  if (!isPro()) return;
  saveDraft(st.seed, { to: $('to').value, from: $('from').value, msgPick: st.msgPick, msg: $('msg').value, theme: st.theme, music: st.music });
}

// ---------- steps ----------
function go(i) {
  document.querySelectorAll('#steps button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
  document.querySelectorAll('.panel').forEach((p, k) => { p.hidden = k !== i; });
  if (i !== 3 && song) song.stopPreview();
  const first = document.querySelector(`.panel[data-panel="${i}"] input, .panel[data-panel="${i}"] button`);
  if (first && matchMedia('(hover: hover)').matches) first.focus({ preventScroll: true });
}

// ---------- photos (downscaled to 720 px, kept in memory only) ----------
function downscale(img) {
  const s = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
async function addPhotos(files) {
  const room = maxPhotos() - st.photos.length;
  const full = () => toast(isPro() ? `Up to ${PHOTOS.pro} photos` : `Up to ${PHOTOS.free} photos free · 👑 Pro: ${PHOTOS.pro}`);
  if (room <= 0) { full(); return; }
  const list = files.filter(f => f.type.startsWith('image/')).slice(0, room);
  for (const f of list) {
    const u = URL.createObjectURL(f);
    try { const img = await loadImage(u); if (img) st.photos.push(downscale(img)); }
    finally { URL.revokeObjectURL(u); }
  }
  if (files.length > room) full();
  st.skip = false;
  drawPhotos(); preview(false);
}
function drawPhotos() {
  const box = $('phs'); box.textContent = '';
  st.photos.forEach((c, i) => {
    const w = document.createElement('div'); w.className = 'ph';
    const t = document.createElement('canvas'); t.width = t.height = 96;
    const s = Math.max(96 / c.width, 96 / c.height);
    t.getContext('2d').drawImage(c, (96 - c.width * s) / 2, (96 - c.height * s) / 2, c.width * s, c.height * s);
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', `Remove photo ${i + 1}`);
    x.addEventListener('click', () => { st.photos.splice(i, 1); drawPhotos(); preview(false); });
    w.append(t, x); box.appendChild(w);
  });
  $('addPh').disabled = st.photos.length >= maxPhotos();
  $('phMax').textContent = `(optional, up to ${maxPhotos()})`;
}

// ---------- uploads (only at link creation, only with consent) ----------
function jpeg(canvas) {
  return new Promise(res => {
    const tryQ = q => canvas.toBlob(b => (b && b.size > UPLOAD_MAX && q > 0.45 ? tryQ(q - 0.1) : res(b)), 'image/jpeg', q);
    tryQ(0.85);   // same quality as the preset (q_85): re-encoding at a matched quality loses the least
  });
}
async function uploadAll(onProgress) {
  const todo = wanted().filter(x => !uploaded.has(x.key));
  if (todo.some(x => x.kind !== 'photo') && !isPro()) throw new Error('pro');
  for (const x of todo) {
    if (x.kind === 'photo') { x.blob = await jpeg(x.key); x.name = 'photo.jpg'; if (!x.blob) throw new Error('jpeg'); }
    else if (x.kind === 'voice') { x.blob = voice.blob; x.name = voice.name; }
    else { x.blob = song.file; x.name = 'song.' + (song.file.name.split('.').pop() || 'mp3').toLowerCase(); }
  }
  const total = todo.reduce((a, x) => a + x.blob.size, 0) || 1;
  let done = 0;
  for (const x of todo) {
    const id = await upload(x.kind === 'photo' ? 'image' : 'audio', x.blob, x.name, f => onProgress((done + f * x.blob.size) / total));
    uploaded.set(x.key, id);
    done += x.blob.size; onProgress(done / total);
  }
}

/** The consent sheet, shown when WhatsApp / Copy is tapped with uploads that are not in the link yet. */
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
      g.addEventListener('click', () => { close(); go(3); $('songBox').hidden = false; setTimeout(() => $('songBox').scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); });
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
    no.addEventListener('click', () => { st.skip = true; ready('Your link (church paintings and the carol)'); });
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
    b.addEventListener('click', () => { st.msgPick = k; $('ownBox').hidden = k !== 'own'; drawMessages(); if (k === 'own') $('msg').focus(); preview(false); });
    box.appendChild(b);
  });
}

// ---------- Pro audio (voice message + own song) ----------
function drawMusicHint() {
  $('musicHint').textContent = hasSong()
    ? `Your song plays. If it can’t load, ${TRACKS[st.music].label.replace(/^\S+\s/, '')} (selected above) plays instead.`
    : 'Tap ▶ 🔊 on the preview to hear it.';
}
/** Lock / unlock everything Pro for the current card (called at start and after a purchase / restore). */
function applyPro() {
  const pro = isPro(), fam = pro && isFamilyCard(st.seed);
  $('voiceLock').hidden = pro; $('voiceBox').hidden = !pro;
  $('songChip').textContent = pro ? '🎵 Use my own song 👑' : '🔒 Use my own song 👑';
  if (!pro) { $('songBox').hidden = true; } else $('songLock').hidden = true;
  document.querySelector('#steps [data-step="4"]').textContent = pro ? '5 🎙️ Voice 👑' : '5 🎙️ Voice 🔒';
  $('proBadge').hidden = !pro; $('proBadge').textContent = fam ? '👑 Pro card · Family Pack' : '👑 Pro card';
  $('qrB').hidden = !fam;
  if (pro && !voice) {
    const getAC = () => unlockAudio();
    voice = initVoice($('voiceBox'), { toast, getAC, onChange: () => { changed(); preview(false); } });
    song = initSong($('songBox'), { toast, getAC, onChange: () => { changed(); drawMusicHint(); later(); } });
  }
  drawPhotos(); drawMusicHint(); drawContinue();
}

/** The upgrade sheet (Pro ₹49 / Family ₹99 / restore). */
async function upgrade(why) {
  let m;
  try { m = await import('./upgrade.js'); } catch (e) { toast('Could not load. Check your connection.'); return; }
  m.openUpgrade({
    card: st.seed, why,
    onUnlocked: () => { applyPro(); updateActions(); preview(false); },
    onRestored: d => {
      if (d.plan === 'pro' && d.card) adopt(d.card);
      else if (d.plan === 'family' && d.cards && d.cards[String(st.seed)] == null && Object.keys(d.cards).length && !isPro()) adopt(Object.keys(d.cards)[0]);
      applyPro(); updateActions(); preview(false);
    },
  });
}

/** Open a paid card in the editor (its saved settings, if this phone has them). */
function adopt(cardId) {
  st.seed = Number(cardId) >>> 0;
  const d = (proCards().find(x => x.card === String(cardId)) || {}).draft;
  if (d) {
    $('to').value = d.to || ''; $('from').value = d.from || ''; $('msg').value = d.msg || '';
    st.msgPick = d.msgPick ?? 0; $('ownBox').hidden = st.msgPick !== 'own';
    $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`;
    if (THEME_IDS.includes(d.theme)) st.theme = d.theme;
    if (Object.prototype.hasOwnProperty.call(TRACKS, d.music)) st.music = d.music;
    document.querySelectorAll('#themes .th').forEach(x => { const on = x.dataset.theme === st.theme; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    document.querySelectorAll('#music .chip').forEach(x => x.classList.toggle('on', x.dataset.music === st.music));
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
  b.onclick = () => { if (other.length) { adopt(other[0].card); updateActions(); preview(false); toast('Your Pro card is open'); } };
}

/** Family Pack: a printable 5×7 QR card for this name. */
async function qrCard() {
  try {
    const m = await import('./qrcard.js');
    await m.downloadQrCard({ to: card().to, from: card().from, link: link() });
    toast('QR card saved: print it at 5×7 in');
  } catch (e) { toast('Could not make the QR card'); }
}

async function main() {
  const ready = prefill();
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
      preview(false);
    });
    $('themes').appendChild(b);
  });
  Object.entries(TRACKS).forEach(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (k === st.music ? ' on' : ''); b.textContent = v.label; b.dataset.music = k;
    b.addEventListener('click', () => { st.music = k; document.querySelectorAll('#music .chip').forEach(x => x.classList.toggle('on', x === b)); drawMusicHint(); updateActions(); });
    $('music').appendChild(b);
  });
  drawMessages(); drawPhotos();
  if (ready) go(STEP_MSG);
  $('songChip').addEventListener('click', () => {
    if (!isPro()) { $('songLock').hidden = false; upgrade('Your own song is a Pro feature.'); return; }
    $('songBox').hidden = !$('songBox').hidden;
  });
  $('voiceUp').addEventListener('click', () => upgrade('A voice message is a Pro feature.'));
  $('songUp').addEventListener('click', () => upgrade('Your own song is a Pro feature.'));
  $('qrB').addEventListener('click', () => { if (needsUpload()) linkSheet('qr'); else qrCard(); });

  $('steps').addEventListener('click', e => { const b = e.target.closest('button[data-step]'); if (b) go(+b.dataset.step); });
  document.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => go(+b.closest('.panel').dataset.panel + 1)));
  ['to', 'from'].forEach(id => $(id).addEventListener('input', () => { if (id === 'to') drawMessages(); later(); }));
  $('to').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('from').focus(); } });
  $('from').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(1); } });
  $('msg').addEventListener('input', () => { $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`; later(); });
  $('addPh').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', function () { const f = [...this.files]; this.value = ''; if (f.length) addPhotos(f); });
  $('playB').addEventListener('click', () => { unlockAudio(); preview(true); });
  $('waB').addEventListener('click', e => {
    if (needsUpload()) { e.preventDefault(); linkSheet('wa'); return; }
    updateActions();
  });
  $('copyB').addEventListener('click', () => {
    if (needsUpload()) { linkSheet('copy'); return; }
    copy(caption(card().to, link()));
  });
  $('videoB').addEventListener('click', async () => {
    const c = card(), b = $('videoB');
    b.disabled = true;
    try {
      const { openVideoSheet } = await import('./videosheet.js');
      openVideoSheet({ to: c.to, music: c.m, link: link(), makeT: tier => makeT(c, PHOTOS[tier] || PHOTOS.free),
        isPro, onUpgrade: () => upgrade('HD 720p video without the watermark is a Pro feature.') });
    } catch (e) { toast('Could not load the video maker. Check your connection.'); }
    finally { b.disabled = false; }
  });
  preview(false);
}

main();
