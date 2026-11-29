// sender/app.js: the ~40-second sender flow.
// names → window → occasion → verse → message → when → share → done

import { OCCASIONS, MESSAGES } from '../messages.js';
import { encodeCard, cleanName, MAX_MSG } from '../core/payload.js';
import { cardUrl, WINDOW_IDS } from '../core/site.js';
import { WINDOWS } from './windows.js';
import { drawEnvelope } from './envelope.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const STEPS = ['names', 'window', 'occasion', 'verse', 'message', 'when', 'share', 'done'];
const q = new URLSearchParams(location.search);

const Y = new Date().getFullYear();
const OPEN = { eve: `${Y}-12-24T18:00`, morning: `${Y}-12-25T07:00` };

const st = {
  to: cleanName(q.get('to')),
  from: cleanName(q.get('from')),
  win: WINDOW_IDS.includes(q.get('w')) ? q.get('w') : 'stable',
  occ: 0, verse: true,
  msgId: 0, text: '', custom: false,
  openKind: '',
};
let step = 0;
let share = { link: '', caption: '', file: null };

let toastT;
function toast(m) {
  const t = $('#toast'); t.textContent = m; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

const list = () => MESSAGES[OCCASIONS[st.occ].key];
const check = (els, pred) => els.forEach(e => e.setAttribute('aria-checked', String(pred(e))));

// ---------- step rendering ----------
function renderWindows() {
  const box = $('#wins');
  if (!box.children.length) {
    WINDOWS.forEach(w => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'wopt'; b.dataset.win = w.id; b.setAttribute('role', 'radio');
      b.innerHTML = `<div class="pic"><img loading="lazy" alt="" src="windows/${w.id}/thumb.webp"></div><b></b><small></small>`;
      b.querySelector('b').textContent = w.label;
      b.querySelector('small').textContent = `${w.does} · ${w.tune}`;
      b.addEventListener('click', () => { st.win = w.id; paint(); b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); });
      box.appendChild(b);
    });
    // Swiping also selects the card that ends up in the middle.
    let t;
    box.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const mid = box.getBoundingClientRect().left + box.clientWidth / 2;
        let best = null, bd = 1e9;
        box.querySelectorAll('.wopt').forEach(el => { const r = el.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = el; } });
        if (best && best.dataset.win !== st.win) { st.win = best.dataset.win; paint(); }
      }, 140);
    }, { passive: true });
  }
  const paint = () => check($$('.wopt'), e => e.dataset.win === st.win);
  paint();
  const sel = box.querySelector(`[data-win="${st.win}"]`);
  if (sel) requestAnimationFrame(() => sel.scrollIntoView({ inline: 'center', block: 'nearest' }));
}

function renderOccasions() {
  const box = $('#occs');
  if (!box.children.length) {
    OCCASIONS.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset.occ = i; b.setAttribute('role', 'radio');
      b.textContent = `${o.icon}  ${o.label}`;
      b.addEventListener('click', () => {
        if (st.occ !== i) { st.occ = i; st.msgId = 0; st.custom = false; st.text = ''; }
        check($$('.chip'), e => +e.dataset.occ === st.occ);
        setTimeout(() => go(step + 1), 180);
      });
      box.appendChild(b);
    });
  }
  check($$('.chip'), e => +e.dataset.occ === st.occ);
}

async function renderVerse() {
  const paint = () => {
    check($$('[data-verse]'), e => (e.dataset.verse === '1') === st.verse);
    $('#versePrev').classList.toggle('off', !st.verse);
  };
  $$('[data-verse]').forEach(b => { b.onclick = () => { st.verse = b.dataset.verse === '1'; paint(); }; });
  paint();
  try {
    const mod = await import(`../windows/${st.win}/module.js`);
    $('#verseText').textContent = mod.verse.join(' ');
    $('#verseRef').textContent = mod.ref.replace(/ · KJV/, ' (KJV)');
  } catch (e) { $('#verseText').textContent = ''; }
}

function renderMessages() {
  const box = $('#msgs'), ta = $('#text');
  box.innerHTML = '';
  list().forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'msgopt'; b.dataset.i = i; b.setAttribute('role', 'radio');
    b.textContent = m;
    b.addEventListener('click', () => { st.msgId = i; st.custom = false; st.text = m; ta.value = m; paint(); });
    box.appendChild(b);
  });
  if (!st.custom) st.text = list()[st.msgId];
  ta.value = st.text;
  const paint = () => {
    check($$('.msgopt'), e => !st.custom && +e.dataset.i === st.msgId);
    $('#count').textContent = `${ta.value.length}/${MAX_MSG}`;
  };
  ta.oninput = () => {
    st.text = ta.value;
    st.custom = ta.value.trim() !== list()[st.msgId];
    paint();
  };
  paint();
}

function renderWhen() {
  const now = Date.now();
  $$('[data-open]').forEach(b => {
    const k = b.dataset.open;
    b.disabled = !!k && new Date(OPEN[k]).getTime() <= now;
    if (b.disabled && st.openKind === k) st.openKind = '';
    b.onclick = () => { st.openKind = k; check($$('[data-open]'), e => e.dataset.open === st.openKind); };
  });
  check($$('[data-open]'), e => e.dataset.open === st.openKind);
}

async function renderShare() {
  const payload = encodeCard({
    to: st.to, from: st.from, occ: st.occ, verse: st.verse,
    msg: st.custom ? st.text : st.msgId,
    open: st.openKind ? OPEN[st.openKind] : null,
  });
  share.link = cardUrl(st.win, payload);
  share.caption = `${st.to}, I made you something. Open it when you have a quiet minute. Sound on 🔊`;
  $('#linkBox').value = share.link;
  $('#waB').href = 'https://wa.me/?text=' + encodeURIComponent(`${share.caption}\n${share.link}`);
  $('#previewB').href = cardUrl(st.win, payload, { preview: true });

  share.file = null;
  $('#shareB').disabled = true;
  const canvas = await drawEnvelope({ to: st.to, from: st.from, win: st.win, openKind: st.openKind || null });
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (blob) {
    share.file = new File([blob], `christmas-window-for-${st.to.replace(/[^\w-]+/g, '-').toLowerCase() || 'you'}.png`, { type: 'image/png' });
    const img = $('#envImg');
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    img.dataset.url = URL.createObjectURL(blob); img.src = img.dataset.url;
  }
  $('#shareB').disabled = false;
}

// ---------- sharing ----------
async function doShare() {
  const text = `${share.caption}\n${share.link}`;
  try {
    if (share.file && navigator.canShare && navigator.canShare({ files: [share.file] })) {
      await navigator.share({ files: [share.file], text });
      go(STEPS.indexOf('done')); return;
    }
    if (navigator.share) {
      await navigator.share({ title: 'A Christmas window', text: share.caption, url: share.link });
      go(STEPS.indexOf('done')); return;
    }
    toast('Use WhatsApp or Copy link below');
  } catch (e) {
    if (e && e.name !== 'AbortError') toast('Sharing did not work. Try WhatsApp or Copy link.');
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(share.link);
  } catch (e) {
    const box = $('#linkBox'); box.focus(); box.select();
    try { document.execCommand('copy'); } catch (_) {}
  }
  toast('Link copied');
}

// ---------- navigation ----------
function validate() {
  const s = STEPS[step];
  if (s === 'names') {
    st.to = cleanName($('#to').value); st.from = cleanName($('#from').value);
    if (!st.to) { toast('Who is this card for?'); $('#to').focus(); return false; }
    if (!st.from) { toast('Add your name so they know who it is from'); $('#from').focus(); return false; }
  }
  if (s === 'message' && !$('#text').value.trim()) { toast('Pick a message or write your own'); $('#text').focus(); return false; }
  return true;
}

function go(i) {
  step = Math.max(0, Math.min(STEPS.length - 1, i));
  const s = STEPS[step];
  $$('.step').forEach(el => el.classList.toggle('on', el.dataset.step === s));
  $('#bar').style.width = `${Math.min(100, (step / (STEPS.length - 2)) * 100)}%`;
  $('#posName').textContent = st.to ? `${st.to}'s` : 'their';
  $$('[data-to]').forEach(e => { e.textContent = st.to; });
  $('#backB').classList.toggle('hidden', step === 0 || s === 'done');
  $('#nextB').classList.toggle('hidden', s === 'share' || s === 'done');
  $('#nextB').textContent = s === 'when' ? 'Make my card' : 'Next';
  $('#nav').classList.toggle('hidden', s === 'done');
  if (s === 'window') renderWindows();
  if (s === 'occasion') renderOccasions();
  if (s === 'verse') renderVerse();
  if (s === 'message') renderMessages();
  if (s === 'when') renderWhen();
  if (s === 'share') renderShare();
  scrollTo(0, 0);
}

function init() {
  $('#to').value = st.to; $('#from').value = st.from;
  $('#to').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#from').focus(); } });
  $('#from').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#nextB').click(); } });
  $('#nextB').addEventListener('click', () => { if (validate()) go(step + 1); });
  $('#backB').addEventListener('click', () => go(step - 1));
  $('#shareB').addEventListener('click', doShare);
  $('#copyB').addEventListener('click', copyLink);
  $('#waB').addEventListener('click', () => setTimeout(() => go(STEPS.indexOf('done')), 1200));
  $('#againShare').addEventListener('click', () => go(STEPS.indexOf('share')));
  $('#another').addEventListener('click', () => {
    Object.assign(st, { to: '', occ: 0, verse: true, msgId: 0, text: '', custom: false, openKind: '' });
    $('#to').value = '';
    go(0); $('#to').focus();
  });
  go(0);
}

init();
