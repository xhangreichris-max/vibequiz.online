// sender/app.js: the ~40-second sender flow.
// names → window → occasion → verse → message → when → share → done

import { OCCASIONS, MESSAGES } from '../messages.js';
import { encodeCard, cleanName, MAX_MSG } from '../core/payload.js';
import { cardUrl, WINDOW_IDS } from '../core/site.js';
import { WINDOWS } from './windows.js';
import { drawEnvelope } from './envelope.js';
import { loadPreview, renderPreview, pickNewHero } from './preview.js';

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
// Card design (payload v2). Picked on the sender's device and stored in the link.
const design = {
  region: null,      // 'india' | 'global' (detectRegion, once)
  heroId: null,      // manifest id of the hero painting
  variant: 0,        // 🎲 shuffle counter
  seed: null,        // design seed (kept when re-sending to another friend)
  forKey: '',        // names+window the seed belongs to; if they change, the design resets
};
let step = 0;
let share = { link: '', caption: '', file: null };
const sent = [];     // earlier links made in this session ("Send to another friend")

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

const keyOf = () => `${st.to.toLowerCase()}|${st.from.toLowerCase()}|${st.win}`;
const msgText = () => (st.custom ? st.text : list()[st.msgId]);

/** First visit (or names/window changed on earlier steps): pick region + hero, variant 0. */
async function ensureDesign() {
  const { V, manifest } = await loadPreview();
  if (!design.region) design.region = V.detectRegion();
  if (design.forKey !== keyOf() || design.seed == null) {
    design.variant = 0;
    design.seed = V.designSeed(st.to, st.from, st.win, 0);
    design.forKey = keyOf();
  }
  const pool = V.heroPool(manifest, st.win);
  if (!design.heroId || !pool.some(e => e.id === design.heroId)) {
    const h = V.chooseHero(manifest, st.win, design.region);
    design.heroId = h ? h.id : null;
  }
}

/** Link, caption, WhatsApp + preview links. */
function buildLink() {
  const payload = encodeCard({
    v: 2,
    to: st.to, from: st.from, occ: st.occ, verse: st.verse,
    msg: st.custom ? st.text : st.msgId,
    open: st.openKind ? OPEN[st.openKind] : null,
    variant: design.variant, seed: design.seed, region: design.region || 'global', hero: design.heroId || '',
  });
  share.link = cardUrl(st.win, payload);
  share.caption = `${st.to}, I made you something. Open it when you have a quiet minute. Sound on 🔊`;
  $('#linkBox').value = share.link;
  $('#waB').href = 'https://wa.me/?text=' + encodeURIComponent(`${share.caption}\n${share.link}`);
  $('#previewB').href = cardUrl(st.win, payload, { preview: true });
}

/** The envelope share image (depends on names + date, not on the design). */
async function buildEnvelope() {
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

/** Live preview + rarity badge. Rapid calls are coalesced (debounced). */
let pvTimer = 0, pvBusy = Promise.resolve();
function updatePreview(opts = {}, wait = 120) {
  clearTimeout(pvTimer);
  pvTimer = setTimeout(() => {
    pvBusy = pvBusy.then(async () => {
      try {
        const mod = await import(`../windows/${st.win}/module.js`);
        const { rc, card } = await renderPreview($('#pvCard'), {
          to: st.to, from: st.from, win: st.win, variant: design.variant, seed: design.seed,
          region: design.region, heroId: design.heroId, message: msgText(), verse: st.verse, mod,
        }, opts);
        if (q.get('static') === '1') card.tl.progress(1).pause();   // screenshots only
        const b = $('#pvBadge');
        b.classList.toggle('hidden', rc.rarity === 'common');
        b.classList.toggle('legendary', rc.rarity === 'legendary');
        b.textContent = rc.rarity === 'legendary' ? '🌈 Legendary design!' : '✨ Rare design!';
      } catch (e) {
        console.error(e);
        $('#pvCard').textContent = 'Preview not available. Your card link still works.';
      }
    });
  }, wait);
}

async function renderShare() {
  $('#shuffleB').disabled = true;
  await ensureDesign().catch(e => console.error(e));
  $('#shuffleB').disabled = false;
  buildLink();
  updatePreview({ animate: true }, 0);
  renderSent();
  await buildEnvelope();
}

/** 🎲: next variant + a different hero from the sender's region. */
async function shuffleDesign() {
  const { V, manifest } = await loadPreview();
  design.variant = (design.variant + 1) % 46656;
  design.seed = V.designSeed(st.to, st.from, st.win, design.variant);
  design.forKey = keyOf();
  const h = pickNewHero(V, manifest, st.win, design.region || 'global', design.heroId);
  if (h) design.heroId = h.id;
  buildLink();
  updatePreview({ animate: true, fade: true }, 60);
}

/** ➕ Same design + message for another friend: only the recipient name changes. */
async function anotherFriend() {
  const name = cleanName($('#friendName').value);
  if (!name) { toast('Type their name first'); $('#friendName').focus(); return; }
  if (name.toLowerCase() === st.to.toLowerCase()) { toast('That is the same name'); return; }
  if (!sent.some(x => x.link === share.link)) sent.unshift({ to: st.to, link: share.link });
  st.to = name;
  $('#to').value = name;
  design.forKey = keyOf();           // keep seed, variant and hero
  $('#friendName').value = '';
  $$('[data-to]').forEach(e => { e.textContent = st.to; });
  $('#posName').textContent = `${st.to}'s`;
  buildLink();
  updatePreview({ animate: true, fade: true }, 0);
  renderSent();
  toast(`New link for ${name} is ready`);
  await buildEnvelope();
}

function renderSent() {
  const ul = $('#sentList');
  ul.textContent = '';
  sent.forEach(x => {
    const li = document.createElement('li');
    const n = document.createElement('span'); n.textContent = `Link for ${x.to}`;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Copy';
    b.onclick = () => copyText(x.link, `Link for ${x.to} copied`);
    li.append(n, b); ul.appendChild(li);
  });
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

async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const box = $('#linkBox'), keep = box.value;
    box.value = text; box.focus(); box.select();
    try { document.execCommand('copy'); } catch (_) {}
    box.value = keep;
  }
  toast(msg);
}
const copyLink = () => copyText(share.link, 'Link copied');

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
  $('#shareB').classList.toggle('hidden', s !== 'share');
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
  $('#shuffleB').addEventListener('click', shuffleDesign);
  $('#changeMsgB').addEventListener('click', () => go(STEPS.indexOf('message')));
  $('#friendB').addEventListener('click', anotherFriend);
  $('#friendName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); anotherFriend(); } });
  $('#envImg').addEventListener('click', () => $('.envrow').classList.toggle('big'));
  $('#another').addEventListener('click', () => {
    Object.assign(st, { to: '', occ: 0, verse: true, msgId: 0, text: '', custom: false, openKind: '' });
    Object.assign(design, { heroId: null, variant: 0, seed: null, forKey: '' });
    sent.length = 0;
    $('#to').value = '';
    go(0); $('#to').focus();
  });
  if (q.get('static') === '1') document.documentElement.classList.add('static');
  // dev/test only: ?dev=share&to=…&from=…&w=… jumps straight to the share step (static=1 for screenshots)
  if (q.get('dev') === 'share' && st.to && st.from) {
    go(STEPS.indexOf('share'));
    // test hooks: &shuffles=N taps 🎲 N times, &friend=Name runs "Send to another friend"
    const n = Math.min(20, parseInt(q.get('shuffles') || '0', 10) || 0), friend = q.get('friend');
    if (n || friend) setTimeout(async () => {
      document.body.dataset.link0 = share.link;
      for (let i = 0; i < n; i++) await shuffleDesign();
      document.body.dataset.link1 = share.link;
      if (friend) { $('#friendName').value = friend; await anotherFriend(); }
      document.body.dataset.link2 = share.link;
    }, 1500);
  } else go(0);
}

init();
