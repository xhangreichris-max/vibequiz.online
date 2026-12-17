// ads.js: the two Adsterra slots on the keyword pages (in the HTML only when xmas/data/site.json "ads" is "on";
// never on the landing, the maker, card pages, pricing or the policy pages).
// Nothing is fetched until a slot is within ~600 px of the screen AND the browser is idle, so the ads never compete
// with the page's own first paint (LCP). Each slot already has its height reserved in CSS (no layout shift).
//   native: Adsterra's script fills <div id="container-…"> in the page.
//   banner: 300×250 in its own same-origin frame (srcdoc), so Adsterra's global `atOptions` lives in that frame, not
//           in our page, and there is only ever one banner per page.

const idle = f => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 300));
const okSrc = u => /^https:\/\/[a-z0-9.-]+\/[\w/.-]+$/i.test(u || '');

function native(slot) {
  if (!okSrc(slot.dataset.src) || slot.dataset.loaded) return;
  slot.dataset.loaded = '1';
  const s = document.createElement('script');
  s.async = true; s.setAttribute('data-cfasync', 'false'); s.setAttribute('fetchpriority', 'low'); s.src = slot.dataset.src;
  slot.appendChild(s);
}

function banner(slot) {
  if (!okSrc(slot.dataset.src) || document.querySelector('iframe.ad-banner-frame')) return;   // one banner per page
  const w = +slot.dataset.w || 300, h = +slot.dataset.h || 250;
  const f = document.createElement('iframe');
  f.className = 'ad-banner-frame'; f.title = 'Advertisement'; f.width = w; f.height = h;
  f.setAttribute('scrolling', 'no'); f.style.border = '0';
  // color-scheme matches the page (dark): otherwise Chrome paints the frame opaque white until the ad arrives
  f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><meta name="color-scheme" content="dark"><style>:root{color-scheme:dark}html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>'
    + `<script>var atOptions = ${JSON.stringify({ key: slot.dataset.key, format: 'iframe', height: h, width: w, params: {} })};<\/script>`
    + `<script data-cfasync="false" src="${slot.dataset.src}"><\/script></body></html>`;
  slot.querySelector('.ad-frame').appendChild(f);
}

const io = new IntersectionObserver(entries => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    io.unobserve(en.target);
    idle(() => (en.target.dataset.ad === 'native' ? native : banner)(en.target));
  }
}, { rootMargin: '600px 0px' });
document.querySelectorAll('.ad-slot[data-ad]').forEach(s => io.observe(s));
