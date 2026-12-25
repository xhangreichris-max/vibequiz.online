// videosheet.js: the "Make video" bottom sheet of the film maker (pro/make.html).
// Free video: 480p, small watermark, up to 3 photos. Pro (paid card, see pro.js): HD 720p (default, fits WhatsApp) or
// Full HD 1080p, no watermark, 6 photos, voice + own song. A card that is not Pro: the Pro option opens the upgrade sheet.
// While it works: progress %, the time left and Cancel. The video is made on the phone; nothing is uploaded.
//
// openVideoSheet({ make(tier, { onProgress, signal }) → Promise<result>, link, to, isPro() → bool, onUpgrade(), lowMemory, houseAds })
// houseAds: our own Pro / Family Pack card (house.js) for FREE videos, while it is made and after ⬇️ Save (full maker only).

import { waUrl } from '../sender/share.js';
import { PRICES, inr, localPrices, priceText } from '../core/prices.js';

const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** Interest counter: analytics if the page has one, else localStorage. Never sends names. */
export function track(event) {
  try {
    if (typeof window.vqTrack === 'function') window.vqTrack(event);
    else if (typeof window.plausible === 'function') window.plausible(event);
    else if (typeof window.gtag === 'function') window.gtag('event', event);
  } catch (e) { /* analytics is optional */ }
  try { const k = 'vq-' + event; localStorage.setItem(k, String((+localStorage.getItem(k) || 0) + 1)); } catch (e) { /* private mode */ }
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
  ov.addEventListener('click', e => { if (e.target === ov && !ctrl) close(); });

  function tierBtn(cls, name, small, price) {
    const b = el('button', 'vs-tier' + (cls ? ' ' + cls : ''), null, body); b.type = 'button';
    el('b', '', name, b); el('small', '', small, b); if (price) el('span', 'vs-p', price, b); return b;
  }
  function choose() {
    body.textContent = ''; title.textContent = '🎬 Your video';
    const isPro = !!(opts.isPro && opts.isPro());
    if (isPro) {
      tierBtn('gold', '👑 HD 720p video', 'No watermark · 6 photos · voice + your own song · ~15 MB, fits WhatsApp', '✓').addEventListener('click', () => make('hd'));
      tierBtn('', '👑 Full HD 1080p', 'Sharper text · bigger file (~30 MB) · takes longer', '✓').addEventListener('click', () => make('fhd'));
    } else {
      const free = tierBtn('', 'Free video', '480p · up to 3 photos · small watermark', '₹0');
      free.addEventListener('click', () => make('free'));
      const pro = tierBtn('gold', `👑 HD Pro: ${inr(PRICES.pro)} for this card`, '720p or 1080p · no watermark · 6 photos · voice + your own song');
      pro.addEventListener('click', () => { track('pro_interest'); close(); if (opts.onUpgrade) opts.onUpgrade(); });
      localPrices().then(p => {   // this visitor's prices (USD outside India), from the Worker
        if (p.currency === 'INR' && !p.approx) return;
        free.querySelector('.vs-p').textContent = priceText('free', p);
        pro.querySelector('b').textContent = `👑 HD Pro: ${priceText('pro', p)} for this card`;
      });
    }
    el('p', 'vs-note', 'Made on your phone. Nothing is uploaded for the video.' + (opts.lowMemory ? ' Low-memory mode: 24 frames a second, lighter sparkles.' : ''), body);
  }

  async function make(tier) {
    body.textContent = ''; title.textContent = 'Making your video…';
    const lab = el('p', 'vs-note', 'Getting ready…', body);
    const bar = el('div', 'vs-bar', null, body), fill = el('i', '', null, bar);
    const row = el('div', 'vs-row', null, body), pct = el('span', 'vs-pct', '0%', row), eta = el('span', 'vs-pct vs-eta', '', row);
    const stop = el('button', 'btn', 'Cancel', body); stop.type = 'button';
    // a free video: our own house ad over the sheet while it is made (the export runs on; it closes itself when ready)
    let ad = null;
    if (tier === 'free' && opts.houseAds && !(opts.isPro && opts.isPro())) {
      import('./house.js').then(m => { if (ctrl) ad = m.showHouseAd({ reason: 'export', onUpgrade: () => opts.onUpgrade && opts.onUpgrade() }); }).catch(() => {});
    }
    el('p', 'vs-note', 'Keep this page open until it is ready.', body);
    ctrl = new AbortController();
    stop.addEventListener('click', () => ctrl && ctrl.abort());
    try {
      const r = await opts.make(tier, {
        signal: ctrl.signal,
        onProgress: (p, label, left) => {
          const v = Math.round(p * 100); fill.style.width = v + '%'; pct.textContent = v + '%'; if (label) lab.textContent = label;
          if (ad) ad.setProgress(p);
          eta.textContent = left != null && left > 0 ? `about ${mmss(left)} left` : '';
        },
      });
      ctrl = null;
      if (ad) ad.close();
      done(r, tier);
    } catch (e) {
      ctrl = null;
      if (ad) ad.close();
      body.textContent = '';
      if (e && e.name === 'AbortError') { choose(); toast('Video cancelled'); return; }
      const lost = e && e.name === 'ContextLost', noSupport = e && e.name === 'NoVideoSupport';
      title.textContent = noSupport ? '📱 Use Chrome to make the video' : lost ? '📱 Your phone ran out of graphics memory' : '❌ Could not make the video';
      el('p', 'vs-note', noSupport ? 'This browser can’t make videos yet. Open this page in Chrome (Android or computer) and try again. You can still send the link.'
        : lost ? 'Close other apps and browser tabs, then try again. HD 720p needs less memory than 1080p. You can still send the link.'
          : String(e && e.message || e), body);
      const back = el('button', 'btn', '← Back', body); back.type = 'button'; back.addEventListener('click', choose);
    }
  }

  function done(r, tier) {
    body.textContent = ''; title.textContent = '✅ Your video is ready';
    url = URL.createObjectURL(r.file);
    const v = el('video', 'vs-video', null, body);
    v.src = url; v.controls = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
    el('p', 'vs-note', `${Math.min(r.w, r.h)}p · ${r.fps} fps · ${(r.file.size / 1048576).toFixed(1)} MB · made in ${Math.round(r.seconds)} s${r.hasAudio ? ' · 🎵 music' : ' · no sound on this device'}`, body);
    const row = el('div', 'vs-row', null, body);
    // Share = the MP4 playing inside WhatsApp with the film link as its caption (navigator.share files + text);
    // no file sharing in this browser → the video is saved and WhatsApp opens with the text + link
    const text = `🎄 I made you a Christmas film! Make one for someone: ${opts.link}`;
    const share = el('button', 'btn gold', '📤 Share video on WhatsApp', row); share.type = 'button';
    const save = el('a', 'btn', '⬇️ Save video', row); save.href = url; save.download = r.file.name;
    if (tier === 'free' && opts.houseAds && !(opts.isPro && opts.isPro())) {   // once, after the first save of a free video
      save.addEventListener('click', () => setTimeout(() => import('./house.js')
        .then(m => m.showHouseAd({ reason: 'saved', onUpgrade: () => opts.onUpgrade && opts.onUpgrade() })).catch(() => {}), 700), { once: true });
    }
    share.addEventListener('click', async () => {
      // decided synchronously inside the tap, so the WhatsApp tab below is not blocked as a popup
      const canFiles = !!(navigator.canShare && navigator.canShare({ files: [r.file] }));
      if (canFiles) { try { await navigator.share({ files: [r.file], text }); } catch (e) { /* cancelled: the Save button stays */ } return; }
      save.click();
      window.open(waUrl(text), '_blank', 'noopener');
      toast('Video saved: attach it from your gallery in WhatsApp');
    });
    el('p', 'vs-note', 'The video plays in WhatsApp, with the link to the full film as its caption.', body);
  }

  choose();
  open = { close };
  return open;
}
