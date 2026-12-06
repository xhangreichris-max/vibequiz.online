// receiver.js: /xmas/pro/#p3.<…> → the Pro card with the interactive envelope reveal.
// Loads only the chosen theme + envelope + the first photo before the first frame.

import { decodePro } from '../core/payload.js';
import { makeUrl } from '../core/site.js';
import { loadTheme, loadEnvelope, churchPhotos, loadImage, THEME_IDS, DEFAULT_THEME } from './themes.js';
import { build } from './timeline.js';
import { renderSoundtrack, MUSIC_IDS, DEFAULT_MUSIC } from './audio.js';
import { createPlayer } from './player.js';
import { loadFonts } from './fonts.js';

const $ = s => document.getElementById(s);
const ROOT = new URL('../../', import.meta.url);

/** "Make your own card" target: the Pro sender. */
const MAKE_URL = makeUrl();
/** Embedded in an SEO page (iframe): links leave the frame. */
const FRAMED = window.top !== window.self;

function broken() {
  $('cw').hidden = true; $('muteB').hidden = true; $('broken').hidden = false;
}

async function main() {
  const card = decodePro(location.hash);
  if (!card) { broken(); return; }
  const themeId = THEME_IDS.includes(card.t) ? card.t : DEFAULT_THEME;
  const music = MUSIC_IDS.includes(card.m) ? card.m : DEFAULT_MUSIC;
  document.title = `A Christmas card for ${card.to} ✉️`;
  $('makeB').href = MAKE_URL;
  if (FRAMED) document.querySelectorAll('a').forEach(a => { a.target = '_top'; });

  const [theme, env, files] = await Promise.all([loadTheme(themeId), loadEnvelope(), churchPhotos(card.s, 3)]);
  const photos = files.map(() => null);
  const first = files[0] ? loadImage(new URL(files[0], ROOT).href) : Promise.resolve(null);
  await Promise.all([first.then(i => { photos[0] = i; }), loadFonts([card.to, card.from, card.msg])]);

  const T = build({ theme, env, to: card.to, from: card.from, msg: card.msg, photos, seed: card.s });
  // the other photos arrive while the envelope is on screen (the reel needs them ~8 s in)
  let player = null;
  files.slice(1).forEach((f, i) => loadImage(new URL(f, ROOT).href).then(img => { T.photos[i + 1] = img; if (player) player.redraw(); }));

  let sound = null;
  const soundtrack = () => (sound ||= renderSoundtrack(T, 44100, { music }));
  // the soundtrack (carol + sfx files) loads lazily: the player calls soundtrack() on the first touch (seal twist)

  player = createPlayer($('cv'), T, {
    interactive: true,
    sealButton: $('sealB'),
    soundtrack,
    onEnd: () => { $('ends').hidden = false; },
  });
  $('loading').hidden = true;
  player.start();

  const mb = $('muteB');
  const paint = () => { mb.textContent = player.muted ? '🔇' : '🔊'; mb.setAttribute('aria-pressed', String(player.muted)); };
  mb.addEventListener('click', () => { player.setMuted(!player.muted); paint(); });
  paint();
  $('replayB').addEventListener('click', () => { $('ends').hidden = true; player.replay(); });
  addEventListener('hashchange', () => location.reload());
}

main().catch(e => { console.error(e); broken(); });
