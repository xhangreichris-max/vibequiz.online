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

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied. Paste it anywhere.'); }
  catch (e) { toast('Press and hold the text to copy it.'); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) copyText(b.dataset.copy); });

/** Show the sticky bar once `trigger` (the top CTA) has scrolled away; hide it again over the footer. */
export function stickyCta(trigger) {
  const bar = $('stickyCta'), foot = document.querySelector('.foot');
  if (!bar || !trigger) return;
  let topSeen = true, footSeen = false;
  const link = bar.querySelector('a');
  const set = () => { const on = !topSeen && !footSeen; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', !on); link.tabIndex = on ? 0 : -1; };
  new IntersectionObserver(([en]) => { topSeen = en.isIntersecting || en.boundingClientRect.top > 0; set(); }).observe(trigger);
  if (foot) new IntersectionObserver(([en]) => { footSeen = en.isIntersecting; set(); }).observe(foot);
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
