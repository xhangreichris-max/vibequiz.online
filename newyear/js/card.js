// card.js: one New Year card (art + words + decorations + reveal), used by the maker preview, the teaser, the receiver
// and the save screen. Everything visual comes from the card's manifest entry (cards.json):
//   text colours, ribbon colours, fx: twinkle | glitter | snow | bokeh | shimmer | parallax, optional video loop.
// One canvas per card, requestAnimationFrame, paused while the tab is hidden or the card is off screen; with
// prefers-reduced-motion the decorations are drawn once, still, and the reveal skips its particles.
//
//   const C = Card(stageEl, { live, teaser, preview, now: () => ms, onOpen })
//   C.set(cfg, card, photoSrc)   cfg = payload fields (who, to, from, note, mode, music, layout, zoom, px, py, caption)
//   photo layouts: full (top ~50%, soft fades so the card's corner decorations stay visible) | arch | polaroid |
//   scene (realistic scene cards, kind "scene": a big feathered photo in the calm sky, scene.js draws the living parts)
//   C.setPhoto({ zoom, px, py })  move / zoom the photo inside its frame (the maker's drag + pinch)
//   wrappings (cfg.mode): ribbon (cfg.ribbon satin | loom = Festive Loom) | bundle (cloth, cfg.fabric) | curtain | foil;
//   cfg.midnight locks any wrapping until 1 Jan 2027 00:00 (receiver's time), then it opens with its own animation.
//   C.reset()  wrapped again (foil redrawn, midnight countdown started)    C.showOpen()  final state, no animation
//   C.reveal() play the opening    C.destroy()
import { asset, cardVars, twinkle, reduced } from './cards.js';
import * as A from './audio.js';
import { photoRect } from './photo.js';
import { HINTS } from './data.js';
import { drawScene, sceneZoom, fwAt } from './scene.js';

let uid = 0;
const NY = () => new Date(2027, 0, 1, 0, 0, 0, 0).getTime();     // midnight, 1 Jan 2027, the receiver's local time

function ribbonSVG(rb, k) {
  const r = rb.band, e = rb.edge, b = rb.bow, o5 = [0, 0.2, 0.45, 0.65, 1], o4 = [0, 0.35, 0.6, 1];
  const rect = (x, y, w, h, g) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${g}${k})"/>`;
  return `<svg class="rib" viewBox="0 0 900 1600" preserveAspectRatio="none" aria-hidden="true"><defs>
<linearGradient id="v${k}" x1="0" x2="1">${r.map((c, i) => `<stop offset="${o5[i]}" stop-color="${c}"/>`).join('')}</linearGradient>
<linearGradient id="h${k}" x1="0" x2="0" y2="1">${r.map((c, i) => `<stop offset="${o5[i]}" stop-color="${c}"/>`).join('')}</linearGradient>
<linearGradient id="l${k}" x1="0" y1="0" x2="1" y2="1">${b.map((c, i) => `<stop offset="${o4[i]}" stop-color="${c}"/>`).join('')}</linearGradient>
<linearGradient id="g${k}" x1="0" x2="1"><stop offset="0" stop-color="${e[0]}"/><stop offset=".5" stop-color="${e[1]}"/><stop offset="1" stop-color="${e[2]}"/></linearGradient>
<radialGradient id="k${k}"><stop offset="0" stop-color="${b[0]}"/><stop offset=".7" stop-color="${b[1]}"/><stop offset="1" stop-color="${b[3]}"/></radialGradient>
<filter id="s${k}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".6"/></filter></defs>
<g class="vt" filter="url(#s${k})">${rect(405, -20, 90, 790, 'v')}${rect(409, -20, 3, 790, 'g')}${rect(488, -20, 3, 790, 'g')}</g>
<g class="vb" filter="url(#s${k})">${rect(405, 830, 90, 790, 'v')}${rect(409, 830, 3, 790, 'g')}${rect(488, 830, 3, 790, 'g')}</g>
<g class="hl" filter="url(#s${k})">${rect(-20, 755, 440, 90, 'h')}${rect(-20, 759, 440, 3, 'g')}${rect(-20, 838, 440, 3, 'g')}</g>
<g class="hr" filter="url(#s${k})">${rect(480, 755, 440, 90, 'h')}${rect(480, 759, 440, 3, 'g')}${rect(480, 838, 440, 3, 'g')}</g>
<g class="bow" filter="url(#s${k})"><g class="tails">
<path d="M440 815 C 420 900, 370 980, 330 1080 L 372 1098 L 360 1050 L 395 1090 C 420 990, 452 900, 462 830 Z" fill="url(#l${k})" stroke="url(#g${k})" stroke-width="3"/>
<path d="M460 815 C 480 900, 530 980, 572 1076 L 530 1096 L 542 1048 L 506 1088 C 482 990, 450 900, 440 830 Z" fill="url(#l${k})" stroke="url(#g${k})" stroke-width="3"/>
<g transform="translate(560 1000) rotate(-8)"><path d="M0 0 C 20 -40, 10 -120, -90 -190" stroke="url(#g${k})" stroke-width="2.5" fill="none"/><rect x="-10" y="0" width="190" height="96" rx="10" fill="#0d0c0e" stroke="url(#g${k})" stroke-width="3"/><circle cx="8" cy="18" r="6" fill="none" stroke="url(#g${k})" stroke-width="2"/><text x="90" y="40" text-anchor="middle" font-family="Cinzel" font-size="20" fill="#e7c983" letter-spacing="3">FOR</text><text class="tagnm" x="88" y="80" text-anchor="middle" font-family="Great Vibes" font-size="38" fill="#f6e2ad"></text></g></g>
<g class="loops"><path d="M440 800 C 380 700, 250 690, 245 770 C 240 850, 370 860, 440 800 Z" fill="url(#l${k})" stroke="url(#g${k})" stroke-width="3"/><path d="M430 798 C 380 745, 300 740, 292 772" stroke="#ffffff22" stroke-width="5" fill="none"/><path d="M460 800 C 520 700, 650 690, 655 770 C 660 850, 530 860, 460 800 Z" fill="url(#l${k})" stroke="url(#g${k})" stroke-width="3"/><path d="M470 798 C 520 745, 600 740, 608 772" stroke="#ffffff22" stroke-width="5" fill="none"/></g>
<ellipse cx="450" cy="802" rx="42" ry="38" fill="url(#k${k})" stroke="url(#g${k})" stroke-width="3"/><path d="M434 790 l16 -10 l16 10 l-6 18 h-20 z" fill="url(#g${k})" opacity=".9"/></g></svg>`;
}

/** soft round glow sprite for the twinkles (drawn once) */
const sprite = (() => {
  let s = null;
  return () => {
    if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(0.25, 'rgba(255,230,170,.55)'); g.addColorStop(1, 'rgba(255,220,150,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return s;
  };
})();

export function Card(stageEl, opt = {}) {
  const k = ++uid, now = opt.now || (() => Date.now());
  const C = { el: stageEl, state: 'wrapped', live: !!opt.live, P: [], ambient: false, tm: [], fx: [], tw: [], taps: 0 };
  stageEl.innerHTML = `<div class="card wrapped"><img class="bg" alt="" decoding="async" fetchpriority="high"><div class="pfull"><img alt="Photo"></div><div class="vig"></div>
  <canvas class="fx"></canvas>
  <div class="msg"><div class="yr" aria-label="2027"><span>2</span><span>0</span><span>2</span><span>7</span></div><svg class="hny" viewBox="0 0 760 130" role="img" aria-label="Happy New Year"><text x="380" y="100" text-anchor="middle">Happy New Year</text></svg>
  <div class="pf"><div class="pfi"><img alt="Photo"></div><div class="pcap"></div></div><div class="nm"></div><div class="note"></div><div class="fr"></div></div>
  <div class="sweep"></div><div class="ribwrap"></div><div class="loomrib wrapl"><div class="lb lvt"></div><div class="lb lvb"></div><div class="lb lhl"></div><div class="lb lhr"></div><div class="lbow"><img alt="" src="/newyear/loom/bow.webp" decoding="async" draggable="false"></div><div class="ltag"><small>FOR</small><b></b></div></div><div class="bundle wrapl"><div class="fl fb"><i class="fa"></i><i class="bk"></i></div><div class="fl fll"><i class="fa"></i><i class="bk"></i></div><div class="fl flr"><i class="fa"></i><i class="bk"></i></div><div class="fl ft"><i class="fa"></i><i class="bk"></i></div><svg class="folds" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke-linecap="round"><path d="M0 0L50 56L100 0M0 100L58 50M100 100L42 50" stroke="#000" stroke-opacity=".45" stroke-width="1.6" vector-effect="non-scaling-stroke" style="stroke-width:6px;filter:blur(3px)"/><path d="M0 0L50 56L100 0M0 100L58 50M100 100L42 50" stroke="#fff6dc" stroke-opacity=".5" stroke-width="1" vector-effect="non-scaling-stroke" transform="translate(0 -.25)"/></g></svg><div class="tas t1"><i></i></div><div class="tas t2"><i></i></div><div class="knot"></div><div class="hk" aria-hidden="true"><i class="ht tl"></i><i class="ht tr"></i></div><div class="ltag"><small>FOR</small><b></b></div></div><div class="curtain wrapl"><div class="glow"></div><div class="flood"></div><div class="ch cl"></div><div class="ch cr"></div><div class="ltag"><small>FOR</small><b></b></div></div><canvas class="foil" aria-label="Gold foil: scratch to open"></canvas>
  <div class="hint"><span>PULL THE RIBBON · OR HOLD</span><i></i></div>
  <div class="cd" role="timer"><small>OPENS AT MIDNIGHT</small><b>00:00:00</b><p class="cdp"></p><button type="button" class="cdb"></button></div></div>`;
  const card = stageEl.firstChild, q = s => card.querySelector(s); C.card = card;
  const cv = q('canvas.fx'), cx = cv.getContext('2d'), fo = q('canvas.foil'), fx = fo.getContext('2d');
  let W = 0, H = 0, visible = true, off = { x: 0, y: 0 };
  const D = Math.min(2, window.devicePixelRatio || 1), RM = reduced();

  const fit = () => {
    const r = stageEl.getBoundingClientRect(); if (!r.width) return;
    W = r.width; H = r.height; cv.width = W * D; cv.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0);
    stageEl.style.setProperty('--W', W + 'px');
    if (C.mode === 'foil' && C.state === 'wrapped') drawFoil();
    if (RM) drawStill();
    placePhoto();
  };
  // the photo inside its frame: the same placement as the exports (photo.js)
  const frameEl = () => (card.classList.contains('pl-full') || card.classList.contains('pl-scene') ? q('.pfull') : q('.pfi'));
  function placePhoto() {
    const f = frameEl(), img = f && f.querySelector('img'); if (!img || !img.naturalWidth || !C.c) return;
    const r = photoRect(f.offsetWidth, f.offsetHeight, img.naturalWidth, img.naturalHeight, C.c);
    Object.assign(img.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  }
  C.frame = frameEl; C.placePhoto = placePhoto;
  C.setPhoto = pos => { Object.assign(C.c, pos); placePhoto(); };
  C.ro = new ResizeObserver(fit); C.ro.observe(stageEl);
  C.io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }); C.io.observe(stageEl);

  /* ---------- content ---------- */
  C.set = (c, cardData, photoSrc) => {
    C.c = c; C.mode = c.mode;
    if (C.data !== cardData && cardData) {
      C.data = cardData;
      for (const [a, b] of Object.entries(cardVars(cardData))) card.style.setProperty(a, b);
      const bg = q('.bg'); bg.classList.remove('ok'); bg.onload = () => bg.classList.add('ok'); bg.onerror = () => bg.classList.remove('ok');
      if (cardData.image720) { bg.sizes = '(max-width: 520px) 100vw, 480px'; bg.srcset = `${asset(cardData.image720)} 720w, ${asset(cardData.image)} 1080w`; } else bg.removeAttribute('srcset');
      bg.src = asset(cardData.image);
      const oldV = q('video.bgv'); if (oldV) oldV.remove();
      if (cardData.video && !RM) {
        const v = document.createElement('video'); v.className = 'bgv'; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
        v.oncanplay = () => { v.classList.add('ok'); v.play().catch(() => v.remove()); }; v.onerror = () => v.remove();
        v.src = asset(cardData.video); bg.after(v);
      }
      q('.ribwrap').innerHTML = ribbonSVG(cardData.ribbon || { band: ['#050506', '#2b2a2f', '#0e0e10', '#3a3940', '#0b0b0c'], edge: ['#8a6526', '#f6e2a4', '#9a7230'], bow: ['#3d3c44', '#101012', '#2c2b31', '#050506'] }, k);
      bindBow();
      C.fx = cardData.fx || []; C.tw = [];
      C.scene = cardData.kind === 'scene' && cardData.scene ? cardData.scene : null; C.z = 1; card.classList.toggle('k-scene', !!C.scene);
      if (C.scene) { const [l, t, w] = C.scene.photo; card.style.setProperty('--spx', l); card.style.setProperty('--spy', t); card.style.setProperty('--spw', w); card.style.setProperty('--sty', C.scene.ty); }
      else q('.bg').style.transform = '';
      twinkle(cardData).then(p => { if (C.data === cardData) { C.tw = p.map(t => ({ x: t[0], y: t[1], r: t[2], b: t[3], s: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28 })); if (RM) drawStill(); } });
      C.flakes = null;
    }
    const all = c.who === 'all', want = c.layout || 'full', layout = photoSrc ? (want === 'scene' && !C.scene ? 'full' : want) : '';
    for (const img of card.querySelectorAll('.pfull img, .pfi img')) {
      if (photoSrc) { if (img.getAttribute('src') !== photoSrc) { img.onload = placePhoto; img.src = photoSrc; } } else img.removeAttribute('src');
    }
    card.classList.toggle('nophoto', !photoSrc);
    card.className = card.className.replace(/\bpl-\w+/g, '').trim() + (layout ? ' pl-' + layout : '');
    q('.pcap').textContent = layout === 'polaroid' ? (c.caption || '') : '';
    card.classList.toggle('short', String(c.note || '').length <= 70);       // same rule as render.js
    card.classList.toggle('long', String(c.note || '').length > 80);         // a smaller photo frame
    q('.nm').textContent = all ? 'WISHING YOU ALL' : (c.to || '').toUpperCase();
    q('.note').textContent = c.note || '';
    q('.fr').textContent = c.from ? (all ? `from ${c.from}` : `with love, ${c.from}`) : '';
    const tg = q('.tagnm'); if (tg) tg.textContent = all ? 'You' : (c.to || 'You');
    card.querySelectorAll('.ltag b').forEach(b => { b.textContent = all ? 'You' : (c.to || 'You'); });
    q('.cdp').textContent = `${c.from || 'Someone'} sent you something. It unlocks when 2027 begins, your time.`;
    setMode(c.mode);
    fit();
  };
  // the wrapping classes: m-<wrap>, rs-<satin|loom>, fb-<sunrise|ember|heritage|heritage-border>, locked (midnight countdown over the wrapping)
  const setMode = m => {
    C.mode = m; const c = C.c || {};
    card.className = card.className.replace(/(^|\s)(m|rs|fb)-[\w-]+/g, ' ').trim() + ` m-${m} rs-${c.ribbon || 'satin'} fb-${c.fabric || 'sunrise'}`;
    C.pull = m === 'ribbon' && c.ribbon === 'loom' ? pullLoom : pullSatin;
    q('.hint span').textContent = HINTS[m] || '';
    loomTwinkles();
  };

  /* ---------- particles + decorations ---------- */
  const dust = (x, y, n, spd = 4) => {
    if (RM) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * spd * W / 400; C.P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, l: 1, d: 0.006 + Math.random() * 0.012, r: 0.6 + Math.random() * 2.2, g: 0.03, c: Math.random() < 0.2 ? '255,250,235' : '240,205,130' }); }
  };
  const firework = (x, y, b = 1) => {
    A.thump(0, 0.1 * b); for (let i = 0; i < 10; i++) setTimeout(() => A.noise(0, 0.03 * Math.random(), 0.03, 4000, 7000), 150 + Math.random() * 900);
    if (RM) return;
    const n = 70 * b, c = Math.random() < 0.5 ? '247,214,140' : '255,240,205';
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random() * 0.1, s = (2.2 + Math.random() * 1.6) * W / 400 * b; C.P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, d: 0.009 + Math.random() * 0.006, r: 1.1 + Math.random() * 1.2, g: 0.035, c, tr: 1 }); }
    dust(x, y, 20, 1.5);
  };
  C.dust = dust; C.firework = firework;
  const has = f => C.fx.includes(f);
  // the image box (108% of the card, centred, moved by the parallax) → card px
  const ix = x => (C.scene ? W / 2 + (x * W - W / 2) * C.z : -0.04 * W + x * 1.08 * W + off.x), iy = y => (C.scene ? H / 2 + (y * H - H / 2) * C.z : -0.04 * H + y * 1.08 * H + off.y);
  const outsideText = (x, y) => y < 0.09 || y > 0.82 || x < 0.08 || x > 0.92;
  function drawTwinkles(t, still) {
    const s = sprite(); cx.globalCompositeOperation = 'lighter';
    for (const p of C.tw) {
      const a = still ? p.b * 0.55 : p.b * (0.12 + 0.88 * Math.pow(Math.max(0, Math.sin(t * p.s + p.ph)), 3));
      if (a < 0.02) continue;
      const r = Math.max(3, p.r * W * 2.2) * (still ? 1 : 0.85 + 0.3 * a);
      cx.globalAlpha = Math.min(1, a); cx.drawImage(s, ix(p.x) - r, iy(p.y) - r, r * 2, r * 2);
    }
    cx.globalAlpha = 1;
  }
  function drawStill() { if (!W) return; cx.clearRect(0, 0, W, H); if (C.scene) drawScene(cx, W, H, C.scene, 0, 1, { still: true }); if (has('twinkle') || C.scene) drawTwinkles(0, true); }
  function weather(t) {
    if (!C.flakes) {
      C.flakes = [];
      if (has('snow')) for (let i = 0; i < 46; i++) C.flakes.push({ k: 's', x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, v: 0.00025 + Math.random() * 0.0005, w: Math.random() * 6.28 });
      if (has('bokeh')) for (let i = 0; i < 9; i++) C.flakes.push({ k: 'b', x: Math.random(), y: Math.random(), r: 10 + Math.random() * 26, v: 0.00008 + Math.random() * 0.00012, w: Math.random() * 6.28 });
    }
    for (const f of C.flakes) {
      f.y += f.v * (f.k === 's' ? 1 : -1); if (f.y > 1.05) f.y = -0.05; if (f.y < -0.05) f.y = 1.05;
      const x = (f.x + Math.sin(t * 0.6 + f.w) * 0.01) * W, y = f.y * H;
      if (f.k === 's') { cx.fillStyle = 'rgba(255,255,255,.75)'; cx.beginPath(); cx.arc(x, y, f.r, 0, 6.283); cx.fill(); }
      else { const g = cx.createRadialGradient(x, y, 0, x, y, f.r * W / 300); g.addColorStop(0, 'rgba(255,225,160,.22)'); g.addColorStop(1, 'rgba(255,225,160,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, f.r * W / 300, 0, 6.283); cx.fill(); }
    }
  }
  function glitter() {
    if (Math.random() < 0.14) {
      let x, y; do { x = Math.random(); y = Math.random(); } while (!outsideText(x, y));
      C.P.push({ x: x * W, y: y * H, vx: 0, vy: 0, l: 1, d: 0.03, r: 2 + Math.random() * 3, g: 0, c: '255,246,220', star: 1 });
    }
  }
  let lastSweep = 0;
  const loop = ts => {
    if (C.dead) return; requestAnimationFrame(loop);
    if (!W || !visible || document.hidden || RM) return;
    const t = ts / 1000; cx.clearRect(0, 0, W, H);
    if (C.scene) {                                           // slow Ken Burns zoom of the art, then its living parts
      C.z = sceneZoom(t); q('.bg').style.transform = `scale(${C.z.toFixed(5)})`;
      drawScene(cx, W, H, C.scene, t, C.z); drawTwinkles(t, false);
      if (C.ambient && t > (C.nextFw || 0)) { const [fx_, fy_] = fwAt(C.scene, Math.random(), Math.random() * 0.25); firework(W * fx_, H * fy_, 0.7); C.nextFw = t + 1.2 + Math.random() * 2; }
    }
    if (has('bokeh') || has('snow')) weather(t);
    if (has('twinkle')) drawTwinkles(t, false);
    if (has('glitter')) glitter();
    if (has('shimmer') && ts - lastSweep > 6000 && C.state !== 'wrapped-hidden') { lastSweep = ts; const sw = q('.sweep'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go'); }
    cx.globalCompositeOperation = 'lighter';
    if (C.ambient && Math.random() < 0.3) C.P.push({ x: Math.random() * W, y: H + 5, vx: (Math.random() - 0.5) * 0.2, vy: -(0.3 + Math.random() * 0.6), l: 1, d: 0.003, r: 0.6 + Math.random() * 1.4, g: -0.001, c: '240,210,140' });
    for (let i = C.P.length - 1; i >= 0; i--) {
      const p = C.P[i]; p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g; p.x += p.vx; p.y += p.vy; p.l -= p.d;
      if (p.l <= 0) { C.P.splice(i, 1); continue; }
      if (p.star) {                                            // glitter: a 4-point star that flashes and fades
        const a = Math.sin(p.l * Math.PI), r = p.r * (0.5 + a);
        cx.strokeStyle = `rgba(${p.c},${a})`; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(p.x - r * 2, p.y); cx.lineTo(p.x + r * 2, p.y); cx.moveTo(p.x, p.y - r * 2); cx.lineTo(p.x, p.y + r * 2); cx.stroke();
        cx.fillStyle = `rgba(${p.c},${a})`; cx.beginPath(); cx.arc(p.x, p.y, r * 0.45, 0, 6.283); cx.fill(); continue;
      }
      const a = p.l * (p.tr ? (0.6 + 0.4 * Math.sin(p.l * 40)) : 1); cx.fillStyle = `rgba(${p.c},${a})`;
      cx.beginPath(); cx.arc(p.x, p.y, p.r * (p.tr ? 1 : p.l + 0.3), 0, 6.283); cx.fill();
    }
  };
  requestAnimationFrame(loop);

  /* ---------- reveal ---------- */
  // each wrapping opens its own way first (ms until the card itself opens)
  const OPEN_MS = { ribbon: 350, foil: 350, curtain: 850, bundle: 1650 };
  C.openDelay = () => (RM ? 300 : OPEN_MS[C.mode] || 350);
  C.reveal = () => {
    if (C.state !== 'wrapped') return; C.state = 'open'; C.locked = false; clearInterval(C.iv);
    card.classList.remove('locked');
    if (C.pull) { C.pull(0); card.querySelectorAll('.drag').forEach(e => e.classList.remove('drag')); }
    const d = C.openDelay(), base = d - 350;
    if (C.mode === 'bundle' && !RM) {                         // the knot loosens, the tassels swing, then the flaps unfold
      card.classList.add('loose'); A.noise(0, 0.06, 0.3, 500, 1400);
      C.tm.push(setTimeout(() => { card.classList.add('gone'); [0, 0.25, 0.5, 0.75].forEach(t => A.noise(t, 0.05, 0.45, 600, 2600)); }, 380));
    } else if (C.mode === 'curtain' && !RM) {
      card.classList.add('gone'); A.noise(0, 0.07, 0.8, 500, 2200);
    } else { card.classList.add('gone'); A.noise(0, 0.18, 0.9, 300, 4500); }
    fo.classList.add('fade'); A.bell(784, 0.15 + base / 1000, 0.08);
    C.tm.push(setTimeout(() => {
      card.classList.remove('wrapped'); card.classList.add('open');
      const sw = q('.sweep'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go');
      dust(W / 2, H / 2, 140, 6); if (A.playing() !== C.c.music) A.playMusic(C.c.music);
    }, d));
    C.tm.push(setTimeout(() => { card.classList.add('play'); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => A.bell(f, i * 0.12, 0.08)); }, base + 900));
    [[1.9, 0.3, 0.17, 1.1], [2.5, 0.75, 0.13, 1], [3.2, 0.5, 0.08, 0.8], [4.3, 0.2, 0.22, 0.9], [5.0, 0.8, 0.2, 0.9]].forEach(([t, xf, yf, b]) => C.tm.push(setTimeout(() => {
      if (C.scene) { const [x, y] = fwAt(C.scene, xf, yf); firework(W * x, H * y, b * 0.75); } else firework(W * xf, H * yf, b);
    }, base + t * 1000)));
    C.tm.push(setTimeout(() => { C.ambient = true; }, base + 2000));
    C.tm.push(setTimeout(() => opt.onOpen && opt.onOpen(), RM ? 600 : base + 5200));
  };
  C.reset = () => {
    C.tm.forEach(clearTimeout); C.tm = []; clearInterval(C.iv); C.state = 'wrapped'; C.ambient = false; C.P.length = 0; C.taps = 0;
    card.classList.remove('open', 'play', 'gone', 'static', 'loose', 'locked'); card.classList.add('wrapped'); fo.classList.remove('fade');
    if (C.c) setMode(C.c.mode);
    if (C.pull) C.pull(0);
    C.locked = false;
    if (C.mode === 'foil') requestAnimationFrame(drawFoil);
    if (C.c && C.c.midnight && C.live) startMidnight();
  };
  C.showOpen = () => { C.tm.forEach(clearTimeout); clearInterval(C.iv); C.state = 'open'; card.classList.remove('wrapped', 'gone', 'play'); card.classList.add('open', 'static'); fo.classList.add('fade'); };
  C.destroy = () => { C.dead = true; C.tm.forEach(clearTimeout); clearInterval(C.iv); C.ro.disconnect(); C.io.disconnect(); };

  /* ---------- pulling the ribbon (satin SVG or the Festive Loom bow image) ---------- */
  function pullSatin(p) {
    const bow = q('.bow'), loops = q('.loops'), tails = q('.tails'); if (!bow) return;
    bow.style.transform = `translateY(${p * 60}px)`; loops.style.transform = `translate(450px,800px) scale(${1 - 0.28 * p},${1 - 0.12 * p}) translate(-450px,-800px)`; tails.style.transform = `translate(450px,815px) scale(1,${1 + 0.35 * p}) translate(-450px,-815px)`;
  }
  function pullLoom(p) {                                     // squash / stretch the woven bow as it is pulled
    const b = q('.lbow'); if (b) b.style.transform = p ? `translateY(${p * 6}%) scale(${1 + 0.08 * p},${1 - 0.14 * p})` : '';
    const t = q('.loomrib .ltag'); if (t) t.style.transform = p ? `translateY(${p * 8}%) rotate(${-8 + 6 * p}deg)` : '';
  }
  function bindBow() { /* gestures are bound once for every wrapping (bindWraps); kept for the satin SVG rebuild */ }
  let loomPts = null;
  function loomTwinkles() {                                  // the woven bow's fairy lights twinkle (its highlight mask)
    const box = q('.lbow'); if (!box || box.dataset.tw || C.mode !== 'ribbon' || (C.c && C.c.ribbon) !== 'loom' || RM) return;
    box.dataset.tw = '1';
    (loomPts ||= fetch('/newyear/loom/bow-twinkle.json').then(r => r.json()).catch(() => ({ points: [] }))).then(j => {
      box.insertAdjacentHTML('beforeend', j.points.map(([x, y, r, b]) => `<i class="tw" style="left:${x * 100}%;top:${y * 100}%;width:${r * 260}%;animation-delay:${(Math.random() * 2.4).toFixed(2)}s;animation-duration:${(1.4 + Math.random() * 1.6).toFixed(2)}s;opacity:${b}"></i>`).join(''));
    });
  }

  /* ---------- opening gestures for every wrapping (one binder; each wrapping has the same fallbacks):
     ribbon: drag anywhere in any direction (the bow follows), hold 650 ms, or tap twice
     bundle: tap the knot, drag any flap outward, hold 650 ms, or tap twice anywhere
     curtain: swipe left or right, tap, or hold 650 ms ---------- */
  function bindWraps() {
    if (!C.live) return;
    const layers = [q('svg.rib') ? null : null, ...card.querySelectorAll('.wrapl')];
    const handle = el => {
      let dr = null, hold = 0;
      const startOk = () => C.state === 'wrapped' && !C.locked && C.mode !== 'foil';
      el.addEventListener('pointerdown', e => {
        if (!startOk()) return; e.preventDefault();
        dr = { x: e.clientX, y: e.clientY, p: 0, knot: !!e.target.closest('.knot, .tas, .hk, .bundle .ltag') };
        el.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (_) {}
        A.ensure(); A.noise(0, 0.05, 0.4, 400, 900);
        clearTimeout(hold); hold = setTimeout(() => { if (dr && dr.p < 0.15) { dr = null; C.reveal(); } }, 650);
      });
      el.addEventListener('pointermove', e => {
        if (!dr) return;
        const dx = e.clientX - dr.x, dy = e.clientY - dr.y;
        const dist = C.mode === 'curtain' ? Math.abs(dx) / (W * 0.22) : Math.hypot(dx, dy) / (H * 0.16);
        const p = Math.max(0, Math.min(1, dist)); dr.p = p; if (p > 0.15) clearTimeout(hold);
        if (C.mode === 'ribbon') C.pull(p);
        else if (C.mode === 'curtain') { card.style.setProperty('--peek', (p * 8).toFixed(2) + '%'); }
        if (p > 0.98) { dr = null; clearTimeout(hold); C.reveal(); }
      });
      const end = () => {
        clearTimeout(hold); if (!dr) return; const { p, knot } = dr; dr = null; el.classList.remove('drag'); card.style.removeProperty('--peek');
        if (p > 0.5 || (knot && p < 0.05) || (C.mode === 'curtain' && p < 0.05)) return C.reveal();
        if (C.pull) C.pull(0);
        if (p < 0.05) { C.taps++; if (C.taps >= 2) C.reveal(); else opt.onHint && opt.onHint(); }
      };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    };
    layers.filter(Boolean).forEach(handle);
    // the satin ribbon is an SVG rebuilt per card: delegate from the card
    let sd = null;
    card.addEventListener('pointerdown', e => { const rib = e.target.closest('svg.rib'); if (!rib || C.state !== 'wrapped' || C.locked || C.mode !== 'ribbon' || (C.c && C.c.ribbon === 'loom')) return; e.preventDefault(); sd = { el: rib, x: e.clientX, y: e.clientY, p: 0 }; rib.classList.add('drag'); try { rib.setPointerCapture(e.pointerId); } catch (_) {} A.ensure(); A.noise(0, 0.05, 0.4, 400, 900); clearTimeout(sd.h); sd.h = setTimeout(() => { if (sd && sd.p < 0.15) { sd = null; C.reveal(); } }, 650); });
    card.addEventListener('pointermove', e => { if (!sd) return; const p = Math.max(0, Math.min(1, Math.hypot(e.clientX - sd.x, e.clientY - sd.y) / (H * 0.16))); sd.p = p; if (p > 0.15) clearTimeout(sd.h); C.pull(p); if (p > 0.98) { clearTimeout(sd.h); sd = null; C.reveal(); } });
    const sEnd = () => { if (!sd) return; clearTimeout(sd.h); const p = sd.p; sd.el.classList.remove('drag'); sd = null; if (p > 0.5) C.reveal(); else { C.pull(0); if (p < 0.05) { C.taps++; if (C.taps >= 2) C.reveal(); else opt.onHint && opt.onHint(); } } };
    card.addEventListener('pointerup', sEnd); card.addEventListener('pointercancel', sEnd);
  }
  bindWraps();

  /* ---------- gold foil: scratch; opens at ~42% ---------- */
  function drawFoil() {
    const r = stageEl.getBoundingClientRect(); if (!r.width) return;
    fo.width = r.width * D; fo.height = r.height * D; const w = fo.width, h = fo.height; fx.globalCompositeOperation = 'source-over';
    const g = fx.createLinearGradient(0, 0, w, h); [['#7a5a22', 0], ['#e9cf8f', 0.25], ['#b48a42', 0.45], ['#fbecc0', 0.6], ['#9a7230', 0.8], ['#e3c27e', 1]].forEach(([c, o]) => g.addColorStop(o, c));
    fx.fillStyle = g; fx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) { fx.fillStyle = `rgba(255,250,230,${Math.random() * 0.35})`; fx.fillRect(Math.random() * w, Math.random() * h, D, D); }
    fx.strokeStyle = 'rgba(90,60,20,.35)'; fx.lineWidth = 2 * D; fx.strokeRect(14 * D, 14 * D, w - 28 * D, h - 28 * D);
    fx.fillStyle = 'rgba(70,45,12,.85)'; fx.textAlign = 'center'; fx.font = `${w * 0.05}px Cinzel, serif`; fx.fillText(C.c && C.c.who === 'all' ? 'A WISH FOR' : 'A GIFT FOR', w / 2, h * 0.4);
    fx.font = `${w * 0.13}px "Great Vibes", cursive`; fx.fillText(C.c && C.c.who !== 'all' && C.c.to ? C.c.to : 'You', w / 2, h * 0.5);
    fx.font = `italic ${w * 0.05}px "Cormorant Garamond", serif`; fx.fillText('scratch the gold to open', w / 2, h * 0.6);
  }
  C.drawFoil = drawFoil;
  if (C.live) {
    let sc = false, moves = 0;
    const pos = e => { const r = fo.getBoundingClientRect(); return [(e.clientX - r.left) * D, (e.clientY - r.top) * D]; };
    const check = () => {
      if (C.state !== 'wrapped') return;
      const d = fx.getImageData(0, 0, fo.width, fo.height).data; let c = 0, t = 0;
      for (let i = 3; i < d.length; i += 4 * 97) { t++; if (d[i] < 40) c++; }
      if (c / t > 0.42) C.reveal();
    };
    const scratch = e => { const [x, y] = pos(e); fx.globalCompositeOperation = 'destination-out'; fx.beginPath(); fx.arc(x, y, 30 * D, 0, 6.283); fx.fill(); if (++moves % 6 === 0) A.noise(0, 0.035, 0.08, 2500, 5000); if (moves % 15 === 0) check(); };
    fo.addEventListener('pointerdown', e => { if (C.state !== 'wrapped') return; sc = true; try { fo.setPointerCapture(e.pointerId); } catch (_) {} A.ensure(); scratch(e); });
    fo.addEventListener('pointermove', e => { if (sc) scratch(e); });
    fo.addEventListener('pointerup', () => { sc = false; check(); }); fo.addEventListener('pointercancel', () => { sc = false; });
  }

  /* ---------- midnight: 1 Jan 2027 00:00, receiver's local time ---------- */
  const pad = n => String(n).padStart(2, '0');
  let target = 0, lastS = -1;
  function startMidnight() {
    target = opt.preview ? 0 : NY();
    const btn = q('.cdb');
    if (!opt.preview && target - now() <= 0) return;                 // already 2027: the wrapping opens the normal way
    C.locked = true; card.classList.add('locked');
    if (opt.preview) { btn.textContent = 'Preview the last 10 seconds'; q('.cd b').textContent = '00:00:10'; return; }
    btn.textContent = 'Open early'; lastS = -1;
    C.iv = setInterval(tick, 250); tick();
  }
  function tick() {
    const ms = target - now(), s = Math.ceil(ms / 1000), b = q('.cd b');
    if (ms > 86400000) { const d = Math.ceil(ms / 86400000); b.textContent = `${d} ${d === 1 ? 'DAY' : 'DAYS'}`; return; }
    b.textContent = `${pad(Math.floor(Math.max(0, s) / 3600))}:${pad(Math.floor(Math.max(0, s) / 60) % 60)}:${pad(Math.max(0, s) % 60)}`;
    if (s <= 10 && s > 0 && lastS !== s) A.bell(s <= 3 ? 1318.5 : 880, 0, 0.04, 0.4);
    lastS = s;
    if (ms <= 0) { clearInterval(C.iv); C.tm.push(setTimeout(() => { C.reveal(); C.tm.push(setTimeout(() => firework(W * 0.5, H * 0.2, 1.3), 700)); }, 250)); }
  }
  q('.cdb').addEventListener('click', () => {
    A.ensure();
    if (opt.preview) { clearInterval(C.iv); lastS = -1; const base = Date.now(); C.iv = setInterval(() => tickPreview(10000 - (Date.now() - base)), 250); tickPreview(10000); return; }
    C.reveal();                                                    // "Open early"
  });
  function tickPreview(ms) {
    const s = Math.ceil(ms / 1000); q('.cd b').textContent = `00:00:${pad(Math.max(0, s))}`;
    if (s <= 10 && s > 0 && lastS !== s) A.bell(s <= 3 ? 1318.5 : 880, 0, 0.04, 0.4); lastS = s;
    if (ms <= 0) { clearInterval(C.iv); C.tm.push(setTimeout(() => { C.reveal(); C.tm.push(setTimeout(() => firework(W * 0.5, H * 0.2, 1.3), 700)); }, 250)); }
  }

  /* ---------- parallax: background moves slightly against the text on pointer move ---------- */
  if (C.live) {
    stageEl.addEventListener('pointermove', e => {
      if (e.buttons || RM || !has('parallax')) return;
      const r = stageEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      off = { x: -x * 14, y: -y * 14 };
      card.style.transform = `rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
      q('.bg').style.transform = `translate(${off.x}px,${off.y}px)`; const v = q('video.bgv'); if (v) v.style.transform = q('.bg').style.transform;
      q('.msg').style.transform = `translate(${x * 8}px,${y * 8}px)`;
    });
    stageEl.addEventListener('pointerleave', () => { off = { x: 0, y: 0 }; card.style.transform = ''; q('.bg').style.transform = ''; q('.msg').style.transform = ''; const v = q('video.bgv'); if (v) v.style.transform = ''; });
  }
  card.classList.toggle('live', C.live);
  if (opt.teaser) card.classList.add('teaser');
  return C;
}
