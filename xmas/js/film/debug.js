// debug.js: a small overlay for phone tests, only with ?debug=1 in the address (loaded on demand, never otherwise).
// Shows: fps (frames drawn in the last second) and the slowest frame, navigator.deviceMemory and whether the low-memory
// mode is on, CPU cores, the GPU, whether the page is a secure context (needed for video export / copy / share),
// WebCodecs video + audio encoders, and the last error (uncaught errors, rejected promises, console.error).
// Tap it to make it small or big again. Screenshot it to report.

const box = document.createElement('div');
box.setAttribute('aria-hidden', 'true');
box.style.cssText = 'position:fixed;left:6px;top:calc(6px + env(safe-area-inset-top,0px));z-index:99999;max-width:min(92vw,330px);padding:6px 8px;border-radius:8px;'
  + 'background:rgba(0,0,0,.78);color:#b8ffb8;font:600 11px/1.35 ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-word;pointer-events:auto';
document.body.appendChild(box);
let small = false;
box.addEventListener('click', () => { small = !small; });

let lastErr = 'none';
const note = m => { lastErr = `${new Date().toTimeString().slice(0, 8)} ${String(m).slice(0, 220)}`; };
addEventListener('error', e => note(e.message || (e.target && e.target.src ? 'failed to load ' + e.target.src : 'error')), true);
addEventListener('unhandledrejection', e => note('promise: ' + (e.reason && (e.reason.message || e.reason)) ));
const ce = console.error; console.error = (...a) => { note(a.map(x => (x && x.message) || x).join(' ')); ce.apply(console, a); };

const mem = navigator.deviceMemory, lite = (mem || 8) <= 4;
const gpu = (() => { try { const g = document.createElement('canvas').getContext('webgl'), d = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? (d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'WebGL ok') : 'NO WebGL'; } catch (e) { return 'NO WebGL'; } })();
const ua = navigator.userAgent, inApp = /; wv\)|FBAN|FBAV|Instagram|WhatsApp/.test(ua) ? ' (in-app browser)' : '';

let frames = 0, worst = 0, last = performance.now(), fps = 0, slow = 0, tick = performance.now();
function loop(now) {
  frames++; worst = Math.max(worst, now - last); last = now;
  if (now - tick >= 1000) { fps = Math.round(frames * 1000 / (now - tick)); slow = Math.round(worst); frames = 0; worst = 0; tick = now; paint(); }
  requestAnimationFrame(loop);
}
function paint() {
  const film = (window.__filmRx && window.__filmRx.film) || (window.__maker && window.__maker.film);
  const t = film && film.time ? film.time() : -1;
  box.textContent = small ? `${fps} fps · tap` : [
    `🐞 vibequiz debug · tap to shrink`,
    `fps ${fps} · slowest frame ${slow} ms${t >= 0 ? ` · film ${t.toFixed(1)} s` : ''}`,
    `deviceMemory ${mem == null ? 'n/a' : mem + ' GB'} · low-memory mode ${lite ? 'ON (24 fps export, fewer particles)' : 'off'}`,
    `cores ${navigator.hardwareConcurrency || '?'} · DPR ${devicePixelRatio} · ${innerWidth}×${innerHeight}`,
    `GPU ${gpu}`,
    `secure context ${isSecureContext ? 'yes' : 'NO (export/copy/share off)'} · VideoEncoder ${'VideoEncoder' in window ? 'yes' : 'no'} · AudioEncoder ${'AudioEncoder' in window ? 'yes' : 'no'}`,
    `film WebGL ${film ? (film.ok ? 'ok' : 'FAILED (keepsake fallback)') : '–'}${inApp}`,
    `last error: ${lastErr}`,
  ].join('\n');
}
paint(); requestAnimationFrame(loop);
