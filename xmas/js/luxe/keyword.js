// keyword.js: a keyword collection page (template B). Shared behaviours (copy, sticky CTA, maker sheet) are in common.js.
//   · chips: filter the groups in place (without JS they are plain #anchors)
//   · "Turn this into a card for [Name]": the name appears on the envelope's tag as you type; the button carries it
//   · "Share as verse card": draws a 1080×1350 paper card with the verse on the phone (canvas), then shares it
//     (Web Share with a file) or saves it. Nothing is uploaded.
import { $, toast, stickyCta } from './common.js';

/* ── chips ── */
const chips = [...document.querySelectorAll('.chip[data-g]')], groups = [...document.querySelectorAll('.grp[data-grp]')];
function show(g, scroll) {
  for (const s of groups) s.hidden = g !== 'all' && s.dataset.grp !== g;
  for (const c of chips) c.setAttribute('aria-current', c.dataset.g === g ? 'true' : 'false');
  const active = chips.find(c => c.dataset.g === g); if (active) active.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (scroll) $('items-h').scrollIntoView({ block: 'start' });
}
for (const c of chips) c.addEventListener('click', e => { e.preventDefault(); show(c.dataset.g, true); });
const fromHash = location.hash && chips.find(c => '#' + c.dataset.g === location.hash);
if (fromHash) show(fromHash.dataset.g, false);

/* ── the name banner ── */
const nbIn = $('nbTo');
if (nbIn) {
  const tag = document.querySelector('[data-nb-tag]'), title = document.querySelector('[data-nb-name]'), go = document.querySelector('[data-nb-go]');
  const href0 = go.getAttribute('href');
  const set = () => {
    const name = nbIn.value.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    tag.textContent = 'for ' + (name || 'Anna');
    title.textContent = name || 'someone you love';
    const u = new URL(href0, location.href); if (name) u.searchParams.set('to', name); else u.searchParams.delete('to');
    go.setAttribute('href', u.pathname + u.search);
    go.textContent = name ? `Make ${name}'s card` : 'Make their card';
  };
  nbIn.addEventListener('input', set);
  document.querySelector('[data-nb-form]').addEventListener('submit', e => { e.preventDefault(); go.click(); });
}

/* ── Share as verse card ── */
const W = 1080, H = 1350;
let paper;
const loadPaper = () => paper || (paper = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '/xmas/art/luxe/tex-paper-embossed-768.webp'; }));

function wrap(ctx, text, maxW) {
  const words = text.split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}

async function verseCard(text, ref) {
  await Promise.all(['600 60px "Playfair Display"', '600 34px Montserrat', '80px "Great Vibes"'].map(f => document.fonts.load(f).catch(() => {})));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const img = await loadPaper();
  g.fillStyle = '#F3EAD8'; g.fillRect(0, 0, W, H);
  if (img) { const s = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s); }
  g.strokeStyle = '#7A1C2E'; g.lineWidth = 14; g.strokeRect(36, 36, W - 72, H - 72);
  g.strokeStyle = '#C9A24A'; g.lineWidth = 3; g.strokeRect(62, 62, W - 124, H - 124);
  g.textAlign = 'center'; g.fillStyle = '#8E6B22'; g.font = '80px "Great Vibes", cursive'; g.fillText('Merry Christmas', W / 2, 220);
  // the verse: the biggest size (66 → 40px) at which it fits the middle of the card
  let size = 66, lines;
  for (; size >= 40; size -= 2) { g.font = `600 ${size}px "Playfair Display", Georgia, serif`; lines = wrap(g, '“' + text + '”', W - 220); if (lines.length * size * 1.42 < 760) break; }
  const lh = size * 1.42, top = 300 + (760 - lines.length * lh) / 2 + size;
  g.fillStyle = '#2B1A12'; lines.forEach((l, i) => g.fillText(l, W / 2, top + i * lh));
  g.fillStyle = '#7A1C2E'; g.font = '600 38px Montserrat, system-ui, sans-serif'; g.fillText(ref, W / 2, Math.min(top + lines.length * lh + 40, 1150));
  g.fillStyle = '#6B5546'; g.font = '500 26px Montserrat, system-ui, sans-serif'; g.fillText('Make yours free · vibequiz.online/xmas', W / 2, H - 100);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-vimg]'); if (!b) return;
  b.disabled = true; const label = b.textContent; b.textContent = 'Making the card…';
  try {
    const blob = await verseCard(b.dataset.text, b.dataset.ref);
    const name = 'christmas-verse-' + b.dataset.ref.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '') + '.jpg';
    const file = new File([blob], name, { type: 'image/jpeg' });
    let shared = false;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: b.dataset.ref }); shared = true; }
      catch (err) { if (err.name === 'AbortError') shared = true; }   // closed the share sheet: done; any other refusal → save it
    }
    if (!shared) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Verse card saved to your downloads.');
    }
  } catch (err) { toast('Could not make the image. Try Copy instead.'); }
  finally { b.disabled = false; b.textContent = label; }
});

stickyCta();

/* ads (only when the page has ad slots: site.json "ads" on, keyword pages only): loaded after the page is up */
if (document.querySelector('.ad-slot[data-ad]')) addEventListener('load', () => import('./ads.js').catch(() => {}), { once: true });
