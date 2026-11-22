// frost.js: frosted-glass canvas with the recipient's name, wipe + blow (mic) to clear.
// Used by the "frost" windows (stable, cottage).

const $ = s => document.querySelector(s);

function fern(x, x0, y0, a, len, dep) {
  const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
  x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
  if (dep > 0) for (let k = 1; k <= 3; k++) {
    const px = x0 + (x1 - x0) * k / 4, py = y0 + (y1 - y0) * k / 4;
    fern(x, px, py, a + 0.7, len * 0.38, dep - 1);
    fern(x, px, py, a - 0.7, len * 0.38, dep - 1);
  }
}

export function makeFrost(c, label) {
  const r = c.getBoundingClientRect(), dp = devicePixelRatio || 1;
  c.width = Math.round(r.width * dp); c.height = Math.round(r.height * dp);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(dp, 0, 0, dp, 0, 0);
  const w = r.width, h = r.height;
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(232,240,250,.97)'); g.addColorStop(1, 'rgba(198,214,234,.97)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 1600; i++) {
    x.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`;
    const s = Math.random() * 2; x.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 0.7;
  for (let i = 0; i < 24; i++) {
    const e = i % 4; let x0, y0, a;
    if (e === 0) { x0 = Math.random() * w; y0 = 0; a = Math.PI / 2; }
    else if (e === 1) { x0 = Math.random() * w; y0 = h; a = -Math.PI / 2; }
    else if (e === 2) { x0 = 0; y0 = Math.random() * h; a = 0; }
    else { x0 = w; y0 = Math.random() * h; a = Math.PI; }
    fern(x, x0, y0, a + (Math.random() - 0.5) * 0.8, 30 + Math.random() * 40, 2);
  }
  if (label) {
    x.globalCompositeOperation = 'destination-out';
    x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.9)';
    x.font = '46px "Pinyon Script", cursive';
    x.fillText(label, w / 2, h * 0.6, w - 16);
    x.globalCompositeOperation = 'source-over';
  }
  return { c, x, w, h };
}

export function erase(F, px, py, r) {
  const x = F.x;
  x.globalCompositeOperation = 'destination-out';
  const g = x.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
  x.globalCompositeOperation = 'source-over';
}

/** Share of the glass that is clear (0..1), sampled. */
export function coverage(F) {
  const d = F.x.getImageData(0, 0, F.c.width, F.c.height).data;
  let n = 0, t = 0;
  for (let i = 3; i < d.length; i += 4 * 29) { t++; if (d[i] < 70) n++; }
  return n / t;
}

/** Wire up the frost interaction; calls ctx.complete() when ~52% is clear. */
export function frostInteraction(ctx, { label }) {
  const gsap = window.gsap;
  const c = $('#frost'), mic = $('#micB');
  c.classList.remove('hidden'); mic.classList.remove('hidden');
  let F = null, lastChk = 0;

  const check = () => {
    const t = performance.now();
    if (ctx.done || !F || t - lastChk < 250) return;
    lastChk = t;
    if (coverage(F) > 0.52) ctx.complete();
  };

  const build = () => {
    F = makeFrost(c, label);
    let down = false, lx = 0, ly = 0;
    const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener('pointerdown', e => {
      if (ctx.done) return;
      e.preventDefault(); ctx.audio.unlock(); down = true; ctx.sounds.play('frost');
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      [lx, ly] = pos(e); erase(F, lx, ly, 24);
    });
    c.addEventListener('pointermove', e => {
      if (!down || ctx.done) return;
      e.preventDefault();
      const [x, y] = pos(e), dist = Math.hypot(x - lx, y - ly), st = Math.max(1, Math.ceil(dist / 8));
      for (let i = 1; i <= st; i++) erase(F, lx + (x - lx) * i / st, ly + (y - ly) * i / st, 24);
      lx = x; ly = y; check();
    });
    ['pointerup', 'pointercancel'].forEach(ev => c.addEventListener(ev, () => { down = false; check(); }));
  };
  (document.fonts ? document.fonts.load('46px "Pinyon Script"') : Promise.resolve()).then(build, build);

  // Blow into the mic
  mic.onclick = async () => {
    ctx.audio.unlock();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const a = ctx.audio.unlock(), src = a.createMediaStreamSource(stream), an = a.createAnalyser();
      an.fftSize = 512; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      mic.textContent = '🌬️ Now blow!';
      let base = 0, blow = 0; const t0 = performance.now();
      (function lp() {
        if (ctx.done || !F) { stream.getTracks().forEach(t => t.stop()); return; }
        an.getFloatTimeDomainData(buf);
        let r = 0; for (let i = 0; i < buf.length; i++) r += buf[i] * buf[i];
        r = Math.sqrt(r / buf.length);
        if (performance.now() - t0 < 500) base = Math.max(base, r);
        else if (r > Math.max(0.05, base * 2.5)) {
          const k = Math.min(1, r * 5);
          for (let i = 0; i < 4 + k * 10; i++) erase(F, Math.random() * F.w, F.h - Math.random() * F.h * Math.min(1, 0.2 + blow), 12 + Math.random() * 20);
          blow = Math.min(1.3, blow + 0.014 * k); check();
        }
        requestAnimationFrame(lp);
      })();
    } catch (e) {
      ctx.toast('Mic not available — wipe with your finger ☝️');
      ctx.showFallback();
    }
  };

  // "or tap here" → wipe from the bottom up
  ctx.fallback('or tap here to wipe', () => {
    if (!F) { ctx.complete(); return; }
    const o = { y: F.h + 20 };
    gsap.to(o, {
      y: -30, duration: 0.7, ease: 'none',
      onUpdate: () => { for (let i = 0; i < 6; i++) erase(F, Math.random() * F.w, o.y - Math.random() * 30, 28); },
      onComplete: () => ctx.complete(),
    });
  }, 5000);
}

/** Shared reveal timeline for frost windows. */
export function frostReveal(ctx, { tune = null, longs = [7, 16] } = {}) {
  const gsap = window.gsap;
  const tl = gsap.timeline();
  tl.call(() => $('#micB').classList.add('hidden'), null, 0);
  tl.to('#frost', { autoAlpha: 0, duration: 1.4, ease: 'power1.out' }, 0);
  tl.call(() => {
    ctx.scene.classList.add('lit');
    const sv = ctx.scene.querySelector('svg'); sv && sv.classList.add('lit');
    ctx.audio.choir();
    if (tune) ctx.audio.playTune(tune, { isLong: i => longs.includes(i) });
    ctx.sparkleAt(ctx.win, 40);
  }, null, 0.5);
  tl.to({}, { duration: 0.01 }, 2.6); // open button appears at 2.6 s
  return tl;
}
