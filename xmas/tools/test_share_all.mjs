// test_share_all.mjs: every Share / WhatsApp / Copy button on the site (390×844), with what it sends.
// Rule: every one sends a link to our receiver page on https://vibequiz.online, never only a file (and never a
// Cloudinary / blob / video URL as the link). The page's share sheet, clipboard, window.open and wa.me / t.me links
// are recorded (nothing is really shared or opened). Fails if a button sends no https://vibequiz.online link.
//   python build.py && node xmas/tools/serve.mjs 8770 dist   ·   node xmas/tools/test_share_all.mjs [base]
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';

process.env.CHROME_ARGS = ((process.env.CHROME_ARGS || '') + ' --disable-features=AudioServiceOutOfProcess').trim();
const BASE = process.argv[2] || 'http://localhost:8770';
let fails = 0, port = 12400; const rows = [];
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const RECORD = `window.__sent=[];
navigator.share=async d=>{window.__sent.push({via:'share sheet',files:(d&&d.files||[]).map(f=>f.name),text:d&&d.text||'',url:d&&d.url||''});};
navigator.canShare=()=>true;
try{Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__sent.push({via:'copy',text:String(t)})},readText:async()=>''},configurable:true})}catch(e){}
window.open=u=>{window.__sent.push({via:'window.open',url:String(u)});return null};
const _mm=window.matchMedia.bind(window);window.matchMedia=q=>/coarse/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:_mm(q);
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href')||'';if(/^https:\\/\\/(wa\\.me|t\\.me)\\//.test(h)||a.target==='_blank'){window.__sent.push({via:'link',url:a.href});e.preventDefault();}},true);`;

const vq = s => { const d = (() => { try { return decodeURIComponent(s); } catch (e) { return s; } })(); const m = d.match(/https:\/\/vibequiz\.online\/[^\s"'<>]*/); return m ? m[0] : ''; };
function judge(product, button, sent, { download = false } = {}) {
  if (!sent.length && download) { rows.push({ product, button, sends: 'a download only (not a share)', link: '', ok: true }); console.log(`   ${product} · ${button}: a download only (not a share)`); return; }
  if (!sent.length) { rows.push({ product, button, sends: 'nothing recorded', link: '', ok: false }); ok(false, `${product} · ${button}: sent nothing`); return; }
  for (const x of sent) {
    const link = vq(x.url || '') || vq(x.text || '');
    const what = [x.via, x.files && x.files.length ? 'file ' + x.files.join(',') : '', x.text ? 'text ' + JSON.stringify(x.text.slice(0, 120)) : '', x.url && x.via !== 'copy' ? 'url ' + decodeURIComponent(x.url).slice(0, 140) : ''].filter(Boolean).join(' · ');
    const good = !!link && !/res\.cloudinary\.com|^blob:/.test(link);
    rows.push({ product, button, sends: what, link, ok: good });
    ok(good, `${product} · ${button} → ${what}${link ? '   [link: ' + link.slice(0, 70) + ']' : '   [NO vibequiz.online link]'}`);
  }
}
async function open(url) {
  const b = await launch(port++); const errors = [];
  b.on(m => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  for (const d of ['Runtime', 'Page']) await b.send(d + '.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORD });
  if (url) await b.goto(url);
  const press = async (product, button, js, opt) => { await b.eval('window.__sent=[]'); const r = await b.eval(`(()=>{const e=${js};if(!e)return false;e.click();return true})()`); if (!r) { ok(false, `${product} · ${button}: button not found`); return; } await sleep(opt && opt.wait || 900);
    if (opt && opt.upTo) for (let t = 0; t < opt.upTo && !(await b.eval('window.__sent.length')); t += 500) await sleep(500); judge(product, button, await b.eval('window.__sent'), opt); };
  const until = async (js, ms = 30000) => { for (let t = 0; t < ms; t += 300) { if (await b.eval(js)) return true; await sleep(300); } return false; };
  return { b, errors, press, until };
}
const q = s => `document.querySelector(${JSON.stringify(s)})`;
const byText = (sel, re) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>${re}.test(e.textContent))`;
const tok = p => Buffer.from(JSON.stringify({ v: 1, exp: Math.floor(Date.now() / 1000) + 864e3, ...p })).toString('base64url') + '.test';

// 1. free window card maker: the share step
{ const P = 'Window card maker (free)'; console.log(`\n== ${P}`);
  // localhost: the dev shortcut to the share step; the live site: through the maker's own steps
  const { b, press, until } = await open(BASE.includes('localhost') ? `${BASE}/xmas/window.html?dev=share&to=Anna&from=Chris&w=stable&static=1` : `${BASE}/xmas/window.html`);
  if (!BASE.includes('localhost')) {
    await sleep(2500);
    await b.eval(`(()=>{for(const [i,v] of [['to','Anna'],['from','Chris']]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()`);
    for (let i = 0; i < 10 && !(await b.eval(`!document.getElementById('shareB').classList.contains('hidden')`)); i++) { await b.eval(`document.getElementById('nextB').click()`); await sleep(900); }
  }
  await until(`/ready|✓/i.test((${q('#gifStat')}||{}).textContent||'')`, 60000); await sleep(800);
  await press(P, 'Share card', q('#shareB'));
  await press(P, 'WhatsApp', q('#waB'));
  await press(P, 'Send link separately', q('#sepB'), { wait: 1500 });
  await press(P, 'Telegram', q('#tgB'));
  await press(P, 'Copy', q('#copyB'));
  await press(P, 'Save GIF', q('#saveB'), { download: true });
  b.close(); }
// 2. Christmas Eve Express maker (free): the ready screen
{ const P = 'Christmas Eve Express maker (free)'; console.log(`\n== ${P}`);
  const { b, press, until } = await open(`${BASE}/xmas/express/`); await sleep(1800);
  await b.eval(`(()=>{for(const [i,v] of [['to','Aanya'],['from','Chris']]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}})()`);
  await b.eval(`${q('#xpGo')}.click()`); await until(`!document.getElementById('xpDone').hidden`, 20000);
  await press(P, 'Send on WhatsApp', q('#xpWa'));
  await press(P, 'Copy', q('#xpCopy'));
  await press(P, 'Share', q('#xpShare'));
  b.close(); }
// 3. Family Express maker (paid ride; this browser holds a stand-in card token: no payment, no upload)
{ const P = 'Family Express maker'; console.log(`\n== ${P}`);
  const { b, press, until } = await open(null);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!sessionStorage.getItem('t-seed')){sessionStorage.setItem('t-seed','1');localStorage.setItem('vq-pay',JSON.stringify({cards:{'424242':'${tok({ t: 'card', card: '424242', fam: 1 })}'},family:null,left:null,drafts:{}}));localStorage.setItem('vq-fam-draft',JSON.stringify({fam:'The Lees',from:'Dad',m:[{n:'Daniel',role:'',line:'',ph:null},{n:'Grace',role:'',line:'',ph:null}],xOn:false,x:{n:'',line:'',ph:null},fp:null,mem:[],letter:'Hi',s:424242}))}}catch(e){}` });
  await b.goto(`${BASE}/xmas/family/`); await sleep(2000);
  await b.eval(`${q('#fmSteps button[data-go="5"]')}.click()`); await sleep(300); await b.eval(`${q('#fNext')}.click()`);
  await until(`!document.getElementById('fDone').hidden`, 20000);
  await press(P, 'Send on WhatsApp', byText('#fDone a', '/WhatsApp/'));
  await press(P, 'Copy link', byText('#fDone button', '/Copy/'));
  await press(P, 'Share…', byText('#fDone button', '/Share/'));
  b.close(); }
// 4. Pro film maker (and Family Pack cards: the same maker): link buttons; the video done screen is test_share_pro.mjs
let filmLink = '';
{ const P = 'Pro film maker'; console.log(`\n== ${P}`);
  const { b, press } = await open(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`); await sleep(3500);
  await press(P, 'Send link on WhatsApp', q('#waB'));
  filmLink = vq(await b.eval(`document.getElementById('waB').href`));   // the full link (the log line is cut short)
  await press(P, 'Copy the link', q('#copyB'), { wait: 1500 });
  b.close(); }
// 5. Pro film receiver: Save card (the keepsake on the share sheet)
{ const P = 'Pro film receiver'; console.log(`\n== ${P}`);
  const { b, press } = await open(filmLink.replace('https://vibequiz.online', BASE)); await sleep(9000);   // the film page builds its card first (slower on the live site)
  await press(P, 'Save card', q('#saveB'), { wait: 2000, upTo: 12000 });   // the keepsake PNG takes a few seconds
  console.log(`   receiver page: Make your own → ${await b.eval(`(${q('#makeB')}||{}).href||'missing'`)}`);
  b.close(); }
// 6. Christmas wishes + Bible verses pages
{ const P = 'Wishes page'; console.log(`\n== ${P}`);
  const { b, press } = await open(`${BASE}/xmas/wishes/friends/`); await sleep(2000);
  await press(P, 'WhatsApp (a wish)', q('.item-acts a[href^="https://wa.me"]'));
  await press(P, 'Copy (a wish)', q('[data-copy]'));
  b.close(); }
{ const P = 'Bible verses page'; console.log(`\n== ${P}`);
  const { b, press } = await open(`${BASE}/xmas/bible-verses/`); await sleep(2000);
  await press(P, 'WhatsApp (a verse)', q('.item-acts a[href^="https://wa.me"]'));
  await press(P, 'Copy (a verse)', q('[data-copy]'));
  await press(P, 'Share as verse card', q('[data-vimg]'), { wait: 3000 });
  b.close(); }
// 7. a quiz: the result's Share
{ const P = 'Quiz (what bird am I)'; console.log(`\n== ${P}`);
  const { b, press } = await open(`${BASE}/what-bird-am-i/`); await sleep(2500);
  for (let i = 0; i < 80 && await b.eval(`document.getElementById('results-app').hidden`); i++) { await b.eval(`(()=>{const t=[...document.querySelectorAll('.answer-tile')].find(e=>e.offsetParent);if(t)t.click()})()`); await sleep(350); }
  await sleep(1500);
  console.log('   result showing: ' + !(await b.eval(`document.getElementById('results-app').hidden`)) + ', share buttons: ' + await b.eval(`[...document.querySelectorAll('#results-app button')].map(x=>x.className+':'+x.textContent.trim().slice(0,20)).join(' | ')`));
  await press(P, 'Share my result', q('#results-app .btn-share, #results-app .archetype-share-btn'));
  b.close(); }
// 8. receiver pages: each plays its card / film / ride and has a make-your-own
{ console.log('\n== receiver pages: make your own');
  const { b } = await open(null);
  for (const [name, url, sel] of [['Family Express ride', '/xmas/family/ride/', '#mkown'], ['Christmas Eve Express ride', '/xmas/express/ride/#e1.x', '#mk'], ['Window card', '/xmas/c/stable/', '#makeB'], ['Pro film', '/xmas/pro/', '#makeB']]) {
    await b.goto(BASE + url); await sleep(1800);
    const h = await b.eval(`(${q(sel)}||{}).getAttribute?(${q(sel)}).getAttribute('href'):null`);
    ok(!!h, `${name}: "make your own" (${sel}) → ${h}`);
  }
  b.close(); }
writeFileSync('share-audit.json', JSON.stringify(rows, null, 1));
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
