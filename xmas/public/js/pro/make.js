// make.js: minimal TEST sender for the Pro card (pro/make.html). Live preview + v3 link.
// The real sender UX comes in Phase C.

import { encodePro, PRO_MAX_MSG } from '../core/payload.js';
import { proUrl } from '../core/site.js';
import { loadTheme, loadEnvelope, churchPhotos, loadImage, THEME_IDS, DEFAULT_THEME, themesJson } from './themes.js';
import { build } from './timeline.js';
import { renderSoundtrack, TRACKS, DEFAULT_MUSIC } from './audio.js';
import { createPlayer } from './player.js';
import { loadFonts } from './fonts.js';
import { openVideoSheet } from './videosheet.js';
import { TIERS } from './export.js';

const $ = s => document.getElementById(s);
const ROOT = new URL('../../', import.meta.url);
const st = { theme: DEFAULT_THEME, music: DEFAULT_MUSIC, seed: newSeed() };
let player = null, gen = 0, toastT = 0, AC = null;

/** One AudioContext for all previews, unlocked synchronously inside the click (iOS). */
function unlockAudio() {
  try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
  return AC;
}

function newSeed() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
const val = id => $(id).value.replace(/\s+/g, ' ').trim();
const card = () => ({ t: st.theme, to: val('to') || 'Jake', from: val('from') || 'Emma', msg: val('msg'), m: st.music, s: st.seed });

function chips(box, items, cur, onPick) {
  box.innerHTML = '';
  items.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (k === cur ? ' on' : ''); b.textContent = label;
    b.addEventListener('click', () => { [...box.children].forEach(x => x.classList.toggle('on', x === b)); onPick(k); });
    box.appendChild(b);
  });
}

function updateLink() {
  const url = proUrl(encodePro(card()));
  $('link').textContent = url; $('openB').href = url;
  return url;
}

/** Rebuild the preview. withSound must be called inside a click (audio unlock). */
async function preview(withSound = false) {
  const my = ++gen;
  const c = card();
  updateLink();
  const [theme, env, files] = await Promise.all([loadTheme(c.t), loadEnvelope(), churchPhotos(c.s, 3)]);
  const photos = await Promise.all(files.map(f => loadImage(new URL(f, ROOT).href)));
  await loadFonts([c.to, c.from, c.msg]);
  if (my !== gen) return;   // a newer change came in while loading
  const T = build({ theme, env, to: c.to, from: c.from, msg: c.msg, photos, seed: c.s });
  if (player) player.destroy();
  let sound = null;
  player = createPlayer($('cv'), T, {
    interactive: false,
    audioContext: withSound ? AC : null,
    soundtrack: withSound ? () => (sound ||= renderSoundtrack(T, 44100, { music: c.m })) : null,
    onEnd: () => {},
  });
  player.start();
}

let deb = 0;
const later = () => { clearTimeout(deb); deb = setTimeout(() => preview(false), 350); };

async function main() {
  const tj = await themesJson();
  chips($('themes'), THEME_IDS.map(k => [k, tj[k].name]), st.theme, k => { st.theme = k; preview(false); });
  chips($('music'), Object.entries(TRACKS).map(([k, v]) => [k, v.label]), st.music, k => { st.music = k; updateLink(); });
  ['to', 'from'].forEach(id => $(id).addEventListener('input', later));
  $('msg').addEventListener('input', () => { $('count').textContent = `${$('msg').value.length} / ${PRO_MAX_MSG}`; later(); });
  $('seedB').addEventListener('click', () => { st.seed = newSeed(); preview(false); });
  $('playB').addEventListener('click', () => { unlockAudio(); preview(true); });
  $('videoB').addEventListener('click', () => {
    const c = card();
    openVideoSheet({
      to: c.to, music: c.m, link: updateLink(),
      makeT: async tier => {
        const [theme, env, files] = await Promise.all([loadTheme(c.t), loadEnvelope(), churchPhotos(c.s, TIERS[tier].photos)]);
        const photos = await Promise.all(files.map(f => loadImage(new URL(f, ROOT).href)));
        await loadFonts([c.to, c.from, c.msg]);
        return build({ theme, env, to: c.to, from: c.from, msg: c.msg, photos, seed: c.s });
      },
    });
  });
  $('copyB').addEventListener('click', async () => {
    const url = updateLink();
    try { await navigator.clipboard.writeText(url); toast('Link copied'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('link')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Select + copy the link below'); }
  });
  preview(false);
}

main();
