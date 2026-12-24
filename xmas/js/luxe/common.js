// common.js: behaviours shared by every luxe /xmas page (landing + keyword pages). No libraries.
//   toast() · 📋 [data-copy] buttons · the sticky bottom CTA · the full-screen maker sheet
// The maker sheet: every link marked [data-make] is a real link to /xmas/pro/make.html?… (works without JS); with JS a
// tap opens it full-screen in a <dialog> on top of the page instead, so closing it (✕ or the phone's Back) returns the
// reader to the exact verse or message they were on. Payments never run in the panel: see the hand-off below.
export const $ = id => document.getElementById(id);
document.documentElement.classList.add('js');

let toastT;
export function toast(msg) {
  const t = $('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}

/** this page's address on vibequiz.online (shares and copies always carry it) */
export const pageLink = () => { const c = document.querySelector('link[rel=canonical]'); return c ? c.href : new URL(location.pathname, 'https://vibequiz.online').href; };
export async function copyText(text) {
  text = `${text}

${pageLink()}`;   // every copy carries the link back to the site
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it anywhere.'); }
  catch (e) { toast('Press and hold the text to copy it.'); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copyText(b.dataset.copy); });

/** The sticky bottom bar shows only while no other Make / Start button (any .lx-btn on the page) is on screen, and
 *  never over the footer. (The trigger argument is kept for old callers; every button is watched now.) */
export function stickyCta() {
  const bar = $('stickyCta'), foot = document.querySelector('.foot');
  if (!bar) return;
  const link = bar.querySelector('a'), seen = new Set();
  let footSeen = false;
  const set = () => { const on = !seen.size && !footSeen; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', !on); link.tabIndex = on ? 0 : -1; };
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (en.target === foot) footSeen = en.isIntersecting;
      else if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target);
    }
    set();
  });
  document.querySelectorAll('.lx-btn').forEach(b => { if (!bar.contains(b) && !b.closest('dialog')) io.observe(b); });
  if (foot) io.observe(foot);
}

/* ── the maker sheet ── */
const sheet = $('maker');
if (sheet && typeof sheet.showModal === 'function') {
  const frame = sheet.querySelector('iframe');
  const close = (fromHistory) => {
    if (!sheet.open) return;
    sheet.close(); document.documentElement.classList.remove('sheet-open');
    if (!fromHistory && history.state && history.state.maker) history.back();
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-make]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const url = a.getAttribute('href');
    if (frame.getAttribute('src') !== url) frame.setAttribute('src', url);
    sheet.showModal(); document.documentElement.classList.add('sheet-open');
    history.pushState({ maker: 1 }, '');
  });
  sheet.querySelector('.maker-x').addEventListener('click', () => close(false));
  sheet.addEventListener('cancel', e => { e.preventDefault(); close(false); });   // Esc
  // A purchase (Pro / Family Pack / restore) inside the panel: the maker has saved the card for the same tab and asks
  // for the full maker page. Close the panel and drop its history entry first, so Back from the maker returns here.
  let nextUrl = null;
  const leave = () => { if (nextUrl) { const u = nextUrl; nextUrl = null; location.assign(u); } };
  addEventListener('message', e => {
    const d = e.data;
    if (e.origin !== location.origin || e.source !== frame.contentWindow || !d || d.vq !== 'handoff') return;
    if (typeof d.url !== 'string' || !d.url.startsWith('/xmas/pro/make.html')) return;
    nextUrl = d.url;
    if (sheet.open && history.state && history.state.maker) { close(false); setTimeout(leave, 400); }   // popstate → leave()
    else { close(true); leave(); }
  });
  addEventListener('popstate', () => { close(true); leave(); });                   // the phone's Back button
}
