// save.js: the "Save & share" screen (maker share screen, Everyone mode, receiver after the reveal).
// Formats: Status video (MP4 9:16, music) · Card image (JPG 9:16 or 4:5 post) · GIF (480 px loop) · Teaser (wrapped gift).
// While a file renders: progress ring + the ny-save ad + a sponsored chip. Then Share (files, on https) or Download.
//   openSave({ cfg, card, photoSrc, text, formats: ['video','image','gif'] | ['teaser'], start })
import { esc, toast, track } from './ui.js';
import { prepare } from './render.js';
import { makeVideo, makePNG, makeGIF, NoVideoSupport } from './export.js';
import { mount, chips, chipHTML } from './ads.js';

const LABEL = { video: ['Status video', '9:16 · music · 10 s'], image: ['Card image', 'JPG · posts & print'], gif: ['GIF', 'Pinterest · FB · Telegram'], teaser: ['Teaser video', 'wrapped gift · 6 s'] };
let el = null, job = null;

function sheet() {
  if (el) return el;
  el = document.createElement('section');
  el.className = 'save'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Save and share');
  el.innerHTML = `<div class="app"><div class="top"><button class="btn sm" type="button" data-x>← Back</button><h2 class="svh">Save &amp; share</h2><span style="width:70px"></span></div>
    <div class="fmts" data-fmts></div><div class="chips" data-ratio hidden><button type="button" class="chip on" data-r="9x16">Phone 9:16</button><button type="button" class="chip" data-r="4x5">Post 4:5</button></div>
    <div class="prog" data-prog hidden><div class="ring" data-ring></div><div class="cz" data-ptxt style="font-size:14px;color:var(--gold)">Rendering…</div></div>
    <div class="out" data-out></div>
    <div class="row2" data-btns hidden><button class="btn pri" type="button" data-share>Share</button><button class="btn" type="button" data-dl>Save to phone</button></div>
    <p class="note-s" data-note></p>
    <div class="ad-slot" data-ad-slot="ny-save" data-ad-sizes="300x250" data-ad-manual></div>${chipHTML('ny-sl-save')}</div>`;
  document.body.append(el);
  el.querySelector('[data-x]').onclick = close;
  addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('on')) close(); });
  return el;
}
function close() { if (job) job.abort(); el.classList.remove('on'); document.body.style.overflow = ''; }

export async function openSave({ cfg, card, photoSrc, text, formats = ['video', 'image', 'gif'], start }) {
  const s = sheet(), q = k => s.querySelector(`[data-${k}]`);
  s.classList.add('on'); document.body.style.overflow = 'hidden'; s.scrollTop = 0;
  q('fmts').innerHTML = formats.map(f => `<button type="button" data-f="${f}"><b>${esc(LABEL[f][0])}</b>${esc(LABEL[f][1])}</button>`).join('');
  q('fmts').style.gridTemplateColumns = `repeat(${formats.length},minmax(0,1fr))`;
  mount(q('ad-slot') || s.querySelector('[data-ad-slot]')); chips(s);
  const R = await prepare(card, cfg, photoSrc);
  const cache = new Map(); let ratio = '9x16', cur = null;
  const pick = async f => {
    cur = f; [...q('fmts').children].forEach(b => b.classList.toggle('on', b.dataset.f === f));
    q('ratio').hidden = f !== 'image'; q('btns').hidden = true; q('out').innerHTML = ''; q('note').textContent = '';
    const key = f === 'image' ? f + ratio : f;
    let file = cache.get(key);
    if (!file) {
      if (job) job.abort(); job = new AbortController(); const sig = job.signal;
      q('prog').hidden = false; const ring = q('ring'), txt = q('ptxt');
      const prog = (p, label) => { ring.style.setProperty('--p', Math.round(p * 100) + '%'); if (label) txt.textContent = label; };
      prog(0, f === 'image' ? 'Drawing your card…' : f === 'gif' ? 'Making your GIF…' : 'Making your video…');
      try {
        file = f === 'image' ? await makePNG(R, ratio) : f === 'gif' ? await makeGIF(R, { onProgress: prog, signal: sig })
          : await makeVideo(R, { teaser: f === 'teaser', onProgress: prog, signal: sig });
        if (!file || !file.size) throw new Error('empty file');
        cache.set(key, file);
      } catch (e) {
        q('prog').hidden = true;
        if (e.name === 'AbortError') return;
        q('note').textContent = e instanceof NoVideoSupport ? 'This browser can’t make videos. Open the link in Chrome, or save the card image or GIF instead.' : 'Something went wrong making the file. Please try again.';
        return;
      }
      q('prog').hidden = true;
      if (cur !== f) return;
    }
    show(file, f);
  };
  const show = (file, f) => {
    const url = URL.createObjectURL(file), out = q('out');
    out.innerHTML = file.type.startsWith('video') ? `<video src="${url}" controls playsinline loop muted autoplay></video>` : `<img src="${url}" alt="Your New Year card">`;
    q('btns').hidden = false;
    q('note').textContent = f === 'image' ? 'A sharp JPG for posts and printing. On a phone you can also press and hold the image.' : f === 'gif' ? 'A small looping GIF for Pinterest, Facebook and Telegram.' : f === 'teaser' ? 'Only the wrapped gift, never the surprise. Post it with your link.' : 'Your full card with music, ending on “Make yours”. Post it on your Status.';
    // Share (primary) opens the phone's share sheet with the file; only where files can be shared (https, a browser that
    // supports it). Otherwise only "Save to phone" shows, as the main button.
    let canShare = false;
    try { canShare = !!(window.isSecureContext && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canShare = false; }
    q('share').hidden = !canShare;
    q('dl').className = canShare ? 'btn' : 'btn pri';
    const saved = () => track('export_download', { type: { video: 'mp4', image: 'jpg', gif: 'gif', teaser: 'teaser' }[f] });
    q('share').onclick = async () => {
      saved();
      try { await navigator.share({ files: [file], text }); } catch (e) {
        if (e.name !== 'AbortError') { download(file, url); toast('Saved to your phone. Share it from your gallery or files.'); }
      }
    };
    q('dl').onclick = () => { saved(); download(file, url); toast('Saved to your phone'); };
  };
  q('fmts').onclick = e => { const b = e.target.closest('button'); if (b) pick(b.dataset.f); };
  q('ratio').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; ratio = b.dataset.r; [...q('ratio').children].forEach(x => x.classList.toggle('on', x === b)); pick('image'); };
  pick(start || formats[0]);
}
function download(file, url) { const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); }
