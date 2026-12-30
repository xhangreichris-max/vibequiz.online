// analytics.js: Google Analytics 4 for the public pages. build.py adds this file to a page only when analytics.json has a
// Measurement ID, and never to a private card link (receiver / ride pages). Google gets the page's own fixed address
// (data-page, written at build) plus the utm_* tags and ad click ids, nothing else: no names, messages, drafts or card links.
(function () {
  'use strict';
  var me = document.currentScript, ID = me.dataset.id, PAGE = me.dataset.page, ASK = me.dataset.ask === '1', KEY = 'vq-analytics';
  // internal traffic: open any page with ?vqdev=1 once and this browser is never counted (a flag in localStorage); ?vqdev=0
  // clears it. The vqdev parameter itself is never sent (it is not in KEEP below).
  try {
    var dev = new URLSearchParams(location.search).get('vqdev');
    if (dev === '1') localStorage.setItem('vq-dev', '1'); else if (dev === '0') localStorage.removeItem('vq-dev');
    if (localStorage.getItem('vq-dev') === '1') return;
  } catch (e) { /* private mode: counted as usual */ }
  if (location.hostname !== 'vibequiz.online' || window.top !== window) return;      // not on test copies, not in the maker sheet's iframe

  var KEEP = /^(utm_(source|medium|campaign|term|content|id)|gclid|gbraid|wbraid)$/, q = new URLSearchParams();
  new URLSearchParams(location.search).forEach(function (v, k) { if (KEEP.test(k)) q.append(k, v); });
  var page = {
    page_location: 'https://vibequiz.online' + PAGE + (q.toString() ? '?' + q : ''),
    page_referrer: document.referrer.split(/[?#]/)[0],
    page_title: document.title                                                       // read before any script can put a name in it
  };

  // "Send on WhatsApp" links hold the whole card. Google can count outbound link clicks by itself, so such a click stops at
  // the link (it still opens, and the link's own handlers still run)…
  var SHARE = /^(https?:\/\/([a-z]+\.)?(wa\.me|whatsapp\.com|t\.me)\/|(mailto|sms|whatsapp):)/i;
  ['click', 'auxclick'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && SHARE.test(a.href)) a.addEventListener(type, function (ev) { ev.stopPropagation(); }, { once: true });
    }, true);
  });
  // …and any Google hit that still holds a share or card link is dropped.
  var plain = function (s) { try { return decodeURIComponent(decodeURIComponent(s)); } catch (e) { return s; } };
  var leaks = function (url, body) {
    url = String((url && url.url) || url);
    return /^https:\/\/[^/]*(google-analytics|analytics\.google|googletagmanager|doubleclick)\b/.test(url)
      && /(wa\.me|whatsapp\.com|t\.me)\/|#[\w.~-]{8,}/i.test(plain(url) + ' ' + (typeof body === 'string' ? plain(body) : ''));
  };
  function guard() {
    var f = window.fetch, b = navigator.sendBeacon;
    if (f) window.fetch = function (u, o) { return leaks(u, o && o.body) ? Promise.resolve(new Response(null, { status: 204 })) : f.apply(this, arguments); };
    if (b) navigator.sendBeacon = function (u, d) { return leaks(u, d) ? true : b.apply(navigator, arguments); };
  }

  // the site's own events: only these names, only these parameters, and every value must be a short plain id that matches
  // its pattern (lower case), so a name, message, link or photo id can never be sent, even by mistake. Nothing is sent until
  // the visitor is counted (same consent, same pages: never on card links).
  var EVENTS = {
    card_created: { card_id: /^\d\d-[a-z0-9-]{2,40}$/, reveal: /^(ribbon|bundle|curtain|foil|midnight)$/, rel: /^(mom|dad|friend|love|sibling|colleague|far|funny|everyone)$/ },
    share_click: { method: /^(whatsapp|copy|native|teaser)$/ },
    export_download: { type: /^(mp4|gif|jpg|teaser)$/ },
    wallpaper_download: { id: /^\d\d-[a-z0-9-]{2,60}$/ },
    vision_word_saved: {}
  };
  window.vqTrack = function (name, params) {
    var spec = EVENTS[name]; if (!spec || !on || window['ga-disable-' + ID]) return;
    var out = {};
    for (var k in spec) { var v = String(params && params[k] != null ? params[k] : '').toLowerCase(); if (spec[k].test(v)) out[k] = v; }
    window.gtag('event', name, out);
  };

  var on = false;
  function start() {
    window['ga-disable-' + ID] = false;
    if (on) return; on = true;
    guard();
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    window.gtag('js', new Date());
    window.gtag('set', page);
    window.gtag('config', ID, Object.assign({ allow_google_signals: false, allow_ad_personalization_signals: false }, page));
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function stop() {
    window['ga-disable-' + ID] = true;
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^_ga/.test(n)) ['', '; domain=.vibequiz.online'].forEach(function (d) { document.cookie = n + '=; path=/; max-age=0' + d; });
    });
  }

  // the visitor's choice: 'yes' / 'no' / '' (not asked yet)
  var said = ''; try { said = localStorage.getItem(KEY) || ''; } catch (e) { /* private mode */ }
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* old browser */ }
  var europe = !zone || /^(UTC|Etc\/.*|Europe\/.*|Arctic\/Longyearbyen|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe|Faeroe)|Asia\/(Nicosia|Famagusta)|Africa\/Ceuta|America\/(Cayenne|Guadeloupe|Martinique|Marigot|St_Barthelemy)|Indian\/(Reunion|Mayotte))$/.test(zone);
  function choose(v) { said = v; try { localStorage.setItem(KEY, v); } catch (e) { /* asked again next time */ } if (v === 'yes') start(); else stop(); sync(); }
  var counted = function () { return said === 'yes' || (said !== 'no' && !(ASK && europe)); };
  if (counted()) start();

  function sync() {
    var bar = document.getElementById('vq-consent'); if (bar && said) bar.remove();
    var b = document.querySelector('[data-analytics-choice]');                       // the on / off button on the privacy page
    if (b) { b.hidden = false; b.textContent = counted() ? 'Turn analytics off' : 'Turn analytics on'; b.onclick = function () { choose(counted() ? 'no' : 'yes'); }; }
  }
  function bar() {
    var d = document.createElement('div'), btn = 'flex:1;min-height:44px;border-radius:10px;border:1px solid #1c1a17;background:#fff;color:#1c1a17;font:600 15px system-ui,sans-serif;cursor:pointer';
    d.id = 'vq-consent'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Analytics choice');
    d.style.cssText = 'position:fixed;z-index:60;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;padding:12px 14px;border-radius:14px;background:#faf6f0;color:#1c1a17;border:1px solid #d9d0c3;box-shadow:0 8px 30px #0006;font:400 14px/1.4 system-ui,sans-serif;text-align:left';
    d.innerHTML = '<p style="margin:0 0 10px">Can we count your visit with Google Analytics? It uses cookies. <a href="/privacy/#analytics" style="color:inherit;text-decoration:underline">Privacy</a></p>'
      + '<div style="display:flex;gap:8px"><button type="button" style="' + btn + '">Decline</button><button type="button" style="' + btn + '">Accept</button></div>';
    var b = d.querySelectorAll('button'); b[0].onclick = function () { choose('no'); }; b[1].onclick = function () { choose('yes'); };
    document.body.appendChild(d);
  }
  function ready() { if (!said && ASK && europe) bar(); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
