// maker.js: /newyear/make/ (5 steps with a live preview) → making screen → share screen.
// Opens with ?card=<id>&rel=<relation>&reveal=<mode> from the gallery, or #d1.<draft> from "Send one back".
// The photo is uploaded only on "Create my card" (Cloudinary, /xmas upload.js, unchanged); the card goes in the link.
import { $, esc, toast, copyText, track } from './ui.js';
import { loadCards, asset, applyTheme } from './cards.js';
import { Card } from './card.js';
import { TEMPLATES, RELATIONS, REL_NAME, MUSIC, MODES, WRAPS, RIBBON_SETS, FABRICS, FABRIC_FOR, FABRIC_NOTE, FABRIC_THUMB, shareText, SHARP_PX, SCENE_SHARP_PX } from './data.js';
import { pickFabric } from './payload.js';
import { dragTo } from './photo.js';
import { decode, receiverUrl, MAX_MSG } from './payload.js';
import * as A from './audio.js';
import { upload } from '/xmas/js/pro/upload.js';
import { mount, chips } from './ads.js';

const cards = await loadCards();
const qs = new URLSearchParams(location.search);
const draft = decode(location.hash, 'd1');
const byId = id => cards.find(c => c.id === id);
const cfg = { card: cards[0] && cards[0].id, who: 'one', to: '', from: '', rel: 'Friend', tpl: 0, note: TEMPLATES.Friend[0], photo: '', mode: 'ribbon', midnight: false, ribbon: 'satin', fabric: 'sunrise', music: 'auld', layout: 'full', zoom: 1, px: 0, py: 0, caption: '' };
if (byId(qs.get('card'))) cfg.card = qs.get('card');
// ?rel=friend|love|mom|dad|funny|everyone|… (Pinterest links): any case; picks that relation and its first template
const relQ = String(qs.get('rel') || '').toLowerCase(), relHit = RELATIONS.find(r => r.toLowerCase() === relQ);
if (relHit) cfg.rel = relHit;
if (relQ === 'everyone') cfg.who = 'all';
// the wrapping: the card's default (cards.json wrap) until the sender picks one; ?reveal= from the gallery wins
let wrapPicked = false;
const cardWrap = id => { const w = (byId(id) || {}).wrap || {}; Object.assign(cfg, { mode: w.reveal || 'ribbon', ribbon: w.ribbon || 'satin', fabric: w.fabric || pickFabric(w.reveal) }); };
cardWrap(cfg.card);
const rq = qs.get('reveal');
if (rq === 'midnight') { cfg.midnight = true; wrapPicked = true; }
else if (rq === 'loom') { Object.assign(cfg, { mode: 'ribbon', ribbon: 'loom' }); wrapPicked = true; }
else if (WRAPS.includes(rq)) { cfg.mode = rq; cfg.fabric = pickFabric(rq); wrapPicked = true; }
if (draft) Object.assign(cfg, { card: byId(draft.card) ? draft.card : cfg.card, who: draft.who, to: draft.to, from: draft.from, rel: draft.rel === 'Everyone' ? 'Friend' : draft.rel, mode: draft.mode, midnight: draft.midnight, ribbon: draft.ribbon, fabric: draft.fabric, music: draft.music });
if (draft) wrapPicked = true;
if (cfg.who === 'all') cfg.rel = 'Everyone';
cfg.note = TEMPLATES[cfg.rel][0];
if (draft) history.replaceState(null, '', location.pathname);
let photoData = '';                                     // the chosen photo as a data: URL (uploaded on Create)

const prev = Card($('prevStage'), { live: true, preview: true, onHint: () => toast('Pull the ribbon, hold it, or tap once more') });
let step = draft ? 1 : 0;
const view = () => ({ ...cfg, to: cfg.who === 'all' ? '' : (cfg.to || 'Their name'), from: cfg.from || 'You' });
function render() {
  const card = byId(cfg.card); if (!card) return;
  applyTheme(card);
  prev.set(view(), card, photoData);
  prev.card.classList.toggle('editph', step === 3 && !!photoData);
  if (step < 4) prev.showOpen(); else prev.reset();
}

/* step 0: cards */
$('thumbs').innerHTML = cards.map(c => `<button type="button" role="option" data-id="${esc(c.id)}" aria-label="${esc(c.name)}"><img src="${esc(asset(c.thumb))}" alt="" loading="lazy" width="270" height="480"><span>${esc(c.name)}</span></button>`).join('');
const markThumb = () => [...$('thumbs').children].forEach(b => { const on = b.dataset.id === cfg.card; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
$('thumbs').onclick = e => { const b = e.target.closest('button'); if (!b) return; cfg.card = b.dataset.id; if (!wrapPicked) { cardWrap(cfg.card); drawOpts(); } markThumb(); markLayout(); render(); };
markThumb();
const sel = $('thumbs').querySelector('.on'); if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });

/* step 1: who */
$('rel').innerHTML = RELATIONS.map(r => `<button type="button" class="chip" data-r="${r}">${REL_NAME[r]}</button>`).join('');
const markRel = () => [...$('rel').children].forEach(b => b.classList.toggle('on', b.dataset.r === cfg.rel));
const markWho = () => { [...$('who').children].forEach(b => b.classList.toggle('on', b.dataset.w === cfg.who)); $('oneBox').hidden = cfg.who === 'all'; $('allBox').hidden = cfg.who !== 'all'; };
const setTemplates = () => { cfg.tpl = 0; cfg.note = TEMPLATES[cfg.rel][0]; $('note').value = cfg.note; drawTpls(); };
$('rel').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; cfg.rel = b.dataset.r; markRel(); setTemplates(); render(); };
$('who').onclick = e => {
  const b = e.target.closest('.chip'); if (!b || b.dataset.w === cfg.who) return;
  cfg.who = b.dataset.w;
  if (cfg.who === 'all') { cfg.prevRel = cfg.rel; cfg.rel = 'Everyone'; cfg.midnight = false; } else cfg.rel = cfg.prevRel || 'Friend';
  markWho(); markRel(); setTemplates(); drawOpts(); render();
};
$('to').value = cfg.to; $('from').value = cfg.from; $('from2').value = cfg.from;
$('to').oninput = e => { cfg.to = e.target.value.trim(); render(); };
$('from').oninput = e => { cfg.from = e.target.value.trim(); $('from2').value = cfg.from; render(); };
$('from2').oninput = e => { cfg.from = e.target.value.trim(); $('from').value = cfg.from; render(); };

/* step 2: message */
function drawTpls() { $('tpls').innerHTML = TEMPLATES[cfg.rel].map((t, i) => `<button type="button" data-i="${i}" class="${i === cfg.tpl ? 'on' : ''}">${esc(t)}</button>`).join(''); count(); }
const count = () => { $('count').textContent = `${$('note').value.length} / ${MAX_MSG}`; };
$('tpls').onclick = e => { const b = e.target.closest('button'); if (!b) return; cfg.tpl = +b.dataset.i; cfg.note = TEMPLATES[cfg.rel][cfg.tpl]; $('note').value = cfg.note; drawTpls(); render(); };
$('note').oninput = e => { cfg.note = e.target.value; count(); render(); };

/* step 3: photo (downscaled on the phone before anything is uploaded) + its layout, caption, zoom and position */
const slowNet = () => { const c = navigator.connection; return !!c && (!!c.saveData || /(^|-)2g$/.test(c.effectiveType || '')); };
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    // the card loads the photo at 600 px (photoUrl w_600): 900 px at JPEG 0.8 keeps it sharp at half the bytes of 1200 px;
    // on a 2g / slow-2g connection or with Save-Data on, 700 px at 0.72
    const [px, q] = slowNet() ? [700, 0.72] : [900, 0.8];
    img.onload = () => { const k = Math.min(1, px / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res({ data: c.toDataURL('image/jpeg', q), w: img.width }); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); }; img.src = url;
  });
}
let layoutPicked = false;                                  // the sender chose a layout chip: keep it
const isScene = id => (byId(id) || {}).kind === 'scene';
// a realistic scene card offers (and starts with) the Scene photo; other cards never show it
function sceneLayout() {
  const sc = isScene(cfg.card); $('layout').querySelector('[data-l="scene"]').hidden = !sc;
  if (sc && cfg.layout === 'full' && !layoutPicked) cfg.layout = 'scene'; else if (!sc && cfg.layout === 'scene') cfg.layout = 'full';
}
const markLayout = () => {
  sceneLayout();
  [...$('layout').children].forEach(b => b.classList.toggle('on', b.dataset.l === cfg.layout));
  $('capBox').hidden = cfg.layout !== 'polaroid'; $('phOpts').hidden = !photoData; $('zoom').value = cfg.zoom;
};
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const r = await shrink(f); photoData = r.data; $('pv').src = photoData;
    const sc = isScene(cfg.card), soft = r.w < (sc ? SCENE_SHARP_PX : SHARP_PX);   // too soft for Full / Scene photo: Arch, with a note
    Object.assign(cfg, { layout: soft ? 'arch' : sc ? 'scene' : 'full', zoom: 1, px: 0, py: 0 }); layoutPicked = false;
    $('sharpNote').hidden = !soft; markLayout(); render();
  } catch (err) { toast("That photo couldn't be read. Try another one."); }
  e.target.value = '';
};
$('nophoto').onclick = () => { photoData = ''; $('pv').removeAttribute('src'); $('sharpNote').hidden = true; markLayout(); render(); };
$('layout').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; layoutPicked = true; Object.assign(cfg, { layout: b.dataset.l, zoom: 1, px: 0, py: 0 }); markLayout(); render(); };
$('cap').oninput = e => { cfg.caption = e.target.value.slice(0, 24); render(); };
$('zoom').oninput = e => { cfg.zoom = +e.target.value; prev.setPhoto({ zoom: cfg.zoom }); };
// drag (one finger / mouse) and pinch (two fingers) the photo inside its frame, on the preview card
{
  const pts = new Map(); let start = null;
  const frameImg = () => { const f = prev.frame && prev.frame(); return f ? [f, f.querySelector('img')] : []; };
  prev.el.addEventListener('pointerdown', e => {
    const [f, img] = frameImg(); if (step !== 3 || !photoData || !f || !f.contains(e.target) || !img.naturalWidth) return;
    e.preventDefault(); try { prev.el.setPointerCapture(e.pointerId); } catch (_) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = { pos: { zoom: cfg.zoom, px: cfg.px, py: cfg.py }, pts: new Map([...pts].map(([k, v]) => [k, { ...v }])) };
  });
  prev.el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !start) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [f, img] = frameImg(); if (!f) return;
    const ids = [...pts.keys()];
    if (ids.length >= 2 && start.pts.size >= 2) {
      const d = m => Math.hypot(m.get(ids[0]).x - m.get(ids[1]).x, m.get(ids[0]).y - m.get(ids[1]).y);
      const d0 = start.pts.get(ids[0]) && start.pts.get(ids[1]) ? d(start.pts) : 0;
      if (d0) cfg.zoom = Math.max(1, Math.min(3, start.pos.zoom * d(pts) / d0));
    } else {
      const p0 = start.pts.get(e.pointerId); if (!p0) return;
      Object.assign(cfg, dragTo(start.pos, e.clientX - p0.x, e.clientY - p0.y, f.offsetWidth, f.offsetHeight, img.naturalWidth, img.naturalHeight));
      cfg.zoom = start.pos.zoom;
    }
    prev.setPhoto({ zoom: cfg.zoom, px: cfg.px, py: cfg.py }); $('zoom').value = cfg.zoom;
  });
  const up = e => { pts.delete(e.pointerId); start = pts.size ? { pos: { zoom: cfg.zoom, px: cfg.px, py: cfg.py }, pts: new Map([...pts].map(([k, v]) => [k, { ...v }])) } : null; };
  prev.el.addEventListener('pointerup', up); prev.el.addEventListener('pointercancel', up);
  prev.el.addEventListener('wheel', e => { if (step !== 3 || !photoData) return; e.preventDefault(); cfg.zoom = Math.max(1, Math.min(3, cfg.zoom * (e.deltaY < 0 ? 1.06 : 0.94))); prev.setPhoto({ zoom: cfg.zoom }); $('zoom').value = cfg.zoom; }, { passive: false });
}

/* step 4: reveal + music */
function drawOpts() {
  // Ribbon · Cloth bundle · Curtain · Gold foil are the wrapping; Midnight locks any of them until 1 Jan, 00:00
  $('opts').innerHTML = MODES.map(m => {
    const isMid = m.id === 'midnight', off = isMid && cfg.who === 'all', on = isMid ? cfg.midnight : m.id === cfg.mode;
    return `<button type="button" data-m="${m.id}" class="${on ? 'on' : ''}" aria-pressed="${on}"${off ? ' disabled title="Midnight is for one person"' : ''}><svg viewBox="0 0 28 28" aria-hidden="true">${m.ic}</svg><b>${m.name}</b>${isMid && on ? 'On · ' + m.d : m.d}</button>`;
  }).join('');
  const sub = cfg.mode === 'ribbon' ? ['ribbon', RIBBON_SETS] : (cfg.mode === 'bundle' || cfg.mode === 'curtain') ? ['fabric', Object.fromEntries(FABRIC_FOR[cfg.mode].map(k => [k, FABRICS[k]]))] : null;
  $('subopts').hidden = !sub;
  if (sub) {
    $('subL').textContent = sub[0] === 'ribbon' ? 'Ribbon' : 'Fabric';
    $('subopts').querySelector('.chips').innerHTML = Object.entries(sub[1]).map(([k, n]) => `<button type="button" class="chip${cfg[sub[0]] === k ? ' on' : ''}${FABRIC_NOTE[k] ? ' sub2' : ''}" data-k="${sub[0]}" data-v="${k}" aria-pressed="${cfg[sub[0]] === k}">${sub[0] === 'fabric' && FABRIC_THUMB[k] ? `<img class="cth" src="${FABRIC_THUMB[k]}" alt="" width="20" height="32">` : ''}<span>${n}${sub[0] === 'fabric' && FABRIC_NOTE[k] ? `<small>${FABRIC_NOTE[k]}</small>` : ''}</span></button>`).join('');
  }
}
$('opts').onclick = e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.m === 'midnight') cfg.midnight = !cfg.midnight;
  else { cfg.mode = b.dataset.m; if (cfg.mode === 'bundle' || cfg.mode === 'curtain') cfg.fabric = pickFabric(cfg.mode); }   // Cloth bundle → Raivat Heritage first
  wrapPicked = true; drawOpts(); render();
};
$('subopts').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; cfg[b.dataset.k] = b.dataset.v; wrapPicked = true; drawOpts(); render(); };
function drawMus() {
  const p = A.playing();
  $('mus').innerHTML = MUSIC.map(m => `<div class="${m.id === cfg.music ? 'on' : ''}"><button type="button" class="pick" data-m="${m.id}">${esc(m.name)}<small>${esc(m.d)}</small></button>${m.id === 'none' ? '' : `<button type="button" class="play" data-p="${m.id}" aria-label="Preview ${esc(m.name)}">${p === m.id ? '❚❚' : '▶'}</button>`}</div>`).join('');
}
$('mus').onclick = e => {
  const p = e.target.closest('.play'), k = e.target.closest('.pick');
  if (k) { cfg.music = k.dataset.m; if (cfg.music === 'none') A.stopMusic(); }
  if (p) { A.ensure(); const id = p.dataset.p; if (A.playing() === id) A.stopMusic(); else { A.setSound(true); A.playMusic(id); cfg.music = id; } }
  drawMus();
};

/* steps */
function go(s) {
  step = Math.max(0, Math.min(4, s));
  document.querySelectorAll('.step').forEach(x => x.classList.toggle('on', +x.dataset.s === step));
  [...$('steps').children].forEach((x, i) => x.classList.toggle('on', i <= step));
  $('back').style.visibility = step ? 'visible' : 'hidden';
  $('next').textContent = step === 4 ? 'Create my card' : 'Next';
  if (step !== 4) A.stopMusic(), drawMus();
  render();
}
$('back').onclick = () => go(step - 1);
$('next').onclick = () => {
  if (step < 4) {
    if (step === 1 && cfg.who === 'one' && !cfg.to) { $('to').focus(); return toast('Add their name first'); }
    if (step === 1 && !cfg.from) { (cfg.who === 'all' ? $('from2') : $('from')).focus(); return toast('Add your name first'); }
    return go(step + 1);
  }
  if (cfg.who === 'one' && !cfg.to) { go(1); return toast('Add their name first'); }
  if (!cfg.from) { go(1); return toast('Add your name first'); }
  A.stopMusic(); make();
};
const show = v => { document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === v)); scrollTo(0, 0); };

/* making → share */
let teaser = null, link = '';
async function make() {
  show('vMaking'); mount(document.querySelector('[data-ad-slot="ny-making"]'));
  const msgs = ['Wrapping your card…', 'Tying the ribbon…', 'Adding a little gold…'];
  let p = 0, up = 0, done = !photoData, failed = false, since = Date.now();
  const ring = $('ring'), txt = $('mkTxt');
  const iv = setInterval(() => {
    if (failed) return;
    p = Math.min(done ? 100 : 92, p + 3); ring.style.setProperty('--p', p + '%');
    // after ~10 s on the photo, say why it is taking long (a slow connection), so the screen never looks frozen
    txt.textContent = photoData && !done ? `${Date.now() - since > 10000 ? 'Slow connection, still uploading your photo…' : 'Adding your photo…'} ${Math.round(up * 100)}%` : msgs[Math.min(2, Math.floor(p / 34))];
  }, 80);
  let photo = '';
  if (photoData) {
    // the photo (already shrunk, kept in memory) is uploaded; a try is only cut off when it stalls for 15 s. If every try
    // fails, the sender chooses: try again (starts at once, nothing to shrink again) or send the card without the photo.
    for (;;) {
      try { photo = await upload('image', photoData, 'photo.jpg', v => { up = v; }, { stallMs: 15000 }); break; }
      catch (e) {
        failed = true; txt.textContent = "Your photo didn't upload. Check your connection and try again.";
        const again = await new Promise(r => { $('mkFail').hidden = false; $('mkRetry').onclick = () => r(true); $('mkSkip').onclick = () => r(false); });
        $('mkFail').hidden = true; failed = false;
        if (!again) { photo = ''; break; }
        up = 0; since = Date.now();
      }
    }
    done = true;
  }
  await new Promise(r => { const w = setInterval(() => { if (p >= 100) { clearInterval(w); r(); } }, 60); });
  clearInterval(iv);
  toShare(photo);
}
function toShare(photo) {
  const card = byId(cfg.card), all = cfg.who === 'all';
  const c = { ...cfg, photo, to: all ? '' : cfg.to };
  link = receiverUrl(c);
  track('card_created', { card_id: cfg.card, reveal: cfg.midnight ? 'midnight' : cfg.mode, rel: all ? 'everyone' : cfg.rel });
  show('vShare');
  $('okTxt').textContent = all ? 'Post the teaser on your Status, or send the link to your groups.' : `Send it to ${cfg.to} on WhatsApp.`;
  $('lnk').textContent = link.replace(/^https?:\/\//, '');
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(shareText(c, link));
  $('openRx').href = link; $('openRx').textContent = all ? 'Open it as your friends would' : `Open it as ${cfg.to} would`;
  $('shareBtn').hidden = !navigator.share;
  // Everyone mode: the full card (Status video) is the main button; one person: the teaser is, full card secondary
  $('dlFull').textContent = all ? 'Make my Status video' : 'Save full card · video, image, GIF';
  $('dlFull').className = all ? 'btn pri' : 'btn'; $('dlNote').hidden = all;
  if (!teaser) {
    teaser = Card($('teaserStage'), { teaser: true });
    teaser.card.insertAdjacentHTML('beforeend', '<div class="tcap">FOR <span class="tn"></span><small>your card is waiting ✨</small></div>');
  }
  teaser.set({ ...c, midnight: false }, card, '');            // the closed wrapping they chose, never the card
  teaser.reset();
  teaser.card.querySelector('.tn').textContent = all ? 'YOU' : (cfg.to || '').toUpperCase();
  applyTheme(card);
  shared = c; mount(document.querySelector('[data-ad-slot="ny-share"]'));
}
let shared = null;
$('copy').onclick = async () => track('share_click', { method: 'copy' }) || toast(await copyText(link) ? 'Link copied' : 'Press and hold the link to copy it');
$('shareBtn').onclick = () => track('share_click', { method: 'native' }) || navigator.share({ text: shareText({ ...cfg }, link).replace(link, '').trim(), url: link }).catch(() => {});
const saveOpts = formats => ({ cfg: { ...shared, to: shared.who === 'all' ? '' : shared.to }, card: byId(shared.card), photoSrc: photoData, text: shareText(shared, link), formats });
$('teaserBtn').onclick = async () => track('share_click', { method: 'teaser' }) || (await import('./save.js')).openSave(saveOpts(['teaser']));
$('wa').addEventListener('click', () => track('share_click', { method: 'whatsapp' }));   // the link opens as before (analytics.js keeps the link itself out of every hit)
$('dlFull').onclick = async () => (await import('./save.js')).openSave(saveOpts(['video', 'image', 'gif']));
$('again').onclick = () => { photoData = ''; $('pv').removeAttribute('src'); show('vMaker'); go(0); };

drawTpls(); drawOpts(); drawMus(); markRel(); markWho(); $('note').value = cfg.note; count(); markLayout();
go(step);
mount(document.querySelector('[data-ad-slot="ny-maker"]')); chips();
if (draft) toast(`Now making a card for ${cfg.to || 'them'}`);
