// receiver.js: /xmas/pro/#p3.<…> → the Pro card with the interactive envelope reveal.
// Loads only the chosen theme + envelope + the first photo before the first frame.
// Photos: the sender's (link "ph", from Cloudinary) if any, else the church paintings. A sender photo that
// fails (deleted after 60 days, offline…) silently becomes the church painting for that slot.

import { decodePro } from '../core/payload.js';
import { makeUrl, photoUrl, reportUrl } from '../core/site.js';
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
  $('reportB').href = reportUrl(location.href);
  if (FRAMED) document.querySelectorAll('a').forEach(a => { a.target = '_top'; });

  const ph = card.ph || [];
  const n = ph.length || 3;
  const [theme, env, files] = await Promise.all([loadTheme(themeId), loadEnvelope(), churchPhotos(card.s, n)]);
  const church = i => (files[i] ? loadImage(new URL(files[i], ROOT).href) : Promise.resolve(null));
  /** slot i: the sender's photo, else (missing / deleted / failed) the church painting */
  const slot = i => (ph[i] ? loadImage(photoUrl(ph[i]), { cors: true }).then(img => img || church(i)) : church(i));
  const slots = Array.from({ length: n }, (_, i) => slot(i));
  const photos = Array.from({ length: n }, () => null);
  // wait for the first photo, but never more than 4 s (slow network): the envelope comes first anyway,
  // and the reel only shows once the seal is open; a late photo fills in when it arrives
  const first = slots[0].then(i => { photos[0] = i; });
  await Promise.all([Promise.race([first, new Promise(r => setTimeout(r, 4000))]), loadFonts([card.to, card.from, card.msg])]);

  const T = build({ theme, env, to: card.to, from: card.from, msg: card.msg, photos, seed: card.s });
  let player = null;
  slots.forEach((p, i) => p.then(img => { if (img && T.photos[i] !== img) { T.photos[i] = img; if (player) player.redraw(); } }));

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
