// test_share_links.mjs: every maker's link to SEND points at https://vibequiz.online, whatever server the maker runs on
// (localhost, the Wi-Fi test server, live); previews stay on the current server.
//   node xmas/tools/serve.mjs 8765 dist 0.0.0.0   (other shell)
//   node xmas/tools/test_share_links.mjs http://127.0.0.1:8765 http://<wifi-ip>:8765 [port]
import { launch, sleep } from './cdp.mjs';

const bases = process.argv.slice(2).filter(a => /^https?:/.test(a));
let port = +(process.argv.slice(2).find(a => /^\d+$/.test(a)) || 9400), fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const LIVE = 'https://vibequiz.online';

for (const BASE of bases) {
  console.log(`\n== makers opened on ${BASE}`);
  const b = await launch(port++); await b.send('Page.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });

  // the Pro film maker: the WhatsApp button's text carries the link
  await b.goto(`${BASE}/xmas/pro/make.html?to=Anna&from=Chris`);
  let wa = '';
  for (let i = 0; i < 50 && !/#f1\./.test(wa); i++) { await sleep(200); wa = await b.eval(`decodeURIComponent((document.getElementById('waB')||{}).href||'')`); }
  const film = (wa.match(/https?:\/\/\S+#f1\.\S+/) || [''])[0];
  ok(film.startsWith(`${LIVE}/xmas/pro/#f1.`), `Pro film maker: the link to send is ${film.slice(0, 40)}…`);

  // the window-card maker: through to the share step (names from the URL)
  await b.goto(`${BASE}/xmas/window.html?to=Anna&from=Chris`);
  await sleep(800);
  for (let i = 0; i < 6; i++) { await b.eval(`document.getElementById('nextB').click()`); await sleep(500); }
  let box = '';
  for (let i = 0; i < 40 && !box; i++) { await sleep(250); box = await b.eval(`(document.getElementById('linkBox')||{}).value||''`); }
  const prev = await b.eval(`(document.getElementById('previewB')||{}).href||''`);
  ok(box.startsWith(`${LIVE}/xmas/c/`) && box.includes('#'), `window card maker: the link to send is ${box.slice(0, 40)}…`);
  ok(prev.startsWith(`${BASE}/xmas/c/`) && prev.includes('?preview=1#'), `window card maker: the preview stays on this server (${prev.slice(0, 40)}…)`);
  b.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);
