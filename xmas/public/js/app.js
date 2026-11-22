// app.js: recipient entry point.
// Phase 1: reads a demo card from the query string (?w=candle&to=Name&from=Name&v=0, plus ?dev=1).
// Phase 3: replace readCard() with decoding of the #payload.

import { initSky } from './core/sparkles.js';
import * as audio from './core/audio.js';
import { startFlow, toast } from './core/flow.js';
import { setVerse } from './card/vintage.js';
import { initSounds } from './core/sounds.js';
import { loadBg } from './core/layers.js';

const IDS = ['stable', 'glass', 'stars', 'candle', 'shepherd', 'cottage', 'city'];
const q = new URLSearchParams(location.search);

function cleanName(s, d) {
  s = (s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  return s || d;
}

function readCard() {
  return {
    window: IDS.includes(q.get('w')) ? q.get('w') : 'stable',
    to: cleanName(q.get('to'), 'Jake'),
    from: cleanName(q.get('from'), 'Emma'),
    verseOn: q.get('v') !== '0',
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
  if (q.get('dev') !== '1') return;
  const bar = document.getElementById('dev');
  bar.classList.remove('hidden');
  const link = w => {
    const p = new URLSearchParams({ dev: '1', w, to: card.to, from: card.from, v: card.verseOn ? '1' : '0' });
    return '?' + p.toString();
  };
  IDS.forEach(w => {
    const a = document.createElement('a');
    a.href = link(w); a.textContent = w; if (w === card.window) a.className = 'on';
    bar.appendChild(a);
  });
  const vb = document.createElement('button');
  vb.type = 'button';
  const paint = () => { vb.textContent = card.verseOn ? '📖 verse on' : '📖 verse off'; vb.classList.toggle('on', card.verseOn); };
  vb.addEventListener('click', () => {
    card.verseOn = !card.verseOn; paint(); setVerse(card.verseOn);
    // keep window links + URL in sync
    bar.querySelectorAll('a').forEach(a => { a.href = link(a.textContent); });
    history.replaceState(null, '', link(card.window));
    toast(card.verseOn ? 'Verse version' : 'Classic version, no verse');
  });
  paint(); bar.appendChild(vb);
}

async function main() {
  if (!window.gsap) { fatal('Missing vendor/gsap.min.js'); return; }
  const card = readCard();
  loadBg(card.window); // start fetching this window's painting while the envelope is shown
  initSky();
  setupMute();
  setupDevBar(card);
  // Unlock audio on the very first touch anywhere (iOS needs a gesture).
  addEventListener('pointerdown', () => audio.unlock(), { once: true, capture: true });
  let mod;
  try {
    mod = await import(`./windows/${card.window}/module.js`);
  } catch (e) {
    console.error(e); fatal('This window could not be loaded. Please try again.'); return;
  }
  initSounds(card.window, mod.sfx || []); // non-blocking; synth until files load
  startFlow(card, mod);
}

main();
