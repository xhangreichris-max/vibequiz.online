// test_old_links.mjs: /xmas/ is the SEO hub now. Card-shaped hashes on /xmas/ must still open a card.
//   python -m http.server 8765 --directory dist     (in another terminal)
//   node xmas/tools/test_old_links.mjs
// Builds a real v1, v2 and Pro (v3) payload with js/core/payload.js, opens /xmas/#<payload>, and checks
// where it lands and that the card page did not show its "link looks incomplete" screen.

import { launch, sleep } from './cdp.mjs';
import { pathToFileURL } from 'node:url';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE || 'http://localhost:8765';
const here = dirname(fileURLToPath(import.meta.url));
globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
const { encodeCard, encodePro } = await import(pathToFileURL(join(here, '..', 'public', 'js', 'core', 'payload.js')).href);

const cases = [
  ['v1 window card', '#' + encodeCard({ to: 'Grace', from: 'Sam', occ: 0, verse: true, msg: 1 }), '/xmas/c/'],
  ['v2 window card', '#' + encodeCard({ v: 2, to: 'Anna', from: 'Leo', occ: 1, verse: false, msg: 'Merry Christmas!', variant: 3, seed: 77, region: 'india' }), '/xmas/c/'],
  ['v3 Pro card', '#' + encodePro({ t: 'nativity', to: 'Mary', from: 'John', m: 'silent', s: 42 }), '/xmas/pro/'],
  ['old sender prefill', '?to=Ruth&from=Joel', '/xmas/window.html'],
  ['plain hub', '', '/xmas/'],
  // control: a cut-off v1 link must land on c/ AND show the broken screen (proves the check can fail)
  ['control: cut-off v1', '#' + encodeCard({ to: 'Grace', from: 'Sam', occ: 0, verse: true, msg: 1 }).slice(0, 12), '/xmas/c/', true],
];

const b = await launch(9335);
await b.send('Page.enable'); await b.send('Runtime.enable');
let fail = 0;
for (const [name, suffix, want, expectBroken = false] of cases) {
  await b.goto('about:blank');   // a hash-only change on the same page fires no load event
  await b.goto(BASE + '/xmas/' + suffix);
  await sleep(2500);
  const r = JSON.parse(await b.eval(`JSON.stringify({
    path: location.pathname, hash: location.hash.slice(0, 24),
    broken: (() => { const s = document.getElementById('sBroken') || document.getElementById('broken'); if (!s) return null; const cs = getComputedStyle(s); return !s.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0; })(),
    h1: (document.querySelector('h1') || {}).textContent || '' })`));
  const ok = r.path === want && !!r.broken === expectBroken && (want !== '/xmas/' || /e-card/.test(r.h1));
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(19)} → ${r.path}${r.hash}  broken screen: ${r.broken}`);
}
b.close();
process.exit(fail ? 1 : 0);
