// seo.js: the static SEO pages (/xmas/, /xmas/bible-verses/*, /xmas/wishes/*).
// All main text is in the HTML. This only adds the Copy buttons and the lazy tool iframe.

const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(m) {
  if (!toastEl) return;
  toastEl.textContent = m; toastEl.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2200);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall through */ }
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

// ---------- Copy buttons (the text to copy is in data-copy, e.g. a verse + its reference) ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const text = b.dataset.copy || b.closest('li')?.querySelector('.m')?.textContent.trim();
  if (!text) return;
  toast((await copyText(text)) ? 'Copied ✓' : 'Could not copy, select the text instead');
});

// ---------- lazy tool iframe (~1 MB) ----------
// Nothing loads before the visitor does something: the poster is static. The maker loads on a tap on the
// poster button, or when the box scrolls into view (IntersectionObserver, rootMargin 200px) after the first
// scroll, so a box that is already on screen at load does not count as "scrolled into view".
function mount(box) {
  if (box.dataset.on) return;
  box.dataset.on = '1';
  const f = document.createElement('iframe');
  f.src = box.dataset.src;
  f.title = box.dataset.title || 'Christmas card maker';
  f.allow = 'autoplay; web-share; clipboard-write';
  f.addEventListener('load', () => box.classList.add('ready'), { once: true });
  box.appendChild(f);
}
const boxes = [...document.querySelectorAll('[data-src]')];
boxes.forEach(b => b.querySelector('.poster-go')?.addEventListener('click', () => mount(b)));
function watch() {
  if (!('IntersectionObserver' in window)) return;   // old browsers: tap only
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { io.unobserve(en.target); mount(en.target); } }), { rootMargin: '200px 0px' });
  boxes.forEach(b => io.observe(b));
}
if (boxes.length) addEventListener('scroll', watch, { once: true, passive: true });
