// flow.js: screen manager for the recipient: envelope → window → card → end.

import * as audio from './audio.js';
import { sparkle, sparkleAt } from './sparkles.js';
import { openCardScreen } from '../card/vintage.js';
import { attachBg, addTiltButton } from './layers.js';
import * as sounds from './sounds.js';
import { mountGate } from './gate.js';
import { recipe } from '../card/variety.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let toastT;
export function toast(m) {
  const t = $('#toast');
  t.textContent = m; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

export function show(id) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  window.gsap.fromTo('#' + id, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power2.out' });
  scrollTo(0, 0);
}

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Fill names, initials and the postmark. Names only ever go in via textContent. */
function personalise(card) {
  $$('[data-to]').forEach(e => { e.textContent = card.to; });
  $$('[data-from]').forEach(e => { e.textContent = card.from; });
  // Long names: shrink the script address so it stays on the envelope.
  const n = card.to.length;
  if (n > 9) $$('.addr .to').forEach(e => { e.style.fontSize = Math.max(24, Math.round(46 * 9 / n)) + 'px'; });
  const ini = card.from.charAt(0).toUpperCase();
  $('#sealL').textContent = ini; $('#vstL').textContent = ini;
  const d = new Date(); $('#pmD').textContent = d.getDate() + ' ' + MON[d.getMonth()];
}

export function startFlow(card, mod) {
  const gsap = window.gsap;
  personalise(card);

  // ---- 1a. v2 cards: velvet envelope gate ----
  if (card.v === 2) {
    show('sGate');
    mountGate($('#vgEnv'), { to: card.to, from: card.from }, {
      // same rules as the paper seal: unlock audio + start loading sounds inside the tap
      onTap: () => { audio.unlock(); sounds.initSounds(mod.id, mod.sfx || []); },
      onCrack: () => { sounds.play('seal-crack'); setTimeout(() => sounds.play('paper'), 350); },
    }).then(() => { show('sWin'); initWindow(card, mod); });
    return;
  }

  // ---- 1b. v1 cards: the paper envelope (unchanged) ----
  show('sEnv');
  const seal = $('#seal');
  seal.addEventListener('click', () => {
    if (seal.disabled) return;
    seal.disabled = true;
    // Gate tap = user gesture: unlock our Web Audio, start loading the sound files and unlock Howler,
    // all synchronously inside this tap (iOS needs that). The seal crack plays from the synth instantly.
    audio.unlock();
    sounds.initSounds(mod.id, mod.sfx || []);
    sounds.play('seal-crack');
    gsap.timeline()
      .to(seal, { scale: 1.18, rotation: -10, duration: 0.21, ease: 'power1.out' })
      .to(seal, { y: 170, rotation: 90, scale: 0.6, autoAlpha: 0, duration: 0.49, ease: 'power2.in' })
      .call(() => sounds.play('paper'), null, 0.25)
      .to('#flap', { rotationX: 180, transformPerspective: 900, duration: 0.7, ease: 'power1.inOut' }, 0.25)
      .set('#flap', { zIndex: 1 }, 0.6)
      .to('#envCard', { y: -140, duration: 1.1, ease: 'back.out(1.4)' }, 0.8)
      .call(() => { show('sWin'); initWindow(card, mod); }, null, 2.1);
  });
}

// ---- 2. Window ----
function initWindow(card, mod) {
  const gsap = window.gsap;
  const win = $('#win'), scene = $('#scene'), autoB = $('#autoB');
  if (mod.winClass) win.classList.add(mod.winClass);
  if (mod.shutters === false) { $('#sh1').classList.add('hidden'); $('#sh2').classList.add('hidden'); }
  scene.innerHTML = mod.scene('w', false);
  $('#chint').innerHTML = mod.hint || '';

  // Painted background (if public/windows/<id>/bg.webp exists), dark until the reveal.
  const bgOpts = mod.bg || {};
  const bg = attachBg(win, mod.id, { lit: false, dark: bgOpts.dark, parallax: bgOpts.parallax ?? 10 });
  bg.ready.then(has => { if (has) addTiltButton($('#sWin .wrow')); });
  sounds.ambientTo(0.35, 2500);

  // No page scroll while wiping / dragging / holding (iOS fallback for touch-action)
  win.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  let done = false, fbTimer = 0;
  const ctx = {
    card, mod, win, scene, bg, audio, sounds, gsap, sparkle, sparkleAt, toast, $, $$,
    get done() { return done; },
    hint(html) { $('#chint').innerHTML = html; },
    /** Show an "or tap here…" link after `delay` ms if the recipient is stuck. */
    fallback(label, fn, delay = 6000) {
      autoB.textContent = label;
      autoB.onclick = () => { if (done) return; audio.unlock(); autoB.classList.add('hidden'); fn(); };
      clearTimeout(fbTimer);
      fbTimer = setTimeout(() => { if (!done) autoB.classList.remove('hidden'); }, delay);
    },
    showFallback() { if (!done) autoB.classList.remove('hidden'); },
    /** The interaction is finished: run the module's reveal timeline. */
    complete() {
      if (done) return;
      done = true; clearTimeout(fbTimer); autoB.classList.add('hidden');
      sounds.play('whoosh');
      const tl = mod.reveal(ctx) || gsap.timeline();
      bg.light(tl, bgOpts.lightAt ?? 0.3, bgOpts.lightDur ?? 2.2);
      const finish = () => {
        if (mod.after) ctx.hint(mod.after);
        if (card.v === 2) { gsap.delayedCall(0.6, () => runReveal(ctx, openCard)); return; }   // Phase 6 fireworks
        const ob = $('#openB'); ob.classList.remove('hidden');
        gsap.fromTo(ob, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5 });
      };
      tl.eventCallback('onComplete', finish);
    },
  };

  // v2: start loading the reveal (JS + CSS) while the recipient plays with the window
  const revealP = card.v === 2 ? import('./reveal.js').then(m => { m.preloadReveal(); return m; }) : null;
  ctx.revealP = revealP;

  let cardOpen = false;
  const openCard = () => {
    if (cardOpen) return;
    cardOpen = true;
    sounds.play('paper');
    sounds.ambientTo(0.15, 1500);
    show('sCard');
    openCardScreen(ctx);
  };

  mod.init(ctx);

  $('#openB').addEventListener('click', openCard, { once: true });
}

/** v2 cards: the fireworks show, the name in the sky, the 3D gold name, then the card. */
async function runReveal(ctx, openCard) {
  const { card, mod } = ctx;
  try {
    const m = await ctx.revealP;
    const rc = recipe(card.to, card.from, mod.id, card.variant, { hero: card.hero, region: card.region || 'global', seed: card.seed });
    await m.startReveal({ card, rc, windowId: mod.bg?.sky === false ? null : mod.id, gsap: window.gsap, audio, sounds, onOpen: openCard });
  } catch (e) {
    // If the reveal can't load, fall back to the plain "Open your card" button.
    console.error(e);
    const ob = $('#openB'); ob.classList.remove('hidden');
    window.gsap.fromTo(ob, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5 });
  }
}
