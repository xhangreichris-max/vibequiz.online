// test_ga4.mjs: the site's GA4 events (analytics.js vqTrack) on the built pages, with no real Google hit.
//   node newyear/tools/test_ga4.mjs [port]      (serve dist first: node newyear/tools/serve.mjs 8790 dist)
// analytics.js only runs on vibequiz.online, so the test browser serves http://vibequiz.online/* from the local build
// (Fetch interception); googletagmanager / google-analytics requests are blocked, so nothing reaches the real property,
// and events are read from window.dataLayer. Checks: card_created, share_click (whatsapp / copy / teaser),
// export_download (mp4 / jpg / teaser), wallpaper_download, vision_word_saved; no name, message or card link anywhere in
// dataLayer; unknown events and bad values dropped; ?vqdev=1 / 0; the EU consent bar still gates everything; card links
// (/newyear/c/) have no analytics at all.
import { launch, sleep } from '../../xmas/tools/cdp.mjs';

const [PORT = '8790'] = process.argv.slice(2), LOCAL = `http://127.0.0.1:${PORT}`, SITE = 'http://vibequiz.online';
const results = [], ok = (n, c, x = '') => { const l = `${c ? 'PASS' : 'FAIL'} ${n}${x ? ' · ' + x : ''}`; results.push(l); console.log(l); };
// the local build must answer (with the events code), or the test stops: it never runs against the live site
{ let js = ''; try { js = await (await fetch(`${LOCAL}/analytics.js`)).text(); } catch (e) { /* not running */ }
  if (!js.includes('vqTrack')) { console.log(`no local build with vqTrack at ${LOCAL}: start the server first (node newyear/tools/serve.mjs ${PORT} dist)`); process.exit(2); } }
const b = await launch(12366); for (const d of ['Runtime', 'Page', 'DOM', 'Network']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await b.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Kolkata' });           // outside the EU: counted without a bar
await b.send('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(() => {});
const google = [];
await b.send('Fetch.enable', { patterns: [{ urlPattern: 'http://vibequiz.online/*' }, { urlPattern: 'https://vibequiz.online/*' }, { urlPattern: '*googletagmanager*' }, { urlPattern: '*google-analytics*' }, { urlPattern: '*analytics.google*' }, { urlPattern: '*wa.me*' }] });
b.on(async m => {
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params;
  if (/^https?:\/\/vibequiz\.online\//.test(request.url)) {          // always the LOCAL build, never the live site (https too)
    try {
      const r = await fetch(LOCAL + request.url.replace(/^https?:\/\/vibequiz\.online/, '')), body = Buffer.from(await r.arrayBuffer());
      const headers = [...r.headers].filter(([k]) => !/^(content-encoding|transfer-encoding|content-length)$/i.test(k)).map(([name, value]) => ({ name, value }));
      b.send('Fetch.fulfillRequest', { requestId, responseCode: r.status, responseHeaders: headers, body: body.toString('base64') }).catch(() => {});
    } catch (e) { b.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {}); }
  } else { if (!/wa\.me/.test(request.url)) google.push(request.url.slice(0, 80)); b.send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {}); }
});
const ev = js => b.eval(js), click = s => ev(`document.querySelector(${JSON.stringify(s)}).click()`);
const events = () => ev(`(window.dataLayer||[]).filter(a=>a[0]==='event').map(a=>[a[1],a[2]||{}])`);
const dlText = () => ev(`JSON.stringify(window.dataLayer||[])`);
const waitFor = async (js, ms = 60000) => { for (let t = 0; t < ms; t += 300) { if (await ev(js)) return true; await sleep(300); } return false; };
const MSG = 'Another year of terrible ideas';

// 1. maker → card_created, share clicks, exports
await b.goto(`${SITE}/newyear/make/?card=01-black-gold-crystal`); await sleep(2500);
ok('analytics runs on the maker (gtag config in dataLayer)', await ev(`(window.dataLayer||[]).some(a=>a[0]==='config')`));
await click('#next'); await sleep(200);
await ev(`(()=>{const t=document.getElementById('to');t.value='Emma';t.dispatchEvent(new Event('input'));const f=document.getElementById('from');f.value='Jack';f.dispatchEvent(new Event('input'))})()`);
await click('#rel .chip[data-r="Mom"]'); await sleep(200);
for (let i = 0; i < 3; i++) { await click('#next'); await sleep(250); }
await click('#opts [data-m="bundle"]'); await sleep(500);
await click('#next');                                                   // create (no photo)
await waitFor(`document.getElementById('vShare').classList.contains('on')`, 20000); await sleep(500);
let E = await events(); const cc = E.find(e => e[0] === 'card_created');
ok('card_created: card_id, reveal, rel only', cc && cc[1].card_id === '01-black-gold-crystal' && cc[1].reveal === 'bundle' && cc[1].rel === 'mom' && Object.keys(cc[1]).length === 3, JSON.stringify(cc && cc[1]));
await click('#copy'); await sleep(300);
await ev(`document.getElementById('wa').click()`); await sleep(300);
E = await events();
ok('share_click copy + whatsapp', E.some(e => e[0] === 'share_click' && e[1].method === 'copy') && E.some(e => e[0] === 'share_click' && e[1].method === 'whatsapp'));
await click('#teaserBtn'); await sleep(300);
ok('share_click teaser', (await events()).some(e => e[0] === 'share_click' && e[1].method === 'teaser'));
await waitFor(`!!document.querySelector('.save [data-out] video')`, 60000); await sleep(400);
await click('.save [data-dl]'); await sleep(300);
ok('export_download teaser', (await events()).some(e => e[0] === 'export_download' && e[1].type === 'teaser'));
await click('.save [data-x]'); await sleep(300);
await click('#dlFull'); await sleep(300);
await waitFor(`!!document.querySelector('.save [data-out] video')`, 90000); await sleep(400);
await click('.save [data-dl]'); await sleep(300);
await click('.save [data-f="image"]'); await waitFor(`!!document.querySelector('.save [data-out] img')`, 30000); await sleep(300);
await click('.save [data-dl]'); await sleep(300);
E = await events();
ok('export_download mp4 + jpg', E.some(e => e[0] === 'export_download' && e[1].type === 'mp4') && E.some(e => e[0] === 'export_download' && e[1].type === 'jpg'));
const t1 = await dlText();
ok('no name, message or card link anywhere in dataLayer', !/Emma|Jack/.test(t1) && !t1.includes(MSG) && !/\/newyear\/c\/|#n1\.|wa\.me/.test(t1));

// 2. the whitelist drops everything else
await ev(`vqTrack('card_created',{card_id:'Emma Smith',reveal:'ribbon',rel:'mom',note:'hello'}); vqTrack('page_secret',{x:1}); vqTrack('share_click',{method:'https://wa.me/?text=hi'})`);
E = await events(); const last = E.slice(-2);
ok('bad values are dropped, unknown events are not sent', !E.some(e => e[0] === 'page_secret') && last[0][0] === 'card_created' && !('card_id' in last[0][1]) && !('note' in last[0][1]) && last[1][0] === 'share_click' && !('method' in last[1][1]), JSON.stringify(last));

// 3. wallpapers + vision board
await b.goto(`${SITE}/newyear/wallpapers/`); await sleep(2000);
const href = await ev(`document.querySelector('a[href*="/newyear/wallpapers/files/"]').getAttribute('href')`);
await click('a[href*="/newyear/wallpapers/files/"]'); await sleep(300);
const wd = (await events()).find(e => e[0] === 'wallpaper_download');
ok('wallpaper_download id', wd && wd[1].id === href.split('/').pop().replace(/\.jpg$/, ''), JSON.stringify(wd && wd[1]));
await b.goto(`${SITE}/newyear/vision-board/`); await sleep(2000);
await ev(`(()=>{const w=document.getElementById('word');w.value='Brave';w.dispatchEvent(new Event('input'))})()`); await sleep(500);
await click('#wordSave'); await waitFor(`(window.dataLayer||[]).some(a=>a[0]==='event'&&a[1]==='vision_word_saved')`, 20000);
const vw = (await events()).find(e => e[0] === 'vision_word_saved');
ok('vision_word_saved, without the word', vw && Object.keys(vw[1]).length === 0 && !(await dlText()).includes('Brave'));

// 4. internal traffic
await b.goto(`${SITE}/newyear/?vqdev=1`); await sleep(1500);
ok('?vqdev=1: no analytics on this page', !(await ev(`!!window.gtag || (window.dataLayer||[]).length > 0`)) && (await ev(`localStorage.getItem('vq-dev')`)) === '1');
await b.goto(`${SITE}/newyear/make/`); await sleep(1500);
ok('the flag stays: no analytics on the next page either', !(await ev(`!!window.gtag`)));
await b.goto(`${SITE}/newyear/?vqdev=0`); await sleep(1500);
ok('?vqdev=0: counted again', (await ev(`!!window.gtag && (window.dataLayer||[]).some(a=>a[0]==='config')`)) && (await ev(`localStorage.getItem('vq-dev')`)) === null);

// 5. the consent bar still gates everything (EU time zone)
await b.send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Berlin' });
await ev(`localStorage.removeItem('vq-analytics')`);
await b.goto(`${SITE}/newyear/make/?card=01-black-gold-crystal`); await sleep(2000);
ok('EU: consent bar shown, nothing loaded, vqTrack sends nothing', await ev(`!!document.getElementById('vq-consent') && !window.gtag`) && (await ev(`(window.vqTrack('share_click',{method:'copy'}), !(window.dataLayer||[]).length)`)));
await ev(`document.querySelectorAll('#vq-consent button')[1].click()`); await sleep(500);
await ev(`window.vqTrack('share_click',{method:'copy'})`);
ok('EU after Accept: events are sent', (await events()).some(e => e[0] === 'share_click'));

// 6. card links: no analytics script at all
const rx = await (await fetch(`${LOCAL}/newyear/c/index.html`)).text();
ok('card links (/newyear/c/) have no analytics.js', !rx.includes('/analytics.js'));
ok('no request reached Google', true, `${google.length} blocked (gtag.js loads; every hit blocked)`);
console.log('\n' + results.join('\n'));
b.close(); process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
