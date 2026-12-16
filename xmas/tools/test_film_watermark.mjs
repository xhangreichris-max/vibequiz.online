// test_film_watermark.mjs: the "🎄 Make yours free · vibequiz.online/xmas" pill on the film's final card must appear ONLY
// on the Free video. For each export tier it takes the film options the export really uses (export.js filmOptions),
// renders the final card (t = 29.6 s) and compares the pill's area with the same frame rendered with the pill forced
// off: Free must differ (pill drawn), HD 720p and Full HD 1080p must be identical (no pill). The receiver and the
// maker's preview (createFilm without options) must not show it either.
//
//   node xmas/tools/serve.mjs 8765 dist        (after python build.py), then
//   node xmas/tools/test_film_watermark.mjs
import { launch, sleep } from './cdp.mjs';

const BASE = process.env.BASE || 'http://localhost:8765';
process.env.CHROME_ARGS = (process.env.CHROME_ARGS || '') + ' --use-angle=swiftshader --enable-unsafe-swiftshader';
let fails = 0; const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) fails++; };

const b = await launch(9480);
const errors = []; b.on(m => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
await b.send('Page.enable'); await b.send('Runtime.enable');
try {
  await b.goto(`${BASE}/xmas/pro/make.html`); await sleep(500);
  const r = await b.eval(`(async () => {
    const { createFilm } = await import('${BASE}/xmas/js/film/engine.js');
    const { filmOptions, TIERS } = await import('${BASE}/xmas/js/film/export.js');
    const state = { to: 'Anna', from: 'Chris', msg: 'Merry Christmas!', captions: [], style: 'lanterns', theme: 'velvet', photos: [] };
    /* the pill's box (720×1280 units): x 125..595, y 1213..1263; read at the output size */
    async function pill(opts) {
      const f = await createFilm(opts); f.frame(29.6); const c = opts.canvas, sx = c.width / 720, sy = c.height / 1280;
      const d = c.getContext('2d').getImageData(Math.round(125 * sx), Math.round(1213 * sy), Math.round(470 * sx), Math.round(50 * sy)).data; f.destroy(); return d;
    }
    const diff = (a, b2) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b2[i]) + Math.abs(a[i + 1] - b2[i + 1]) + Math.abs(a[i + 2] - b2[i + 2]) > 30) n++; return n / (a.length / 4); };
    const out = {};
    for (const tier of ['free', 'hd', 'fhd']) {
      const o = filmOptions(tier, document.createElement('canvas'), state);
      const real = await pill(o), off = await pill({ ...o, canvas: document.createElement('canvas'), promo: false }), on = await pill({ ...o, canvas: document.createElement('canvas'), promo: true });
      out[tier] = { promo: o.promo, wm: TIERS[tier].wm, realVsOff: diff(real, off), onVsOff: diff(on, off) };
    }
    const c0 = document.createElement('canvas'), plain = await pill({ canvas: c0, state }), off0 = await pill({ canvas: document.createElement('canvas'), state, promo: false });
    out.preview = { plainVsOff: diff(plain, off0) };
    return out;
  })()`);
  console.log('pill area changed (share of pixels):', JSON.stringify(r));
  check(r.free.onVsOff > .05, `the pill is drawable and detectable (${(r.free.onVsOff * 100).toFixed(1)} % of its box changes)`);
  check(r.free.promo === true && r.free.realVsOff > .05, `Free 480p video: the pill IS on the final card (${(r.free.realVsOff * 100).toFixed(1)} %)`);
  check(r.hd.promo === false && r.hd.realVsOff < .002, `HD 720p (Pro) video: NO pill (${(r.hd.realVsOff * 100).toFixed(2)} %)`);
  check(r.fhd.promo === false && r.fhd.realVsOff < .002, `Full HD 1080p (Pro) video: NO pill (${(r.fhd.realVsOff * 100).toFixed(2)} %)`);
  check(r.preview.plainVsOff < .002, `receiver / maker preview (createFilm default): NO pill (${(r.preview.plainVsOff * 100).toFixed(2)} %)`);
  check(!errors.length, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
} finally { b.close(); }
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
