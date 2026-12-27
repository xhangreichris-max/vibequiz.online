// test_analytics.mjs: checks analytics.js on every built page, with no browser and nothing sent to Google.
//   npm i --no-save jsdom && node tools/test_analytics.mjs <dist built with a Measurement ID>
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = process.argv[2] || 'dist', SRC = readFileSync(join(DIST, 'analytics.js'), 'utf8');
let bad = 0; const ok = (name, c, extra = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${name}${extra ? ' · ' + extra : ''}`); };
const pages = readdirSync(DIST, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.html')).sort();
const UTM = 'utm_source=pinterest&utm_medium=organic&utm_campaign=newyear2027&utm_content=p02-their-name-in-black-gold';
const PRIVATE = '&to=Emma&from=Jack&msg=SECRETNOTE&dna=SECRETNOTE', HASH = '#n1.U0VDUkVUTk9URQSECRETNOTE';

/** the built page with only analytics.js running → { w, d, sent, lib(), calls() } */
function open(file, { url, zone = 'America/New_York', said, referrer = '' } = {}) {
  let html = readFileSync(join(DIST, file), 'utf8'), tag = '';
  html = html.replace(/<script defer src="\/analytics\.js"([^>]*)><\/script>/, (_, a) => { tag = a; return '@@'; })
    .replace(/<script\b(?![^>]*json)[\s\S]*?<\/script>/g, '').replace(/<link[^>]*>/g, '');
  const head = html.replace('@@', '').replace('</body>', () => (tag ? `<script${tag}>${SRC}</script>` : '') + '</body>');
  const sent = [];
  const dom = new JSDOM(head, { url: url || 'https://vibequiz.online/' + file.replace(/index\.html$/, '') + '?' + UTM + PRIVATE + HASH, referrer: referrer || undefined,
    runScripts: 'dangerously', virtualConsole: new VirtualConsole(), beforeParse(w) {
      const D = w.Intl.DateTimeFormat; w.Intl.DateTimeFormat = function (...a) { const f = new D(...a), r = f.resolvedOptions.bind(f); f.resolvedOptions = () => ({ ...r(), timeZone: zone }); return f; };
      w.fetch = u => { sent.push(String(u)); return Promise.resolve({}); }; w.Response = class {};
      w.navigator.sendBeacon = (u, b) => { sent.push(u + ' ' + (b || '')); return true; };
      if (said) w.localStorage.setItem('vq-analytics', said);
    } });
  const w = dom.window, d = w.document;
  return { w, d, sent, lib: () => [...d.scripts].map(s => s.src).find(s => s.includes('googletagmanager')) || '', calls: () => (w.dataLayer || []).map(a => [...a]) };
}

// 1. every page: public = one config with UTMs and nothing private; private = nothing at all
let pub = 0, priv = 0; const wrong = [];
for (const f of pages) {
  const p = open(f), isPrivate = /(^|\/)(c|ride|ads)\/|^xmas\/pro\/index\.html$/.test(f), log = JSON.stringify(p.calls());
  if (isPrivate) { priv++; if (p.lib() || p.w.gtag || p.w.dataLayer || p.d.getElementById('vq-consent')) wrong.push(f + ' (private, but analytics ran)'); continue; }
  pub++;
  const cfg = p.calls().filter(c => c[0] === 'config'), want = 'https://vibequiz.online/' + f.replace(/index\.html$/, '') + '?' + UTM;
  if (!p.lib() || cfg.length !== 1 || cfg[0][2].page_location !== want || /SECRETNOTE|Emma|Jack|#/.test(log)) wrong.push(f + ' ' + log.slice(0, 300));
}
ok(`${pub} public pages count a visit with its UTMs and no private data; ${priv} private pages do nothing`, !wrong.length && pub > 50 && priv > 10, wrong.join('\n'));

// 2. addresses that could carry a card
let p = open('404.html', { url: 'https://vibequiz.online/newyear/c/%23n1.SECRETNOTE?x=SECRETNOTE' });
ok('a broken card link (404) reports /404.html only', p.calls().find(c => c[0] === 'config')[2].page_location === 'https://vibequiz.online/404.html' && !JSON.stringify(p.calls()).includes('SECRET'));
p = open('newyear/make/index.html', { referrer: 'https://vibequiz.online/xmas/express/?to=Emma' });
ok('referrer loses its query', p.calls().find(c => c[0] === 'config')[2].page_referrer === 'https://vibequiz.online/xmas/express/');

// 3. the WhatsApp button: opens, its own handler runs, Google's outbound-click listener (on document) never sees it
p = open('newyear/make/index.html');
let seen = [], own = 0; p.d.addEventListener('click', e => { const a = e.target.closest('a'); if (a) seen.push(a.href); e.preventDefault(); });
const wa = p.d.getElementById('wa'); wa.href = 'https://wa.me/?text=' + encodeURIComponent('Jack sent you… https://vibequiz.online/newyear/c/#n1.SECRETNOTE');
let stopped = null; wa.addEventListener('click', e => { own++; stopped = e.defaultPrevented; e.preventDefault(); });
wa.click(); wa.click();
ok('WhatsApp click: hidden from Google, still works', own === 2 && stopped === false && !seen.length);
p.d.querySelector('a.brand').click(); ok('other links are left alone', seen.length === 1);

// 4. a hit that holds a card link is dropped; normal hits and other requests pass
const G = 'https://region1.google-analytics.com/g/collect?v=2&en=';
p.w.fetch(G + 'click&ep.link_url=' + encodeURIComponent(wa.href)); p.w.navigator.sendBeacon(G + 'x', 'en=click&ep.link_url=' + encodeURIComponent(wa.href));
ok('Google hits with a card link are dropped', p.sent.length === 0);
p.w.fetch(G + 'page_view&dl=' + encodeURIComponent('https://vibequiz.online/newyear/?' + UTM)); p.w.fetch('https://api.cloudinary.com/x#n1.SECRETNOTE'); p.w.navigator.sendBeacon(G + 'scroll', '');
ok('normal hits and other requests pass', p.sent.length === 3);

const ready = async (...a) => { const p = open(...a); await new Promise(r => setTimeout(r, 20)); return p; };      // after DOMContentLoaded
// 5. Europe: ask first
p = await ready('newyear/index.html', { zone: 'Europe/London' });
ok('UK: bar shown, nothing loaded', !!p.d.getElementById('vq-consent') && !p.lib() && !p.w.dataLayer);
p.d.querySelectorAll('#vq-consent button')[1].click();
ok('UK accept: counts, bar gone, remembered', !!p.lib() && !p.d.getElementById('vq-consent') && p.w.localStorage.getItem('vq-analytics') === 'yes');
p = await ready('newyear/index.html', { zone: 'Europe/Berlin' }); p.d.querySelectorAll('#vq-consent button')[0].click();
ok('EU decline: nothing loaded, remembered', !p.lib() && !p.d.getElementById('vq-consent') && p.w.localStorage.getItem('vq-analytics') === 'no');
for (const z of ['Asia/Kolkata', 'Asia/Calcutta', 'America/Toronto']) { p = await ready('newyear/index.html', { zone: z }); ok(`${z}: counted, no bar`, !!p.lib() && !p.d.getElementById('vq-consent')); }

// 6. the button on the privacy page
p = await ready('privacy/index.html'); const b = p.d.querySelector('[data-analytics-choice]');
ok('privacy button starts as "off"', !b.hidden && b.textContent === 'Turn analytics off');
b.click(); const id = /data-id="([^"]+)"/.exec(readFileSync(join(DIST, 'privacy/index.html'), 'utf8'))[1];
ok('turning it off stops counting', p.w['ga-disable-' + id] === true && b.textContent === 'Turn analytics on');
ok('…and the next page stays off', !open('newyear/index.html', { said: 'no' }).lib());
b.click(); ok('and on again', p.w['ga-disable-' + id] === false && p.calls().filter(c => c[0] === 'config').length === 1);
ok('test copies (other hosts) are not counted', !open('index.html', { url: 'http://localhost:8790/' }).lib());

console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
