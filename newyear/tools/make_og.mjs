// make_og.mjs: the New Year link-preview images (1200×630 JPEG), rendered in headless Chrome with the site's own fonts
// and the real card component, from a local server on dist/ (python -m http.server <port> --directory dist).
//   node newyear/tools/make_og.mjs [port]   → newyear/public/og/gift.jpg, gallery.jpg, cards/<id>.jpg
// Run after the cards change, then build again. The test browser can never reach the ad host.
import { launch, sleep } from 'file:///C:/Projects/vibequiz.online/xmas/tools/cdp.mjs';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = process.argv[2] || '8790', BASE = `http://127.0.0.1:${PORT}`;
const NY = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(NY, 'public', 'og');
mkdirSync(join(OUT, 'cards'), { recursive: true });
const cards = JSON.parse(readFileSync(join(NY, 'public', 'cards', 'cards.json'), 'utf8')).cards;

const b = await launch(12190);
for (const d of ['Page', 'Runtime']) await b.send(d + '.enable');
await b.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
await b.goto(`${BASE}/newyear/c/`);           // same origin: fonts, card.js and the cards resolve
const css = `<link rel="stylesheet" href="/newyear/css/ny.css"><style>body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(120% 90% at 30% 20%,#2a2014,#0b0908 70%)}
.og{display:flex;align-items:center;gap:56px;height:630px;padding:0 70px;box-sizing:border-box}.og .stage{width:300px;flex:none}
.t{display:flex;flex-direction:column;gap:14px;color:#f6ecd6}.t small{font:500 18px Cinzel,serif;letter-spacing:.24em;color:#e7c983}
.t h1{margin:0;font:500 54px/1.12 Cinzel,serif;letter-spacing:.03em;color:#f3dca0}.t p{margin:0;font:italic 500 32px/1.3 "Cormorant Garamond",serif;color:#e9dcc0}
.t b{font:400 64px/1 "Great Vibes",cursive;color:#f6e2ad}.fan{position:relative;width:470px;height:520px;flex:none}
.fan img{position:absolute;top:30px;width:230px;border-radius:16px;box-shadow:0 20px 50px #000c,0 0 0 1px #e7c98340}</style>`;
async function render(html, script, file) {
  await b.eval(`(()=>{document.head.innerHTML=${JSON.stringify(css)};document.body.innerHTML=${JSON.stringify(html)};document.body.className='';return 1})()`);
  if (script) await b.eval(script);
  await b.eval('document.fonts.ready.then(()=>1)'); await sleep(1600);
  const s = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  writeFileSync(file, Buffer.from(s.data, 'base64')); console.log('  ' + file.replace(NY, 'newyear'));
}
const cardScript = (id, open, cfg) => `(async()=>{const {Card}=await import('/newyear/js/card.js');const {loadCards,asset}=await import('/newyear/js/cards.js');
  const cs=await loadCards();const c=cs.find(x=>x.id===${JSON.stringify(id)})||cs[0];const C=Card(document.getElementById('st'),{});
  C.set(${JSON.stringify(cfg)},c,'');${open ? 'C.showOpen();' : 'C.reset();'}
  await new Promise(r=>{const i=document.querySelector('#st .bg');if(i.complete&&i.naturalWidth)r();else{i.addEventListener('load',r);i.addEventListener('error',r)}});return 1})()`;

// receiver links: a wrapped gift, never the surprise
await render(`<div class="og"><div class="stage" id="st"></div><div class="t"><small>A NEW YEAR GIFT</small><h1>Someone sent you a New Year gift 🎁</h1><p>Tap to open</p></div></div>`,
  cardScript(cards[0].id, false, { who: 'one', to: 'You', from: '', note: '', mode: 'ribbon', music: 'none' }), join(OUT, 'gift.jpg'));
// gallery
const fan = [cards[0], cards[5], cards[11], cards[3]].filter(Boolean).map((c, i) => `<img src="/newyear/cards/${c.thumb}" style="left:${i * 80}px;transform:rotate(${(i - 1.5) * 7}deg);top:${40 + Math.abs(i - 1.5) * 18}px">`).join('');
await render(`<div class="og"><div class="fan">${fan}</div><div class="t"><small>VIBEQUIZ · NEW YEAR 2027</small><h1>Free New Year cards with your names</h1><p>Untie a ribbon, scratch gold foil, or open at midnight.</p></div></div>`, '', join(OUT, 'gallery.jpg'));
// one per card (the card pages /newyear/card/<id>/)
for (const c of cards) {
  await render(`<div class="og"><div class="stage" id="st"></div><div class="t"><small>FREE NEW YEAR 2027 CARD</small><b>${c.name}</b><p>Add their name, a message and a photo. Free, no sign-up.</p><small>VIBEQUIZ.ONLINE/NEWYEAR</small></div></div>`,
    cardScript(c.id, true, { who: 'all', from: 'vibequiz', note: 'Wishing you a bright, kind and happy 2027.', mode: 'ribbon', music: 'none' }), join(OUT, 'cards', c.id + '.jpg'));
}
b.close(); process.exit(0);
