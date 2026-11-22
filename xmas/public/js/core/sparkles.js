// sparkles.js: background snow + sparkle bursts on two fixed canvases.

let sky, sx, fxc, fx, VW = 0, VH = 0, flakes = [], parts = [];
const COLORS = ['#f6d87a', '#fff3c4', '#ffffff', '#e8c877'];

function resize() {
  const dp = Math.min(devicePixelRatio || 1, 2);
  VW = innerWidth; VH = innerHeight;
  [sky, fxc].forEach(c => { c.width = VW * dp; c.height = VH * dp; c.getContext('2d').setTransform(dp, 0, 0, dp, 0, 0); });
}

export function initSky() {
  sky = document.createElement('canvas'); sky.className = 'sky';
  fxc = document.createElement('canvas'); fxc.className = 'fx';
  document.body.prepend(sky); document.body.append(fxc);
  sx = sky.getContext('2d'); fx = fxc.getContext('2d');
  resize(); addEventListener('resize', resize);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  flakes = Array.from({ length: reduced ? 25 : 70 }, () => ({
    x: Math.random() * VW, y: Math.random() * VH, r: Math.random() * 2 + 0.6, s: Math.random() * 0.5 + 0.25, w: Math.random() * 6,
  }));
  requestAnimationFrame(loop);
}

function loop(t) {
  sx.clearRect(0, 0, VW, VH); sx.fillStyle = 'rgba(255,255,255,.7)';
  for (const f of flakes) {
    f.y += f.s; f.x += Math.sin(t / 1500 + f.w) * 0.3;
    if (f.y > VH + 4) { f.y = -4; f.x = Math.random() * VW; }
    sx.beginPath(); sx.arc(f.x, f.y, f.r, 0, 7); sx.fill();
  }
  if (parts.length) {
    fx.clearRect(0, 0, VW, VH);
    parts = parts.filter(p => p.l > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.vx *= 0.98; p.l -= 0.011;
      fx.globalAlpha = Math.max(0, p.l); fx.fillStyle = p.c;
      fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 7); fx.fill();
    }
    fx.globalAlpha = 1;
    if (!parts.length) fx.clearRect(0, 0, VW, VH);
  }
  requestAnimationFrame(loop);
}

export function sparkle(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = Math.random() * 6 + 1.5;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, l: 1, r: Math.random() * 2.5 + 1, c: COLORS[i % 4] });
  }
}

export function sparkleAt(el, n) {
  const r = el.getBoundingClientRect();
  sparkle(r.left + r.width / 2, r.top + r.height / 3, n);
}
