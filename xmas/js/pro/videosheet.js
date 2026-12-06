// videosheet.js: "Make video" bottom sheet for the Pro sender.
// Free video (live): 480p, music, watermark, max 3 photos. Pro (locked at launch): "coming soon"
// button that only counts interest (event 'pro_interest'); this is the Razorpay go/no-go signal.
//
// openVideoSheet({ makeT(tier) → Promise<T>, music, link, to })

import { exportVideo, NoVideoSupport } from './export.js';
import { waUrl } from '../sender/share.js';

const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };

/** Interest counter: analytics if the page has one (Phase 7), else localStorage. Never sends names. */
export function track(event) {
  try {
    if (typeof window.vqTrack === 'function') window.vqTrack(event);
    else if (typeof window.plausible === 'function') window.plausible(event);
    else if (typeof window.gtag === 'function') window.gtag('event', event);
  } catch (e) {}
  try { const k = 'vq-' + event; localStorage.setItem(k, String((+localStorage.getItem(k) || 0) + 1)); } catch (e) {}
}

/** A toast above the sheet (uses the page's #toast if there is one). */
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = el('div', 'toast', null, document.body); t.id = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4000);
}

let open = null;

export function openVideoSheet(opts) {
  if (open) open.close();
  const ov = el('div', 'vs-ov', null, document.body);
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Make a video');
  const sh = el('div', 'vs-sheet', null, ov);
  const head = el('div', 'vs-head', null, sh);
  const title = el('h2', '', '🎬 Your video', head);
  const x = el('button', 'vs-x', '✕', head); x.type = 'button'; x.setAttribute('aria-label', 'Close');
  const body = el('div', 'vs-body', null, sh);
  let ctrl = null, url = null;

  const close = () => { if (ctrl) ctrl.abort(); if (url) URL.revokeObjectURL(url); ov.remove(); document.removeEventListener('keydown', esc); open = null; };
  const esc = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', esc);
  x.addEventListener('click', close);
  ov.addEventListener('click', e => { if (e.target === ov) close(); });

  function choose() {
    body.textContent = ''; title.textContent = '🎬 Your video';
    const free = el('button', 'vs-tier', null, body); free.type = 'button';
    el('b', '', 'Free video', free); el('small', '', '480p · music · up to 3 photos · small watermark', free); el('span', 'vs-p', '₹0', free);
    const pro = el('button', 'vs-tier gold', null, body); pro.type = 'button';
    el('b', '', '👑 HD Pro: ₹49, coming soon', pro); el('small', '', '720p HD · no watermark · up to 6 photos', pro);
    el('p', 'vs-note', 'Made on your phone. Nothing is uploaded for the video.', body);
    free.addEventListener('click', () => make('free'));
    pro.addEventListener('click', () => { track('pro_interest'); interest(); });
  }

  function interest() {
    body.textContent = ''; title.textContent = '👑 HD Pro is coming soon';
    const ul = el('ul', 'vs-list', null, body);
    ['720p HD video', 'No watermark', 'Up to 6 photos in the reel', 'Same music, reveal and fireworks'].forEach(t => el('li', '', '✓ ' + t, ul));
    el('p', 'vs-note', 'Want it? Tap below and HD Pro will show up right here as soon as it is ready.', body);
    const b = el('button', 'btn gold', '🔔 Yes, I want HD Pro', body); b.type = 'button';
    const back = el('button', 'btn', '← Make the free video', body); back.type = 'button';
    b.addEventListener('click', () => { track('pro_interest_yes'); b.disabled = true; b.textContent = '✓ Thanks! We’ll add it soon'; });
    back.addEventListener('click', choose);
  }

  async function make(tier) {
    body.textContent = ''; title.textContent = 'Making your video…';
    const lab = el('p', 'vs-note', 'Getting ready…', body);
    const bar = el('div', 'vs-bar', null, body), fill = el('i', '', null, bar);
    const pct = el('div', 'vs-pct', '0%', body);
    const stop = el('button', 'btn', 'Stop', body); stop.type = 'button';
    ctrl = new AbortController();
    stop.addEventListener('click', () => ctrl.abort());
    try {
      const T = await opts.makeT(tier);
      const r = await exportVideo(T, {
        tier, music: opts.music, signal: ctrl.signal,
        onProgress: (p, label) => { const v = Math.round(p * 100); fill.style.width = v + '%'; pct.textContent = v + '%'; if (label) lab.textContent = label; },
      });
      ctrl = null;
      done(r);
    } catch (e) {
      ctrl = null;
      body.textContent = '';
      if (e && e.name === 'AbortError') { choose(); return; }
      title.textContent = e instanceof NoVideoSupport ? '📱 Use Chrome to make the video' : '❌ Could not make the video';
      el('p', 'vs-note', e instanceof NoVideoSupport
        ? 'This browser can’t make videos yet. Open this page in Chrome (Android or computer) and try again. You can still send the link.'
        : String(e && e.message || e), body);
      const back = el('button', 'btn', '← Back', body); back.type = 'button'; back.addEventListener('click', choose);
    }
  }

  function done(r) {
    body.textContent = ''; title.textContent = '✅ Your video is ready';
    url = URL.createObjectURL(r.file);
    const v = el('video', 'vs-video', null, body);
    v.src = url; v.controls = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
    el('p', 'vs-note', `${(r.file.size / 1048576).toFixed(1)} MB · made in ${Math.round(r.seconds)} s${r.hasAudio ? ' · 🎵 music' : ' · no sound on this device'}`, body);
    const row = el('div', 'vs-row', null, body);
    const share = el('button', 'btn gold', '📤 Share', row); share.type = 'button';
    const save = el('a', 'btn', '⬇️ Save', row); save.href = url; save.download = r.file.name;
    const text = `🎄 ${opts.to}, I made you a Christmas card! Open it here: ${opts.link}`;
    share.addEventListener('click', async () => {
      // decided synchronously inside the tap, so the WhatsApp tab below is not blocked as a popup
      const canFiles = !!(navigator.canShare && navigator.canShare({ files: [r.file] }));
      if (canFiles) {
        try { await navigator.share({ files: [r.file], text }); } catch (e) { /* cancelled or failed: the Save button stays */ }
        return;
      }
      // no file sharing on this device: save the MP4, then open WhatsApp with the text + link
      save.click();
      window.open(waUrl(`🎄 I made you a Christmas video card! Open yours: ${opts.link}`), '_blank', 'noopener');
      toast('Video saved: attach it from your gallery in WhatsApp');
    });
    el('p', 'vs-note', 'Tip: share it to WhatsApp Status, or send it with the link so they can open the card too.', body);
  }

  choose();
  open = { close };
  return open;
}
