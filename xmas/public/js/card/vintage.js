// vintage.js: the printed vintage card: cover, opening, verse, message, signature, finale, picture.

import { writeLines, signName } from '../core/signature.js';
import { attachBg, loadBg } from '../core/layers.js';
import { senderUrl, ROOT } from '../core/site.js';
import { recipe, loadManifest, heroEntry, chooseHero } from './variety.js';
import { renderCard } from './render.js';
import { rng } from '../core/seed.js';
import { mountAds } from '../core/ads.js';

const $ = s => document.querySelector(s);
let C = null;          // { card, mod, audio, sparkleAt, gsap }
let opened = false;
let tl = null;
let RUN = 0;

function fontsReady() {
  if (!document.fonts) return Promise.resolve();
  return Promise.all(['italic 21px "IM Fell English"', '54px "Pinyon Script"', '700 12px Cinzel']
    .map(f => document.fonts.load(f))).catch(() => {});
}

function resetInside() {
  $('#verse').innerHTML = ''; $('#sig').innerHTML = '';
  ['#vref', '#msg', '#vst'].forEach(s => $(s).classList.remove('on'));
  $('#ends').classList.add('hidden');
}

const wait = (t, s) => t.to({}, { duration: s });

async function writeInside() {
  const { card, mod, audio, gsap } = C;
  const run = ++RUN;
  if (tl) tl.kill();
  resetInside();
  await fontsReady();
  if (run !== RUN) return; // a newer replay started while fonts loaded
  tl = gsap.timeline();
  if (card.verseOn) {
    $('#vk').textContent = mod.kicker; $('#vref').textContent = mod.ref; $('#verseBox').style.display = '';
    tl.call(audio.sfx.verse);
    tl.add(writeLines($('#verse'), mod.verse, { x: 134, y0: 24, gap: 30 }));
    tl.call(() => { $('#vref').classList.add('on'); audio.chime(); });
    wait(tl, 0.9);
  } else {
    $('#vk').textContent = '✦ MERRY CHRISTMAS ✦'; $('#verseBox').style.display = 'none'; $('#vref').textContent = '';
    wait(tl, 0.3);
  }
  tl.call(() => {
    const text = card.message || (card.verseOn ? mod.msg : mod.plain);
    const mb = $('#mbody');
    mb.textContent = text;
    mb.classList.toggle('long', text.length > 150);
    $('#msg').classList.add('on');
    // Long custom messages: let the card grow instead of cutting text off.
    const need = $('#vin').scrollHeight, vc = $('#vcard');
    if (need > vc.offsetHeight + 2) gsap.to(vc, { height: need, duration: 0.6, ease: 'power2.out' });
  });
  wait(tl, 1.6);
  tl.add(signName($('#sig'), card.from, { onScratch: audio.sfx.scratch }));
  wait(tl, 0.1);
  tl.call(finale);
}

function finale() {
  const { sparkleAt, gsap } = C;
  const target = C.cardEl || $('#vcard');
  $('#vst').classList.add('on');
  C.sounds.play('bells');
  sparkleAt(target, 90);
  gsap.delayedCall(0.9, () => sparkleAt(target, 60));
  const ends = $('#ends'); ends.classList.remove('hidden');
  gsap.fromTo(ends, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6 });
  mountAds($('#ad-slot'), 'card_end');   // (off in /xmas/ads.json) the card has ended: the only place ads may appear on the recipient side
}

function openCard() {
  if (opened) return;
  opened = true;
  const { audio, gsap } = C;
  audio.unlock(); C.sounds.play('paper');
  $('#cHint').innerHTML = '&nbsp;';
  gsap.timeline()
    .to('#vfront', { rotationY: -165, transformOrigin: 'left center', duration: 1.4, ease: 'power2.inOut' })
    .call(writeInside, null, 1.3);
}

/** Dev bar: switch the verse on or off; replays the inside if the card is open. */
export function setVerse(on) {
  if (!C) return;
  C.card.verseOn = on;
  if (opened) writeInside();
}

/** Payload v2: the variety-engine card (render.js) instead of the vintage flip card. */
async function openV2Card(ctx) {
  const { card, mod, audio, gsap } = ctx;
  $('#vcard').classList.add('hidden');
  $('#cHint').classList.add('hidden');
  const host = document.createElement('div');
  host.id = 'c2host';
  $('#sCard').insertBefore(host, $('#ends'));
  ctx.cardEl = host;
  const manifest = await loadManifest();
  const rc = recipe(card.to, card.from, mod.id, card.variant, { hero: card.hero, region: card.region || 'global', seed: card.seed });
  // The sender stored the hero in the link; if it was removed from the library, fall back deterministically.
  const hero = heroEntry(manifest, card.hero) || chooseHero(manifest, mod.id, card.region || 'global', rng(rc.seed));
  audio.unlock(); ctx.sounds.play('paper');
  const out = renderCard(host, rc, {
    to: card.to, from: card.from, greeting: 'Merry Christmas',
    kicker: card.verseOn ? mod.kicker : '✦ MERRY CHRISTMAS ✦',
    message: card.message || (card.verseOn ? mod.msg : mod.plain),
    verse: card.verseOn ? { lines: mod.verse, ref: mod.ref } : null,
  }, {
    heroUrl: hero ? new URL(hero.file, ROOT).href : null,
    onSeal: () => audio.noise(0.25, 180, 'lowpass', 0.5),   // the seal "thud"
  });
  out.tl.call(() => gsap.delayedCall(0.4, finale));
  opened = true;
}

export function openCardScreen(ctx) {
  C = ctx;
  if (ctx.card.v === 2) {
    openV2Card(ctx);
    setEndButtons(ctx);
    return;
  }
  const oval = $('#oval');
  oval.innerHTML = ctx.mod.scene('o', true);
  oval.classList.add('lit');
  attachBg(oval, ctx.mod.id, { lit: true, parallax: 6 });
  const sv = oval.querySelector('svg'); sv && sv.classList.add('lit');
  const vc = $('#vcard');
  vc.addEventListener('click', openCard);
  vc.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(); } });

  setEndButtons(ctx);
}

function setEndButtons(ctx) {
  const { card } = ctx;
  $('#backB').href = senderUrl({ to: card.from, from: card.to });  // names swapped
  $('#makeB').href = senderUrl();
  $('#again').onclick = () => location.reload();
  $('#pClose').onclick = () => $('#pOv').classList.remove('on');
  $('#posterB').onclick = makeWallpaper;
}

const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function loadImage(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

/** Draw img to cover the w×h box. */
function drawCover(x, img, w, h) {
  const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
  x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

let wallBlob = null;

/** 1080×1920 phone wallpaper: their lit painting, their name, the verse. */
async function makeWallpaper() {
  const { card, mod } = C;
  const W = 1080, H = 1920;
  try { await Promise.all(['italic 56px "IM Fell English"', '120px "Pinyon Script"', '700 30px Cinzel'].map(f => document.fonts.load(f))); } catch (e) {}
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');

  const src = await loadBg(mod.id);
  const img = src && await loadImage(src);
  if (img) drawCover(x, img, W, H);
  else {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0a1230'); g.addColorStop(1, '#1d2c5c');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 220; i++) {
      x.fillStyle = `rgba(255,255,255,${Math.random() * 0.6 + 0.2})`;
      x.beginPath(); x.arc(Math.random() * W, Math.random() * H * 0.6, Math.random() * 2.4 + 0.4, 0, 7); x.fill();
    }
  }
  // Darken the lower part so the words read clearly (the top stays free for the phone clock).
  const shade = x.createLinearGradient(0, H * 0.42, 0, H);
  shade.addColorStop(0, 'rgba(6,10,26,0)'); shade.addColorStop(0.35, 'rgba(6,10,26,.72)'); shade.addColorStop(1, 'rgba(6,10,26,.92)');
  x.fillStyle = shade; x.fillRect(0, H * 0.42, W, H * 0.58);
  x.strokeStyle = 'rgba(201,162,74,.85)'; x.lineWidth = 4; x.strokeRect(40, 40, W - 80, H - 80);
  x.lineWidth = 1.5; x.strokeRect(58, 58, W - 116, H - 116);

  x.textAlign = 'center';
  let y = 1130;
  if (card.verseOn) {
    x.fillStyle = '#f6d87a'; x.font = 'italic 56px "IM Fell English"';
    mod.verse.forEach(l => { x.fillText(l, W / 2, y, W - 160); y += 74; });
    x.fillStyle = '#e8c877'; x.font = '700 30px Cinzel';
    x.fillText(mod.ref.replace(/ · KJV/, ''), W / 2, y + 10); y += 120;
  } else {
    y = 1300;
  }
  x.fillStyle = '#f3e8d0'; x.font = '120px "Pinyon Script"';
  x.fillText(`Merry Christmas, ${card.to}`, W / 2, Math.max(y + 60, 1560), W - 140);
  x.fillStyle = '#d9b867'; x.font = 'italic 44px "IM Fell English"';
  x.fillText(`with love, ${card.from}`, W / 2, Math.max(y + 150, 1650), W - 160);
  x.fillStyle = 'rgba(243,232,208,.55)'; x.font = `500 24px ${UI_FONT}`;
  x.fillText('vibequiz.online/xmas', W / 2, H - 110);

  $('#pImg').src = c.toDataURL('image/png');
  $('#pOv').classList.add('on');
  wallBlob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = wallBlob && new File([wallBlob], 'christmas-wallpaper.png', { type: 'image/png' });
  const sh = $('#pShare');
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    sh.classList.remove('hidden');
    const back = new URL(location.pathname + location.hash, 'https://vibequiz.online').href;   // the card's own page, on vibequiz.online
    sh.onclick = () => navigator.share({ files: [file], title: 'My Christmas window', text: `🎄 My Christmas window card. Open it and make your own: ${back}` }).catch(() => {});
  } else {
    // Desktop: plain download. Phones without file sharing: long-press the image.
    sh.textContent = 'Download';
    sh.onclick = () => { const a = document.createElement('a'); a.href = $('#pImg').src; a.download = 'christmas-wallpaper.png'; a.click(); };
  }
}
