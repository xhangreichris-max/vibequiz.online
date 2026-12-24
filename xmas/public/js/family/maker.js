// maker.js: the Family Express maker (/xmas/family/). Six steps (family, passengers 2–6 with photos, +1 seat, family
// photo, memories, letter), then the Family Pack: each ride is 1 of the pack's 10 cards (its card id = the ride id
// "s" in the link): already unlocked → on; a Family Pack on this phone → claimCard(rideId); else buy('family', rideId)
// (the same Razorpay flow as Pro; the Worker claims the ride on payment). Then the consent step, the photo uploads
// (Cloudinary, auto-delete after 60 days) and the link (#fx1.), shared on WhatsApp / copy / share.
import { encodeFamily, linkData } from './codec.js';
import { LIMITS, MIN_PAX, MAX_PAX, LETTER_1 } from './config.js';
import { SHARE_ROOT } from '../core/site.js';
import { waUrl } from '../sender/share.js';
import { buy, claimCard, familyPack, isProCard, restorePurchase } from '../pro/pro.js';
import { localPrices, priceText, applyPrices } from '../core/prices.js';

const $ = id => document.getElementById(id);
const DRAFT = 'vq-fam-draft', PHOTOS = 'vq-fam-ph', UPLOAD_MAX = 500 * 1024;
const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const clean = (s, n) => [...String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600); }
const store = { get: (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch (e) { return null; } }, set: (s, k, v) => { try { s.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const newId = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % 4e9) + 1e5; };

/* ---------- state (a photo = { key, src: JPEG data: URL, id?: Cloudinary id }) ---------- */
const blankPax = () => ({ n: '', role: '', line: '', ph: null });
const st = { fam: '', from: '', m: [blankPax(), blankPax()], xOn: false, x: { n: '', line: '', ph: null }, fp: null, mem: [], letter: LETTER_1, s: newId() };
const phs = () => [...st.m.map(p => p.ph), st.xOn ? st.x.ph : null, st.fp, ...st.mem.map(m => m.ph)].filter(Boolean);
function save() {
  const strip = p => (p ? { key: p.key, id: p.id || '' } : null);
  store.set(localStorage, DRAFT, { ...st, m: st.m.map(p => ({ ...p, ph: strip(p.ph) })), x: { ...st.x, ph: strip(st.x.ph) }, fp: strip(st.fp), mem: st.mem.map(m => ({ ...m, ph: strip(m.ph) })) });
  const map = {}; phs().forEach(p => { map[p.key] = p.src; }); if (!store.set(sessionStorage, PHOTOS, map)) store.set(sessionStorage, PHOTOS, {});
}
function restore() {
  const d = store.get(localStorage, DRAFT); if (!d || !Array.isArray(d.m)) return;
  const map = store.get(sessionStorage, PHOTOS) || {}, back = p => (p && map[p.key] ? { key: p.key, src: map[p.key], id: p.id || '' } : null);
  Object.assign(st, { fam: clean(d.fam, LIMITS.fam), from: clean(d.from, LIMITS.from), xOn: !!d.xOn, letter: typeof d.letter === 'string' ? d.letter.slice(0, LIMITS.letter) : LETTER_1, s: Number(d.s) > 0 ? Number(d.s) >>> 0 : st.s,
    m: d.m.slice(0, MAX_PAX).map(p => ({ n: clean(p.n, LIMITS.name), role: clean(p.role, LIMITS.role), line: clean(p.line, LIMITS.line), ph: back(p.ph) })),
    x: { n: clean(d.x && d.x.n, LIMITS.xName), line: clean(d.x && d.x.line, LIMITS.line), ph: back(d.x && d.x.ph) }, fp: back(d.fp),
    mem: (d.mem || []).slice(0, LIMITS.mem).map(m => ({ cap: clean(m.cap, LIMITS.cap), ph: back(m.ph) })).filter(m => m.ph) });
  while (st.m.length < MIN_PAX) st.m.push(blankPax());
}

/* ---------- photos: read, brighten, shrink to ≤ 720 px, JPEG ≤ 500 KB ---------- */
function jpeg(canvas) { const bytes = u => Math.floor((u.length - u.indexOf(',') - 1) * 3 / 4); let q = 0.85, s = canvas.toDataURL('image/jpeg', q); while (bytes(s) > UPLOAD_MAX && q > 0.45) { q -= 0.1; s = canvas.toDataURL('image/jpeg', q); } return s.startsWith('data:image/jpeg') ? s : null; }
async function readPhoto(file) {
  const { readImg, enhance } = await import('../film/photos.js');
  const img = await readImg(file); if (!img || !img.width) return null;
  const s = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let out = c; try { out = enhance(c); } catch (e) { /* plain copy */ }
  const src = jpeg(out); return src ? { key: Math.random().toString(36).slice(2), src } : null;
}
/** a round (or tall) photo picker that calls onPick(photo|null) */
function picker(cur, onPick, { tall = false, label = 'Add photo' } = {}) {
  const lab = el('label', 'fm-pic' + (tall ? ' sq' : '') + (cur ? ' has' : '')); if (cur) lab.style.backgroundImage = `url('${cur.src}')`;
  el('span', '', cur ? '' : '+ ' + label, lab); const inp = el('input', '', null, lab); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('aria-label', label);
  inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.value = ''; if (!f) return; toast('Reading the photo…'); const p = await readPhoto(f); if (!p) { toast("That photo couldn't be opened. Please choose a JPG or PNG."); return; } onPick(p); });
  return lab;
}
function field(parent, label, val, max, onInput, { area = false, ph = '' } = {}) {
  const f = el('div', 'fm-field', null, parent), id = 'f' + Math.random().toString(36).slice(2, 8), l = el('label', '', label, f); l.htmlFor = id;
  const i = el(area ? 'textarea' : 'input', '', null, f); i.id = id; if (!area) i.type = 'text'; i.maxLength = max; i.value = val || ''; i.placeholder = ph; i.autocomplete = 'off'; if (area) i.rows = 2;
  i.addEventListener('input', () => { onInput(i.value); save(); }); return i;
}

/* ---------- the steps ---------- */
function drawPax() {
  const box = $('fPax'); box.replaceChildren();
  st.m.forEach((p, i) => {
    const c = el('div', 'fm-card', null, box), h = el('h4', '', `Passenger ${i + 1}`, c);
    if (st.m.length > MIN_PAX) { const x = el('button', 'fm-x', 'Remove', h); x.type = 'button'; x.addEventListener('click', () => { st.m.splice(i, 1); save(); drawPax(); }); }
    c.appendChild(picker(p.ph, ph => { p.ph = ph; save(); drawPax(); }, { label: 'Photo' }));
    const fs = el('div', '', null, c);
    field(fs, 'Name', p.n, LIMITS.name, v => { p.n = v; }, { ph: ['e.g. Jack', 'e.g. Emma', 'e.g. Lily', 'e.g. Max', 'e.g. Grace', 'e.g. Leo'][i] });
    field(fs, 'Role (optional)', p.role, LIMITS.role, v => { p.role = v; }, { ph: ['Dad', 'Mum', 'Age 9', 'Age 6', 'Grandma', 'Age 2'][i] });
    field(fs, 'Their line for 2026 (optional)', p.line, LIMITS.line, v => { p.line = v; }, { area: true, ph: 'e.g. Built the treehouse. Still our hero.' });
  });
  $('fAddPax').hidden = st.m.length >= MAX_PAX;
}
function drawX() {
  $('fXon').checked = st.xOn; const box = $('fX'); box.hidden = !st.xOn; box.replaceChildren(); if (!st.xOn) return;
  const c = el('div', 'fm-card', null, box); el('h4', '', 'The extra seat', c);
  c.appendChild(picker(st.x.ph, ph => { st.x.ph = ph; save(); drawX(); }, { label: 'Photo' }));
  const fs = el('div', '', null, c);
  field(fs, 'Name', st.x.n, LIMITS.xName, v => { st.x.n = v; }, { ph: 'e.g. Grandma Rose' });
  field(fs, 'Their line (optional)', st.x.line, LIMITS.line, v => { st.x.line = v; }, { area: true, ph: 'e.g. Always a seat for you, wherever you are.' });
}
function drawFam() { const box = $('fFamPh'); box.replaceChildren(picker(st.fp, ph => { st.fp = ph; save(); drawFam(); }, { tall: true, label: 'Family photo' })); if (st.fp) { const x = el('button', 'fm-x', 'Remove', box); x.type = 'button'; x.addEventListener('click', () => { st.fp = null; save(); drawFam(); }); } }
function drawMem() {
  const box = $('fMem'); box.replaceChildren();
  st.mem.forEach((m, i) => {
    const c = el('div', 'fm-card', null, box), h = el('h4', '', `Memory ${i + 1}`, c), x = el('button', 'fm-x', 'Remove', h); x.type = 'button'; x.addEventListener('click', () => { st.mem.splice(i, 1); save(); drawMem(); });
    c.appendChild(picker(m.ph, ph => { m.ph = ph; save(); drawMem(); }, { tall: true, label: 'Photo' }));
    field(el('div', '', null, c), 'Caption', m.cap, LIMITS.cap, v => { m.cap = v; }, { ph: 'e.g. Summer at the lake' });
  });
  if (st.mem.length < LIMITS.mem) box.appendChild(picker(null, ph => { st.mem.push({ ph, cap: '' }); save(); drawMem(); }, { tall: true, label: 'Add a memory' }));
}
let step = 0;
function go(i) {
  step = Math.max(0, Math.min(5, i)); $('fmErr').hidden = true; $('fPay').hidden = true;
  document.querySelectorAll('.fm-step').forEach(f => { f.hidden = +f.dataset.step !== step; });
  document.querySelectorAll('#fmSteps button').forEach(b => { const k = +b.dataset.go; b.classList.toggle('on', k === step); b.classList.toggle('done', k < step); b.setAttribute('aria-current', k === step ? 'step' : 'false'); });
  $('fBack').hidden = step === 0; $('fNext').textContent = step === 5 ? 'Get our link' : 'Next';
}
function check(k) {
  const err = (m, focus) => { const e = $('fmErr'); e.textContent = m; e.hidden = false; if (focus) focus.focus(); return false; };
  if (k === 0 && !clean(st.fam, LIMITS.fam)) return err('Add your family name: it goes on every ticket.', $('fFam'));
  if (k === 0 && !clean(st.from, LIMITS.from)) return err('Add who it is from: it signs the letter.', $('fFrom'));
  if (k === 1) { const i = st.m.findIndex(p => !clean(p.n, LIMITS.name)); if (i >= 0) return err(`Passenger ${i + 1} needs a name.`, $('fPax').querySelectorAll('.fm-card')[i].querySelector('input[type=text]')); }
  if (k === 2 && st.xOn && !clean(st.x.n, LIMITS.xName)) return err('Add a name for the extra seat, or untick it.', $('fX').querySelector('input[type=text]'));
  return true;
}
function checkAll() { for (let k = 0; k <= 5; k++) if (!check(k)) { go(k); check(k); return false; } return true; }

/* ---------- the Family Pack ---------- */
function payPanel() {
  const P = $('fPay'); P.hidden = false; P.replaceChildren();
  if (isProCard(st.s)) { consent(); return; }
  const fam = familyPack();
  el('h3', '', 'Make it with the Family Pack', P);
  if (fam && fam.left > 0) {
    el('p', '', `You have a Family Pack on this phone with ${fam.left} of 10 cards left. This ride uses 1.`, P);
    const b = el('button', 'lx-btn', `Use 1 of my ${fam.left} cards`, P); b.type = 'button';
    previewButton(P);
    b.addEventListener('click', async () => { b.disabled = true; b.textContent = 'Adding this ride to your Family Pack…'; try { await claimCard(String(st.s)); toast('✓ Family Express unlocked'); consent(); } catch (e) { b.disabled = false; b.textContent = `Use 1 of my ${fam.left} cards`; toast(e.message); } });
  } else {
    const p = el('p', '', '', P); const t = el('b', '', '', p); t.dataset.price = 'family'; t.textContent = priceText('family');
    p.append(' one-time payment: 10 cards. This ride uses 1; the other 9 work as Pro film cards (Dinner Table film, QR cards).');
    const b = el('button', 'lx-btn', 'Get the Family Pack', P); b.type = 'button';
    localPrices().then(pr => { b.textContent = `Get the Family Pack · ${priceText('family', pr)}`; t.textContent = priceText('family', pr); });
    b.addEventListener('click', async () => {
      b.disabled = true; const old = b.textContent; b.textContent = 'Opening the payment…';
      const r = await buy('family', String(st.s), { onStage: s => { if (s === 'verifying') b.textContent = 'Checking the payment…'; } });
      b.disabled = false; b.textContent = old;
      if (r.ok && isProCard(st.s)) { toast('✓ Family Pack unlocked'); consent(); }
      else if (r.ok) { toast('Paid. Adding this ride…'); try { await claimCard(String(st.s)); consent(); } catch (e) { toast(e.message); } }
      else if (r.reason !== 'cancelled') toast(r.message || 'The payment did not go through.');
    });
    previewButton(P);
    const a = el('a', 'fm-quiet', 'Watch the sample ride first', P); a.href = '/xmas/family/ride/'; a.target = '_blank'; a.rel = 'noopener';
    const rs = el('div', 'fm-restore', null, P), i = el('input', '', null, rs); i.type = 'text'; i.placeholder = 'Payment ID (pay_…)'; i.setAttribute('aria-label', 'Payment ID to restore');
    const rb = el('button', 'fm-x', 'Restore', rs); rb.type = 'button';
    rb.addEventListener('click', async () => { try { await restorePurchase(i.value); toast('✓ Purchase restored'); payPanel(); } catch (e) { toast(e.message); } });
  }
  P.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
/* ---------- "Preview with my photos": the whole ride with this family, before paying ----------
   Only on this phone: the ride reads it from sessionStorage (ride/?preview=1). Nothing is uploaded (upload.js is never
   loaded), no link is made (encodeFamily is never called), and the ride can't share or save anything. */
const PREVIEW = 'vq-fam-preview', BACK_TO_PAY = 'vq-fam-pay';
function previewButton(P) {
  const b = el('button', 'fm-quiet', 'Preview with my photos', P); b.type = 'button'; b.id = 'fPreview';
  el('p', 'fm-hint', 'See the whole ride with your family first. Only on this phone: nothing is uploaded or shared.', P);
  b.addEventListener('click', () => openPreview(b));
}
/** a photo, smaller (≤ maxPx, JPEG): the preview's photos must fit in sessionStorage */
function small(src, maxPx, q) {
  return new Promise(r => { const im = new Image(); im.onload = () => { const k = Math.min(1, maxPx / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); r(c.toDataURL('image/jpeg', q)); }; im.onerror = () => r(''); im.src = src; });
}
async function openPreview(btn) {
  if (!checkAll()) return;
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Getting your preview ready…';
  for (const [maxPx, q] of [[420, 0.72], [300, 0.62]]) {
    const ph = {}; let n = 0;
    const local = async p => { if (!p || !p.src) return ''; const u = await small(p.src, maxPx, q); if (!u) return ''; const id = 'pv' + String(n++).padStart(4, '0') + 'x'; ph[id] = u; return id; };   // a placeholder id, never a Cloudinary id
    const card = { fam: st.fam, from: st.from, s: st.s, letter: st.letter,
      m: await Promise.all(st.m.map(async p => ({ n: p.n, role: p.role, line: p.line, photo: await local(p.ph) }))),
      x: st.xOn ? { n: st.x.n, line: st.x.line, photo: await local(st.x.ph) } : null,
      famPhoto: await local(st.fp), mem: await Promise.all(st.mem.map(async m => ({ photo: await local(m.ph), cap: m.cap }))) };
    try { sessionStorage.setItem(PREVIEW, JSON.stringify({ o: linkData(card), ph })); location.href = new URL('ride/?preview=1', location.origin + location.pathname).href; return; }
    catch (e) { /* too big for this phone's sessionStorage: try smaller photos */ }
  }
  btn.disabled = false; btn.textContent = old; toast("The preview couldn't start on this phone. You can still watch the sample ride.");
}

function consent() {
  const P = $('fPay'); P.hidden = false; P.replaceChildren(); const todo = phs().filter(p => !p.id);
  if (!todo.length) { makeLink(); return; }
  el('h3', '', 'Your photos', P); el('p', '', `${todo.length === 1 ? 'Your photo' : todo.length + ' photos'} will be uploaded so your family can see ${todo.length === 1 ? 'it' : 'them'} in the ride. Photos auto-delete after 60 days.`, P);
  const b = el('button', 'lx-btn', 'Upload and make my link', P); b.type = 'button'; const no = el('button', 'fm-quiet', 'Make it without photos', P); no.type = 'button';
  const bar = el('div', 'fm-bar', null, P), fill = el('i', '', null, bar); bar.hidden = true; const stat = el('p', 'fm-hint', '', P);
  no.addEventListener('click', () => makeLink(true));
  b.addEventListener('click', async () => {
    b.disabled = no.disabled = true; bar.hidden = false; stat.textContent = 'Uploading…';
    try {
      const { upload } = await import('../pro/upload.js');
      for (let i = 0; i < todo.length; i++) { todo[i].id = await upload('image', todo[i].src, 'photo.jpg', f => { fill.style.width = Math.round((i + f) / todo.length * 100) + '%'; }); save(); }
      makeLink();
    } catch (e) { b.disabled = no.disabled = false; stat.textContent = 'The upload did not work. Check your connection and try again, or make it without photos.'; }
  });
}
async function makeLink(noPhotos = false) {
  const id = p => (!noPhotos && p && p.id) || '';
  const hash = await encodeFamily({ fam: st.fam, from: st.from, s: st.s, letter: st.letter,
    m: st.m.map(p => ({ n: p.n, role: p.role, line: p.line, photo: id(p.ph) })), x: st.xOn ? { n: st.x.n, line: st.x.line, photo: id(st.x.ph) } : null,
    famPhoto: id(st.fp), mem: noPhotos ? [] : st.mem.map(m => ({ photo: id(m.ph), cap: m.cap })) });
  const link = new URL('family/ride/', SHARE_ROOT).href + '#' + hash, local = new URL('ride/', location.href).href + '#' + hash;
  const text = `🎟️ ${clean(st.fam, LIMITS.fam)}: first-class tickets for the whole family are waiting on the Family Express… ${link}`;
  $('fmForm').hidden = true; const D = $('fDone'); D.hidden = false; D.replaceChildren();
  el('h2', '', `${clean(st.fam, LIMITS.fam)}: your tickets are ready`, D); el('p', '', 'Send this link to your family. It opens the whole ride, with sound.', D);
  const li = el('input', 'fm-link', null, D); li.readOnly = true; li.value = link; li.setAttribute('aria-label', 'Your link'); li.addEventListener('focus', () => li.select());
  const wa = el('a', 'lx-btn', 'Send on WhatsApp', D); wa.href = waUrl(text); wa.target = '_blank'; wa.rel = 'noopener'; wa.style.marginTop = '12px';
  const row = el('div', 'fm-row', null, D), cp = el('button', 'fm-quiet', 'Copy link', row); cp.type = 'button';
  cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); } catch (e) { li.select(); try { document.execCommand('copy'); } catch (_) { /* old */ } } toast('Link copied. Paste it into a chat.'); });
  if (navigator.share) { const sh = el('button', 'fm-quiet', 'Share…', row); sh.type = 'button'; sh.addEventListener('click', () => navigator.share({ text }).catch(() => {})); }
  const pv = el('a', 'fm-quiet', 'Preview the ride', D); pv.href = local; pv.target = '_blank'; pv.rel = 'noopener';
  const back = el('button', 'fm-x', 'Change something', D); back.type = 'button'; back.style.marginTop = '14px';
  back.addEventListener('click', () => { D.hidden = true; $('fmForm').hidden = false; go(0); });
  D.focus({ preventScroll: true }); D.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- start ---------- */
restore(); save();
$('fFam').value = st.fam; $('fFrom').value = st.from; $('fLetter').value = st.letter;
const letterN = () => { $('fLetterN').textContent = `${[...$('fLetter').value].length} / ${LIMITS.letter}`; }; letterN();
$('fFam').addEventListener('input', e => { st.fam = e.target.value; save(); }); $('fFrom').addEventListener('input', e => { st.from = e.target.value; save(); });
$('fLetter').addEventListener('input', e => { st.letter = e.target.value; letterN(); save(); });
$('fXon').addEventListener('change', e => { st.xOn = e.target.checked; save(); drawX(); });
$('fAddPax').addEventListener('click', () => { if (st.m.length < MAX_PAX) { st.m.push(blankPax()); save(); drawPax(); } });
$('fBack').addEventListener('click', () => go(step - 1));
$('fNext').addEventListener('click', () => { if (!check(step)) return; if (step < 5) { go(step + 1); $('make').scrollIntoView({ behavior: 'smooth', block: 'start' }); } else if (checkAll()) payPanel(); });
document.querySelectorAll('#fmSteps button').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.go; for (let j = 0; j < k; j++) if (!check(j)) { go(j); check(j); return; } go(k); }));
drawPax(); drawX(); drawFam(); drawMem(); go(0); applyPrices().catch(() => {});
// back from the preview's "Get the Family Pack": straight to the buy box, everything as it was
try { if (sessionStorage.getItem(BACK_TO_PAY)) { sessionStorage.removeItem(BACK_TO_PAY); if (checkAll()) { go(5); payPanel(); $('make').scrollIntoView({ block: 'start' }); $('fPay').scrollIntoView({ block: 'center' }); } } } catch (e) { /* private mode */ }
