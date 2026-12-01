// app.js: recipient entry point.
// Real cards:  /xmas/c/<window>/#<payload>      (window from <body data-window>, card from the hash)
// Preview:     /xmas/c/<window>/?preview=1#<payload>   (skips the "do not open until" lobby)
// Dev/demo:    /xmas/c/?w=candle&to=Name&from=Name&v=0&open=2026-12-24T18:00&dev=1

import { initSky } from './core/sparkles.js';
import * as audio from './core/audio.js';
import { startFlow, show, toast } from './core/flow.js';
import { setVerse } from './card/vintage.js';
import { preloadHowler } from './core/sounds.js';
import { loadBg } from './core/layers.js';
import { decodeCard, cleanName } from './core/payload.js';
import { WINDOW_IDS, senderUrl, DEV } from './core/site.js';
import { needsLobby, showLobby } from './core/lobby.js';

const q = new URLSearchParams(location.search);
const pageWin = document.body.dataset.window || '';
const preview = q.get('preview') === '1';

function readCard() {
  const win = WINDOW_IDS.includes(pageWin) ? pageWin : (WINDOW_IDS.includes(q.get('w')) ? q.get('w') : 'stable');
  if (location.hash.length > 1) {
    const p = decodeCard(location.hash);
    if (!p) return { broken: true, window: win };
    return { window: win, to: p.to, from: p.from, occ: p.occ, verseOn: p.verse, message: p.msg, open: p.open, real: true,
             v: p.v, variant: p.variant, region: p.region, hero: p.hero, seed: p.seed };
  }
  if (pageWin || !DEV) return { broken: true, window: win };   // no #payload (demo cards only on the dev machine)
  return {                                        // dev/demo card
    window: win,
    to: cleanName(q.get('to')) || 'Jake',
    from: cleanName(q.get('from')) || 'Emma',
    occ: 0, verseOn: q.get('v') !== '0', message: null,
    open: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(q.get('open') || '') ? q.get('open') : null,
    v: q.get('v2') === '1' ? 2 : 1, variant: Math.max(0, parseInt(q.get('variant') || '0', 10) || 0), region: 'global', hero: null,
  };
}

function fatal(msg) {
  document.querySelector('.stage').innerHTML = `<p class="fatal">${msg}</p>`;
}

function setupMute() {
  const b = document.getElementById('muteB');
  const paint = () => { b.textContent = audio.isMuted() ? '🔇' : '🔊'; b.setAttribute('aria-pressed', String(audio.isMuted())); };
  b.addEventListener('click', () => { audio.unlock(); audio.setMuted(!audio.isMuted()); paint(); });
  paint();
}

function setupDevBar(card) {
  if (!DEV || q.get('dev') !== '1' || card.real) return;
  const bar = document.getElementById('dev');
  bar.classList.remove('hidden');
  const link = w => '?' + new URLSearchParams({ dev: '1', w, to: card.to, from: card.from, v: card.verseOn ? '1' : '0' }).toString();
  WINDOW_IDS.forEach(w => {
    const a = document.createElement('a');
    a.href = link(w); a.textContent = w; if (w === card.window) a.className = 'on';
    bar.appendChild(a);
  });
  const vb = document.createElement('button');
  vb.type = 'button';
  const paint = () => { vb.textContent = card.verseOn ? '📖 verse on' : '📖 verse off'; vb.classList.toggle('on', card.verseOn); };
  vb.addEventListener('click', () => {
    card.verseOn = !card.verseOn; paint(); setVerse(card.verseOn);
    bar.querySelectorAll('a').forEach(a => { a.href = link(a.textContent); });
    history.replaceState(null, '', link(card.window));
    toast(card.verseOn ? 'Verse version' : 'Classic version, no verse');
  });
  paint(); bar.appendChild(vb);
}

async function main() {
  if (!window.gsap) { fatal('Missing vendor/gsap.min.js'); return; }
  const card = readCard();
  initSky();
  setupMute();

  if (card.broken) {
    document.getElementById('brokenMake').href = senderUrl();
    show('sBroken');
    return;
  }

  loadBg(card.window); // start fetching this window's painting early
  setupDevBar(card);
  if (preview) document.getElementById('previewPill').classList.remove('hidden');
  addEventListener('pointerdown', () => audio.unlock(), { once: true, capture: true });

  let mod;
  try {
    mod = await import(`./windows/${card.window}/module.js`);
  } catch (e) {
    console.error(e); fatal('This window could not be loaded. Please try again.'); return;
  }
  preloadHowler(); // library only (36 KB). Sound files start loading on the seal tap (flow.js).

  if (needsLobby(card, preview)) await showLobby(card, mod, { show });
  startFlow(card, mod);
}

main();
