// ui.js: small shared helpers for the New Year pages.
export const $ = id => document.getElementById(id);
/** a site event for Google Analytics (analytics.js vqTrack: fixed names, whitelisted ids only); a no-op where analytics is
 *  not loaded (card links, ad frames) or the visitor is not counted */
export const track = (name, params) => { try { if (window.vqTrack) window.vqTrack(name, params); } catch (e) { /* never break the page */ } };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function toast(t) {
  let e = $('toast');
  if (!e) { e = document.createElement('div'); e.id = 'toast'; e.className = 'toast'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite'); document.body.append(e); }
  e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600);
}
/** copy text; true when it worked */
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); return ok;
  }
}
/** a test clock: ?now=2026-12-31T23:59:50 (local time) shifts Date.now() for the midnight reveal; otherwise real time */
export function clock() {
  const p = new URLSearchParams(location.search).get('now');
  const t = p ? new Date(p).getTime() : NaN;
  const offset = Number.isFinite(t) ? t - Date.now() : 0;
  return () => Date.now() + offset;
}
