// adslots.js: the site's ad slots, switched at runtime by /xmas/ads.json (master + one switch per slot; fail closed:
// if the file can't be read or a switch is missing, nothing shows). Only the pages that are allowed ads load this file.
//
//   <div class="ad-slot" data-ad-slot="quiz_result" data-ad-sizes="728x90,300x250"></div>   → a banner
//   <div class="ad-slot" data-ad-slot="wishes_end" data-ad-type="native"></div>              → the native banner
//   data-ad-sandbox   → the banner runs in a sandboxed frame (it can open new tabs, never navigate the page)
//   data-ad-tight     → a tight slot: 320x50 on phones
// Every slot loads only when it comes within 200 px of the screen. Banners: our /xmas/ads/frame.html (<host>/22/<key>) runs Adsterra's
// standard atOptions code in its own frame (it expects to run while a page loads); the native banner is Adsterra's
// async script + container, with a "Sponsored" label above it.
const CONFIG = '/xmas/ads.json';
const HOSTS = ['https://bauval.org', 'https://www.bauval.org'];
const KEY = /^[a-f0-9]{32}$/;

let pending = null;
/** The switches: { on(slot) → bool, zone(size) → key, host } (all off when the file can't be read) */
export function adConfig() {
  if (pending) return pending;
  pending = (async () => {
    const off = { on: () => false, zone: () => '', host: HOSTS[0] };
    try {
      const r = await fetch(CONFIG, { cache: 'no-cache', credentials: 'omit' });
      if (!r.ok) return off;
      const c = await r.json();
      if (!c || c.master !== true || typeof c.slots !== 'object') return off;
      const host = HOSTS.includes(c.host) ? c.host : HOSTS[0];
      return { on: s => c.slots[s] === true, zone: z => (c.zones && KEY.test(c.zones[z] || '') ? c.zones[z] : ''), host };
    } catch (e) { return off; }
  })();
  return pending;
}

let styled = false;
function style() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = `.ad-slot{display:block;margin:24px auto;text-align:center;max-width:100%;clear:both}
.ad-slot:not([data-ad-size]){min-height:1px;margin:0 auto}
.ad-slot .ad-label{display:block;margin:0 0 6px;font:600 10px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.14em;text-transform:uppercase;opacity:.6}
.ad-slot iframe{display:block;margin:0 auto;border:0;max-width:100%;background:transparent}
.ad-slot .ad-native{max-width:100%;overflow:hidden}`;
  document.head.appendChild(s);
}

/** 728x90 on a wide desktop slot, 300x250 where there is room, 320x50 in tight slots on phones. */
function pickSize(el, sizes, cfg) {
  const w = el.clientWidth || el.parentElement.clientWidth || innerWidth, wide = innerWidth >= 768;
  const has = s => sizes.includes(s) && !!cfg.zone(s);
  if (wide && w >= 728 && has('728x90')) return '728x90';
  if (!(el.hasAttribute('data-ad-tight') && !wide) && w >= 300 && has('300x250')) return '300x250';
  if (w >= 320 && has('320x50')) return '320x50';
  if (w >= 300 && has('300x250')) return '300x250';
  return '';
}

function banner(el, cfg) {
  const size = pickSize(el, (el.dataset.adSizes || '300x250,320x50').split(','), cfg);
  if (!size) return;
  const [w, h] = size.split('x').map(Number), f = document.createElement('iframe');
  f.src = `/xmas/ads/frame.html?k=${cfg.zone(size)}&s=${size}&h=${encodeURIComponent(cfg.host)}`;
  f.width = w; f.height = h; f.title = 'Advertisement'; f.loading = 'lazy'; f.scrolling = 'no';
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  if (el.hasAttribute('data-ad-sandbox')) f.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');   // never top navigation, never same origin
  const l = document.createElement('span'); l.className = 'ad-label'; l.textContent = 'Advertisement';
  el.dataset.adSize = size; el.append(l, f);
}
function native(el, cfg) {
  const k = cfg.zone('native'); if (!k) return;
  const l = document.createElement('span'); l.className = 'ad-label'; l.textContent = 'Sponsored';
  const c = document.createElement('div'); c.id = 'container-' + k; c.className = 'ad-native';
  const s = document.createElement('script'); s.async = true; s.setAttribute('data-cfasync', 'false'); s.src = `${cfg.host}/21/${k}`;   // Adsterra native: <host>/21/<key> + <div id="container-<key>">
  el.dataset.adSize = 'native'; el.append(l, c, s);
}

/** Fill one slot element when it comes near the screen (if its switch is on). → the slot name, or '' */
export async function adSlot(el, name = el.dataset.adSlot) {
  if (!el || el.dataset.adMounted) return '';
  el.dataset.adMounted = '1';
  const cfg = await adConfig();
  if (!cfg.on(name)) return '';
  style();
  const fill = () => (el.dataset.adType === 'native' ? native(el, cfg) : banner(el, cfg));
  if (!('IntersectionObserver' in window)) { fill(); return name; }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fill(); } }, { rootMargin: '200px 0px' });
  io.observe(el);
  return name;
}

/** Every [data-ad-slot] on the page (static pages: the quizzes, the wishes pages, the Express maker). */
export function initAdSlots(root = document) { root.querySelectorAll('[data-ad-slot]').forEach(el => { if (!el.hasAttribute('data-ad-manual')) adSlot(el); }); }

// on import: the page's static slots (slots marked data-ad-manual are filled by the page's own code, at its moment)
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => initAdSlots()); else initAdSlots();
}
