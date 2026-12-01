// ads.js: the only two money slots (skill rule 6). Empty config = the slot stays hidden.
// Used ONLY on the sender's share step and after the card has ended (#ends). Never between the gate
// and the end of the card, never on kids screens, no popunders.
//
// Dev check (laptop / local network only): add ?ads=demo to the page URL to see placeholder slots.

import { DEV } from './site.js';

export const ADS = {
  /** SPONSORED smartlink button. url must be https. */
  smartlink: { url: '', text: '🎁 Christmas gift ideas' },
  /** One native banner (Adsterra style): the invoke.js URL and the id of the container it fills. */
  native: { script: '', container: '' },
};

const DEMO = {
  smartlink: { url: 'https://example.com/', text: '🎁 Christmas gift ideas (demo)' },
  native: { demo: true },
};

const cfg = () => (DEV && new URLSearchParams(location.search).get('ads') === 'demo' ? DEMO : ADS);
const isHttps = u => /^https:\/\/[^\s"'<>]+$/.test(u || '');

let styled = false, nativeUsed = false;
function style() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `
.adbox{width:100%;max-width:340px;margin:10px auto 0;display:flex;flex-direction:column;align-items:center;gap:10px}
.adbox[hidden]{display:none}
.adbox .sponsored{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;text-decoration:none;padding:11px 14px;border-radius:14px;border:1px dashed rgba(201,162,74,.55);background:rgba(201,162,74,.08);color:inherit;font:700 14px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.adbox .sponsored small{flex:none;font:800 9.5px system-ui,sans-serif;letter-spacing:.14em;padding:3px 6px;border-radius:5px;background:rgba(201,162,74,.85);color:#2a1a00}
.adbox .native{width:100%;min-height:0}
.adbox .native.demo{min-height:90px;display:grid;place-items:center;border-radius:12px;border:1px dashed rgba(127,127,127,.6);font:600 12px system-ui,sans-serif;opacity:.75}`;
  document.head.appendChild(s);
}

/**
 * Fill a slot element once: SPONSORED smartlink + (once per page) the native banner.
 * The slot is hidden when nothing is configured.
 */
export function mountAds(slot) {
  if (!slot || slot.dataset.adsMounted) return;
  slot.dataset.adsMounted = '1';
  const c = cfg();
  style();
  slot.classList.add('adbox');
  if (isHttps(c.smartlink.url)) {
    const a = document.createElement('a');
    a.className = 'sponsored';
    a.href = c.smartlink.url; a.target = '_blank'; a.rel = 'sponsored nofollow noopener';
    const tag = document.createElement('small'); tag.textContent = 'SPONSORED';
    const t = document.createElement('span'); t.textContent = c.smartlink.text || 'Sponsored';
    a.append(tag, t);
    slot.appendChild(a);
  }
  if (!nativeUsed && c.native.demo) {
    nativeUsed = true;
    const d = document.createElement('div'); d.className = 'native demo'; d.textContent = 'Native ad slot (demo)';
    slot.appendChild(d);
  } else if (!nativeUsed && isHttps(c.native.script) && /^[\w-]+$/.test(c.native.container || '')) {
    nativeUsed = true;
    const s = document.createElement('script');
    s.async = true; s.setAttribute('data-cfasync', 'false'); s.src = c.native.script;
    const d = document.createElement('div'); d.className = 'native'; d.id = c.native.container;
    slot.append(s, d);
  }
  slot.hidden = !slot.children.length;
}
