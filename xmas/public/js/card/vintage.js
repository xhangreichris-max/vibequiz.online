// vintage.js: the printed vintage card: cover, opening, verse, message, signature, finale, picture.

import { writeLines, signName } from '../core/signature.js';
import { attachBg } from '../core/layers.js';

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
  tl.call(() => { $('#mbody').textContent = card.verseOn ? mod.msg : mod.plain; $('#msg').classList.add('on'); });
  wait(tl, 1.6);
  tl.add(signName($('#sig'), card.from, { onScratch: audio.sfx.scratch }));
  wait(tl, 0.1);
  tl.call(finale);
}

function finale() {
  const { audio, sparkleAt, gsap } = C;
  $('#vst').classList.add('on');
  C.sounds.play('bells');
  sparkleAt($('#vcard'), 90);
  gsap.delayedCall(0.9, () => sparkleAt($('#vcard'), 60));
  const ends = $('#ends'); ends.classList.remove('hidden');
  gsap.fromTo(ends, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6 });
  // #ad-slot: the Adsterra native banner is loaded here in production only (Phase 6).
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

export function openCardScreen(ctx) {
  C = ctx;
  const oval = $('#oval');
  oval.innerHTML = ctx.mod.scene('o', true);
  oval.classList.add('lit');
  attachBg(oval, ctx.mod.id, { lit: true, parallax: 6 });
  const sv = oval.querySelector('svg'); sv && sv.classList.add('lit');
  const vc = $('#vcard');
  vc.addEventListener('click', openCard);
  vc.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(); } });

  const { card } = ctx;
  $('#backB').href = `../?to=${encodeURIComponent(card.from)}&from=${encodeURIComponent(card.to)}`;
  $('#again').onclick = () => location.reload();
  $('#pClose').onclick = () => $('#pOv').classList.remove('on');
  $('#posterB').onclick = makePicture;
}

/** 1080×1350 keepsake picture (Phase 5 adds the 1080×1920 wallpaper). */
async function makePicture() {
  const { card, mod } = C;
  try { await Promise.all(['italic 40px "IM Fell English"', '90px "Pinyon Script"', '700 30px Cinzel'].map(f => document.fonts.load(f))); } catch (e) {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#0a1230'); g.addColorStop(1, '#1d2c5c');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i < 180; i++) {
    x.fillStyle = `rgba(255,255,255,${Math.random() * 0.6 + 0.2})`;
    x.beginPath(); x.arc(Math.random() * 1080, Math.random() * 1350, Math.random() * 2.4 + 0.4, 0, 7); x.fill();
  }
  x.strokeStyle = '#c9a24a'; x.lineWidth = 5; x.strokeRect(50, 50, 980, 1250); x.lineWidth = 2; x.strokeRect(72, 72, 936, 1206);
  const sg = x.createRadialGradient(540, 250, 5, 540, 250, 180);
  sg.addColorStop(0, 'rgba(255,246,214,1)'); sg.addColorStop(0.3, 'rgba(246,216,122,.6)'); sg.addColorStop(1, 'rgba(246,216,122,0)');
  x.fillStyle = sg; x.beginPath(); x.arc(540, 250, 180, 0, 7); x.fill();
  x.fillStyle = '#fff6d6'; x.beginPath();
  x.moveTo(540, 150); x.lineTo(556, 234); x.lineTo(640, 250); x.lineTo(556, 266); x.lineTo(540, 350); x.lineTo(524, 266); x.lineTo(440, 250); x.lineTo(524, 234);
  x.closePath(); x.fill();
  x.textAlign = 'center';
  if (card.verseOn) {
    x.fillStyle = '#f6d87a'; x.font = 'italic 58px "IM Fell English"';
    mod.verse.forEach((l, i) => x.fillText(l, 540, 520 + i * 78, 940));
    x.fillStyle = '#e8c877'; x.font = '700 30px Cinzel';
    x.fillText(mod.ref.replace(/ · KJV/, ''), 540, 520 + mod.verse.length * 78 + 30);
  } else {
    x.fillStyle = '#f6d87a'; x.font = 'italic 70px "IM Fell English"';
    x.fillText('Peace on earth,', 540, 600); x.fillText('and joy to you.', 540, 690);
  }
  x.fillStyle = '#f3e8d0'; x.font = '96px "Pinyon Script"'; x.fillText(`Merry Christmas, ${card.to}`, 540, 1040, 940);
  x.fillStyle = '#c9a24a'; x.font = 'italic 40px "IM Fell English"'; x.fillText(`with love, ${card.from}`, 540, 1130, 940);
  x.fillStyle = 'rgba(243,232,208,.55)'; x.font = '500 24px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; x.fillText('vibequiz.online/xmas', 540, 1250);
  $('#pImg').src = c.toDataURL('image/png');
  $('#pOv').classList.add('on');
}
