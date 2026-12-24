// share.js: every way to send the card (references/share-gif.md "Share order").
// Rule: before any share/save, the caption (with the link) is copied, so the sender can paste it as the caption.


/** Caption template from share-gif.md. */
export function caption(to, link) {
  return `🎄 ${to}, I made you something.\nOpen it when you have a quiet minute. Sound on 🔊\n${link}`;
}

export const waUrl = text => 'https://wa.me/?text=' + encodeURIComponent(text);
export const tgUrl = (link, text) => 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text);

let toastFn = m => console.log(m);
export function setToast(fn) { toastFn = fn; }

/** Copy text. Starts synchronously (keeps the tap's user activation for a following navigator.share). */
export function copy(text, msg = null) {
  const done = () => { if (msg) toastFn(msg); };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove(); done();
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  } catch (e) { fallback(); }
}

const COPIED = 'Link copied — paste it as the caption';
const canShareFile = f => !!(f && navigator.canShare && navigator.canShare({ files: [f] }));

/**
 * "Share card": Web Share with the GIF file + caption. No file sharing (desktop) → wa.me with the caption.
 * Returns 'shared' | 'wa' | 'cancelled'.
 */
export async function shareCard({ file, text }) {
  copy(text, COPIED);
  if (canShareFile(file)) {
    try { await navigator.share({ files: [file], text }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  window.open(waUrl(text), '_blank', 'noopener');
  return 'wa';
}

/** "Send link separately", step 1: the GIF alone (then the caller offers step 2: the link as its own message). */
export async function shareFileOnly(file, text) {
  copy(text, COPIED);
  if (!canShareFile(file)) return 'nofile';
  try { await navigator.share({ files: [file], text }); return 'shared'; }   // never the file alone: the caption carries the link
  catch (e) { return e && e.name === 'AbortError' ? 'cancelled' : 'error'; }
}

/** Save the GIF (download; on iPhone it opens and can be long-pressed). Caption copied first. */
export function saveFile(blob, name, text) {
  copy(text, COPIED);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/** A small popup with the link as a QR code (drawn locally, no network). */
export async function showQR(link, to) {
  const { drawQR } = await import('./qr.js');   // loaded only when asked for
  let ov = document.getElementById('qrOv');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'qrOv'; ov.className = 'qr-ov';
    ov.innerHTML = '<div class="qr-sheet" role="dialog" aria-modal="true" aria-label="QR code"><b class="qr-t"></b><canvas class="qr-cv"></canvas><small>Let them scan this with their phone camera.</small><button type="button" class="btn small">Close</button></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.tagName === 'BUTTON') ov.classList.remove('on'); });
  }
  ov.querySelector('.qr-t').textContent = `Card for ${to}`;
  try { drawQR(ov.querySelector('.qr-cv'), link, 5); }
  catch (e) { toastFn('This link is too long for a QR code'); return; }
  ov.classList.add('on');
}
