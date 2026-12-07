// pro.js: is this sender on Pro? Payments are not live yet.
// TEMPORARY test unlock (to be replaced by Razorpay): open any page once with ?pro=test → saved in this
// browser (localStorage). ?pro=off removes it. Pro features: voice message, own song.
// Receivers never need Pro: a link with a voice message / song plays for everyone.

const KEY = 'vq-pro';

(function readUrl() {
  try {
    const u = new URL(location.href), v = u.searchParams.get('pro');
    if (v === 'test') localStorage.setItem(KEY, 'test');
    else if (v === 'off') localStorage.removeItem(KEY);
    else return;
    u.searchParams.delete('pro');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (e) { /* storage blocked: stays free */ }
})();

export function isPro() {
  try { return localStorage.getItem(KEY) === 'test'; } catch (e) { return false; }
}
