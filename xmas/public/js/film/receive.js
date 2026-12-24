// receive.js: /xmas/pro/#f1.<…> → the 3D film card for the receiver.
// 1. The poster appears at once: the theme cover with the recipient's name (2D, no Three.js) and "▶ Tap to open";
//    a tap anywhere on it starts the film (a tap is needed for sound).
// 2. Meanwhile the photos (Cloudinary, as the sender uploaded them: already brightened), the voice message, the own
//    song and the film engine load in the background, on a second canvas, so the cover never blanks.
// 3. The film plays 30 s, then ends on the keepsake (a voice message plays over it from 27.6 s and the frame holds) with
//    🎁 Send <sender> a card back (the maker with the names swapped: the main loop, the biggest button) ·
//    💾 Save card (PNG) · 🎄 Make your own (→ /xmas/) · ↺ Watch again. No ads anywhere before the end.
// A photo that fails (deleted after 60 days, offline…) becomes the church painting for that slot; a voice / song that
// fails is left out (song → the music box). No WebGL → the static keepsake card. The page is noindex.

import { decodeFilm } from '../core/payload.js';
import { ROOT, makeUrl, photoUrl, reportUrl, voiceUrl, songUrl } from '../core/site.js';
import { churchPhotos, loadImage } from '../pro/themes.js';
import { fetchAudio } from '../pro/audio.js';
import { defaultMessage } from '../pro/timeline.js';
import { createCover } from './cover.js';
import { STYLE_IDS } from './styles.js';
import { THEME_IDS } from './assets.js';
import { VOICE_AT, voiceGain } from './sound.js';
import { CAROL_IDS, loadCarol } from './carols.js';

const $ = s => document.getElementById(s);
const FRAMED = window.top !== window.self;
const upTo = (p, ms, fallback = null) => Promise.race([p, new Promise(r => setTimeout(() => r(fallback), ms))]);
const slug = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';

function broken() { $('cw').hidden = true; $('muteB').hidden = true; $('broken').hidden = false; }

export async function start() {
  const card = decodeFilm(location.hash);
  if (!card) { broken(); return; }
  const style = STYLE_IDS.includes(card.st) ? card.st : 'tree', theme = THEME_IDS.includes(card.t) ? card.t : 'velvet';
  const msg = card.msg || defaultMessage(card.to);
  document.title = `A Christmas film for ${card.to} ✉️`;
  $('pv').classList.add('fm'); $('ends').classList.add('fm');
  /* the end buttons: send one back (names swapped) · save · make your own · watch again */
  const short = s => (s.length > 14 ? s.slice(0, 13) + '…' : s);
  const back = $('backB'); back.href = makeUrl({ to: card.from, from: card.to }); back.textContent = `🎁 Send ${short(card.from)} a card back`; back.hidden = false;
  $('makeB').href = ROOT.href; $('makeB').textContent = '🎄 Make your own';
  $('replayB').textContent = '↺ Watch again';
  $('reportB').href = reportUrl(location.href);
  if (FRAMED) document.querySelectorAll('a').forEach(a => { a.target = '_top'; });

  /* Pro audio: start downloading now (the cover gives them time) */
  let voiceBuf = null, songBuf = null;
  const voiceP = card.vo ? fetchAudio(voiceUrl(card.vo)).then(b => (voiceBuf = b)) : Promise.resolve(null);
  // the music: the sender's own song (Pro), else the chosen carol track (links without one: the music-box carol)
  const songP = card.mu ? fetchAudio(songUrl(card.mu.id, card.mu.s)).then(b => (songBuf = b))
    : CAROL_IDS.includes(card.ms) ? loadCarol(card.ms).then(b => (songBuf = b)) : Promise.resolve(null);

  /* photos: the sender's (in order), a failed one → the church painting for that slot; none → 3 church paintings */
  const ph = card.ph || [], n = ph.length || 3;
  const files = await churchPhotos(card.s, n);
  const church = i => (files[i] ? loadImage(new URL(files[i], ROOT).href, { cors: true }) : Promise.resolve(null));
  const slot = i => (ph[i] ? loadImage(photoUrl(ph[i]), { cors: true }).then(img => img || church(i)) : church(i));
  // up to 45 s per photo (a slow network; the poster is on screen meanwhile): only then the church painting for that slot
  const photosP = Promise.all(Array.from({ length: n }, (_, i) => upTo(slot(i), 45000, 'late').then(img => (img === 'late' ? church(i) : img))))
    .then(a => a.filter(Boolean));
  const captions = ph.length ? ph.map((_, i) => card.cp[i] || '') : [];
  const state = { to: card.to, from: card.from, msg, style, theme, captions, fam: { name: (card.fam && card.fam.n) || 'Family', members: (card.fam && card.fam.m) || [] } };

  /* 1) the cover at once */
  const cover = await createCover($('cv'));
  await cover.paint({ theme, style, to: card.to, from: card.from, msg });   // style: a Pro style's own keepsake for "Save card"
  $('loading').hidden = true;
  const ob = $('openB'); ob.hidden = false; ob.focus({ preventScroll: true });
  /* the whole poster is the button (not the mute button, which sits outside it) */
  $('cv').style.cursor = 'pointer';
  $('cw').addEventListener('click', e => { if (!ob.hidden && !ob.disabled && e.target !== ob && !$('cv').hidden) ob.click(); });

  /* 2) the film, in the background */
  let film = null;
  const filmP = (async () => {
    const [{ createFilm }, photos] = await Promise.all([import('./engine.js'), photosP]);
    film = await createFilm({ canvas: $('fv'), state: { ...state, photos } });
    return film;
  })();
  filmP.catch(e => console.error(e));
  const snd = import('./sound.js');

  /* 3) play */
  let AC = null, muted = false, voiceInMix = false, songInMix = false, clip = null, timer = 0, playStart = 0;
  const unlock = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } return AC; };
  async function play() {
    const ac = unlock();   // inside the tap (iOS)
    $('ends').hidden = true; $('voice').hidden = true; stopClip();
    const [f, s] = await Promise.all([filmP, snd]);
    const [v, sg] = await Promise.all([upTo(voiceP, 4000), upTo(songP, 4000)]);   // they had the cover time to arrive
    voiceInMix = !!v; songInMix = !!sg;
    $('cv').hidden = true; $('fv').hidden = false; ob.hidden = true;
    clearInterval(timer); timer = setInterval(bubble, 250);
    if (!f.ok) {   // no WebGL: the keepsake card at once, and the voice message (if any) straight away
      f.frame(30); voiceInMix = false; ended(); if (v) playClip(); return;
    }
    // start picture and sound together: the AudioContext can take a moment to wake up on a busy phone (its clock does
    // not run until then), so wait for it (max 1 s) instead of letting the music trail the film
    if (ac && ac.state !== 'running') await upTo(ac.resume().catch(() => {}), 1000);
    f.play({ ended });
    s.playLive(f.F, { ctx: ac, song: sg, voice: v, muted }); playStart = ac ? ac.currentTime : 0;
  }
  function ended() { $('ends').hidden = false; $('saveB').hidden = false; bubble(); }
  ob.addEventListener('click', async () => {
    ob.disabled = true; ob.textContent = '✨ Opening…';
    try { await play(); } catch (e) { console.error(e); ob.disabled = false; ob.textContent = '▶ Tap to open'; }
  });
  $('replayB').addEventListener('click', () => { if (film) play(); });

  /* the voice message bubble: "🎙️ Chris sent you a voice message" while it plays over the keepsake (the audio clock
     decides: it pauses with the tab), then "🔁 Play again". A voice that arrived too late for the film: "▶ Play" at the end. */
  $('voiceT').textContent = `🎙️ ${card.from} sent you a voice message`;
  const vb = $('voiceB');
  function bubble() {
    if (!voiceBuf) return;
    const now = AC ? AC.currentTime : 0, from = playStart + VOICE_AT, done = !$('ends').hidden;
    const active = voiceInMix && AC && now >= from && now < from + voiceBuf.duration;
    if (voiceInMix && AC && now < from) { $('voice').hidden = true; return; }   // not yet (also when the film ended first)
    if (!voiceInMix && !done) { $('voice').hidden = true; return; }             // arrived too late: offered at the end
    $('voice').hidden = false;
    if (clip) return;
    vb.textContent = active && !muted ? '🔊 Playing…' : (voiceInMix ? '🔁 Play again' : '▶ Play'); vb.disabled = active && !muted;
    if (done && !active) clearInterval(timer);
  }
  function stopClip() { if (clip) { try { clip.stop(); } catch (e) { /* ended */ } clip = null; } }
  vb.addEventListener('click', () => playClip());
  function playClip() {
    if (!voiceBuf || clip || !unlock()) return;
    const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = voiceBuf; g.gain.value = muted ? 0 : voiceGain(voiceBuf); src.connect(g).connect(AC.destination);
    clip = src; vb.textContent = '🔊 Playing…'; vb.disabled = true;
    src.onended = () => { clip = null; vb.disabled = false; vb.textContent = '🔁 Play again'; };
    src.start(); $('voice').hidden = false;
  }
  voiceP.then(() => { if (!$('ends').hidden) bubble(); });   // arrived after the end: offer it

  /* mute (the shared "wc-muted" setting of the cards) */
  try { muted = localStorage.getItem('wc-muted') === '1'; } catch (e) { /* private mode */ }
  const mb = $('muteB'), paintMute = () => { mb.textContent = muted ? '🔇' : '🔊'; mb.setAttribute('aria-pressed', String(muted)); };
  mb.addEventListener('click', async () => { muted = !muted; paintMute(); try { localStorage.setItem('wc-muted', muted ? '1' : '0'); } catch (e) { /* private mode */ } (await snd).setMuted(muted); });
  paintMute();
  /* the film pauses with the tab: the sound too, so they stay together */
  document.addEventListener('visibilitychange', () => { if (!AC) return; if (document.hidden) AC.suspend().catch(() => {}); else AC.resume().catch(() => {}); });

  /* 💾 Save card: the keepsake as a PNG (share sheet on phones = save to the gallery; a download elsewhere) */
  $('saveB').addEventListener('click', () => {
    const k = film ? film.keepsake() : cover.keepsake(), name = `christmas-card-${slug(card.to)}.png`;
    k.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && matchMedia('(pointer: coarse)').matches) {
        const back = new URL(location.pathname + location.hash, 'https://vibequiz.online').href;   // this film's page, on vibequiz.online
        try { if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `A Christmas card for ${card.to}`, text: `🎄 A Christmas card for ${card.to}. Watch it in full and make your own: ${back}` }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  });

  /* test hooks (no effect on the page): the soundtrack as rendered offline from the same schedule as the live one */
  window.__filmRx = {
    card, state, get film() { return film; }, get voiceInMix() { return voiceInMix; }, get songInMix() { return songInMix; },
    async renderSound() {
      const f = await filmP, s = await snd, len = s.soundLength(voiceInMix ? voiceBuf : null), oac = new OfflineAudioContext(2, Math.ceil(len * 44100), 44100);
      s.schedule(f.F, oac, 0, { song: songInMix ? songBuf : null, voice: voiceInMix ? voiceBuf : null }); return oac.startRendering();
    },
  };
}
