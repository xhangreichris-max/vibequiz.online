// card2d.js: /xmas/pro/#p3.<…> → the (old) 2D Pro card with the interactive envelope reveal. Loaded by receiver.js
// for p3 links only (film links #f1 open js/film/receive.js).
// Loads only the chosen theme + envelope + the first photo before the first frame.
// Photos: the sender's (link "ph", from Cloudinary) if any, else the church paintings. A sender photo that
// fails (deleted after 60 days, offline…) silently becomes the church painting for that slot.
// Pro audio: a voice message (vo) plays after the signature with a bubble ("Play again"); an own song (mu)
// replaces the carol. Both are fetched as soon as the page opens; if one fails it is silently left out
// (song → the chosen carol).

import { decodePro } from '../core/payload.js';
import { makeUrl, photoUrl, reportUrl, voiceUrl, songUrl } from '../core/site.js';
import { loadTheme, loadEnvelope, churchPhotos, loadImage, THEME_IDS, DEFAULT_THEME } from './themes.js';
import { build, setVoice, VOICE_AFTER_SIG } from './timeline.js';
import { renderSoundtrack, fetchAudio, voiceClipLevel, MUSIC_IDS, DEFAULT_MUSIC } from './audio.js';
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

export async function start() {
  const card = decodePro(location.hash);
  if (!card) { broken(); return; }
  const themeId = THEME_IDS.includes(card.t) ? card.t : DEFAULT_THEME;
  const music = MUSIC_IDS.includes(card.m) ? card.m : DEFAULT_MUSIC;
  document.title = `A Christmas card for ${card.to} ✉️`;
  $('makeB').href = MAKE_URL;
  $('reportB').href = reportUrl(location.href);
  if (FRAMED) document.querySelectorAll('a').forEach(a => { a.target = '_top'; });
  // Pro audio: start downloading now (the envelope + the twist give them time)
  let voiceBuf = null, songBuf = null;
  const voiceP = card.vo ? fetchAudio(voiceUrl(card.vo)).then(b => (voiceBuf = b)) : Promise.resolve(null);
  const songP = card.mu ? fetchAudio(songUrl(card.mu.id, card.mu.s)).then(b => (songBuf = b)) : Promise.resolve(null);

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

  const T = build({ theme, env, to: card.to, from: card.from, msg: card.msg, photos, seed: card.s, voiceDur: card.vd || 0 });
  let player = null;
  slots.forEach((p, i) => p.then(img => { if (img && T.photos[i] !== img) { T.photos[i] = img; if (player) player.redraw(); } }));

  let sound = null, voiceInMix = false, songInMix = false;
  const upTo = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  function mix(v, sg) {
    setVoice(T, v ? v.duration : 0);   // exact length (a missing voice: the card keeps its normal length)
    T.audio = { voice: v, song: sg };
    voiceInMix = !!v; songInMix = !!sg;
    return renderSoundtrack(T, 44100, { music });
  }
  // from the first touch: wait up to 4 s for the song (it plays from the start; longer would mean a silent opening),
  // only 1.5 s for the voice (it plays ~15 s in: a later voice is swapped in below). Still missing → left out
  // (song → the carol; a song that comes later plays on Replay).
  const soundtrack = () => (sound ||= Promise.all([upTo(voiceP, 1500), upTo(songP, 4000)]).then(([v, sg]) => mix(v, sg)));
  // a voice message that arrives late but before its moment: mixed in and swapped in place (same music up to there)
  voiceP.then(v => {
    if (!v || !sound || voiceInMix || !player || player.mode !== 'run') return;
    if (player.time > T.intro + T.sigEnd + VOICE_AFTER_SIG - 2500) return;
    sound = mix(v, songInMix ? songBuf : null);
    player.swapSoundtrack(sound);
  });
  // the soundtrack (carol + sfx files) loads lazily: the player calls soundtrack() on the first touch (seal twist)

  player = createPlayer($('cv'), T, {
    interactive: true,
    sealButton: $('sealB'),
    soundtrack,
    onEnd: () => { $('ends').hidden = false; },
    onFrame: t => voiceBubble(t),
  });
  $('loading').hidden = true;
  voiceP.then(() => player.redraw());   // a final frame already on screen (reduced motion) shows the bubble too
  player.start();

  const mb = $('muteB');
  const paint = () => { mb.textContent = player.muted ? '🔇' : '🔊'; mb.setAttribute('aria-pressed', String(player.muted)); };
  mb.addEventListener('click', () => { player.setMuted(!player.muted); paint(); });
  paint();
  $('replayB').addEventListener('click', () => {
    $('ends').hidden = true; $('voice').hidden = true;
    if ((voiceBuf && !voiceInMix) || (songBuf && !songInMix)) { sound = null; player.resetSoundtrack(); }   // arrived late: in the replay
    player.replay();
  });

  // ---------- the voice message bubble ----------
  const vb = $('voiceB');
  let clipPlaying = false;
  $('voiceT').textContent = `🎙️ ${card.from} sent you a voice message`;
  function voiceBubble(t) {
    if (!voiceBuf) return;
    const at = T.voice ? T.voice.at : T.intro + T.sigEnd + VOICE_AFTER_SIG;
    if (t < at) { $('voice').hidden = true; return; }
    $('voice').hidden = false;
    if (clipPlaying) return;
    const inMix = voiceInMix && T.voice && t < T.voice.at + T.voice.dur && player.mode === 'run' && !player.muted;
    vb.textContent = inMix ? '🔊 Playing…' : (voiceInMix ? '🔁 Play again' : '▶ Play');
    vb.disabled = inMix;
  }
  vb.addEventListener('click', async () => {
    if (!voiceBuf || clipPlaying) return;
    clipPlaying = true; vb.textContent = '🔊 Playing…'; vb.disabled = true;
    player.clipLevel = voiceClipLevel(voiceBuf);
    await player.playClip(voiceBuf);
    clipPlaying = false; vb.disabled = false; vb.textContent = '🔁 Play again';
  });
  addEventListener('hashchange', () => location.reload());
}

export const fail = e => { console.error(e); broken(); };
