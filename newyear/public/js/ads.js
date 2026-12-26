// ads.js: the New Year ad places. Banners / native use /xmas/js/core/adslots.js (switches in /xmas/ads.json, one per
// slot, fail closed, lazy). Smartlink chips: always "AD · Sponsored", rel="sponsored noopener", never styled like a
// Next / Open / Send / Share button, never a reward or a gate; URL from /newyear/smartlink.json (site.json
// newyear_smartlink, written at build). Nothing here can break the card: every call is wrapped and errors are dropped.
//   slots: ny-maker ny-making ny-share ny-rx-sticky ny-rx-after ny-save ny-gallery ny-gallery-2
//   chips: ny-sl-maker ny-sl-making ny-sl-share ny-sl-rx ny-sl-save
let mod = null, sl = null;
const adslots = () => (mod ||= import('/xmas/js/core/adslots.js').catch(() => null));
const smartlink = () => (sl ||= fetch('/newyear/smartlink.json', { cache: 'no-cache', credentials: 'omit' }).then(r => (r.ok ? r.json() : {})).then(j => (/^https:\/\/[^\s"'<>]+$/.test(j.url || '') ? j.url : '')).catch(() => ''));

/** fill one slot element now (it still waits until it is near the screen) */
export async function mount(el) {
  try { const m = await adslots(); if (m && el) return await m.adSlot(el); } catch (e) { /* an ad must never break the card */ }
  return '';
}
/** every chip [data-sl] under root: shown only when its switch is on and the smartlink is set */
export async function chips(root = document) {
  try {
    const m = await adslots(); if (!m) return;
    const [cfg, url] = await Promise.all([m.adConfig(), smartlink()]);
    root.querySelectorAll('a[data-sl]').forEach(a => {
      if (!url || !cfg.on(a.dataset.sl)) { a.hidden = true; return; }
      a.href = url; a.target = '_blank'; a.rel = 'sponsored noopener'; a.hidden = false;
    });
  } catch (e) { /* ignore */ }
}
/** the receiver's sticky 320×50 bar: hidden whenever it would cover the card */
export function sticky(bar, stage) {
  if (!bar || !stage) return;
  const fit = () => { const r = stage.getBoundingClientRect(); bar.classList.toggle('away', r.bottom > innerHeight - 66 && r.top < innerHeight); };
  addEventListener('scroll', fit, { passive: true }); addEventListener('resize', fit); fit();
  mount(bar.querySelector('[data-ad-slot]')).then(on => { bar.hidden = !on; fit(); });
}
/** is this slot switched on? (the gallery only adds its in-feed cells when they will show) */
export async function isOn(slot) { try { const m = await adslots(); return !!m && (await m.adConfig()).on(slot); } catch (e) { return false; } }
export const chipHTML = slot => `<a class="sl" data-sl="${slot}" hidden><i>AD</i>· Sponsored</a>`;
