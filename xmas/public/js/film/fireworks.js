// fireworks.js: the sky layer behind the 3D scene. Closed-form physics (each spark's position is a
// function of its age), bloom from two downscaled copies. Only the tree and lanterns styles have a show.

import { W, H, cl, lerp, oc, hash } from './timeline.js';
import { UI } from './fonts.js';

function pos(px, py, vx, vy, kk, g, a) { const e = Math.exp(-kk * a), f = (1 - e) / kk; return [px + vx * f, py + g * a / kk + (vy - g / kk) * f]; }
const mix = (cols, f) => { f = cl(f) * (cols.length - 1); const i = Math.min(cols.length - 2, Math.floor(f)), u = f - i, a = cols[i], b = cols[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; };
function sphere(n, seed) {
  const r = [], ga = Math.PI * (3 - Math.sqrt(5)), ra = hash(seed) * 6.28, rb = hash(seed + 1) * 6.28;
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - y * y), th = i * ga, x = Math.cos(th) * rr, z = Math.sin(th) * rr; const y2 = y * Math.cos(ra) - z * Math.sin(ra), z2 = y * Math.sin(ra) + z * Math.cos(ra); r.push([x * Math.cos(rb) + z2 * Math.sin(rb), y2, -x * Math.sin(rb) + z2 * Math.cos(rb)]); }
  return r;
}
const C = { white: [255, 250, 240], pink: [255, 120, 205], rose: [255, 70, 150], orange: [255, 150, 50], red: [230, 60, 40], blue: [120, 150, 255], deep: [80, 95, 255], violet: [175, 120, 255], gold: [255, 214, 140], amber: [255, 165, 70], ember: [190, 90, 30], green: [90, 255, 170], cyan: [110, 230, 255], silver: [225, 232, 255] };
function namePts(name, font) {
  const kk = document.createElement('canvas'); kk.width = 760; kk.height = 220; const x = kk.getContext('2d', { willReadFrequently: true }); let fs = 150; x.font = font.replace('SZ', fs);
  while (x.measureText(name).width > 470 && fs > 40) { fs -= 6; x.font = font.replace('SZ', fs); }
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 380, 110);
  const d = x.getImageData(0, 0, 760, 220).data, r = [], st = fs > 100 ? 9 : 8;
  for (let y = 0; y < 220; y += st) for (let xx = (y / st % 2) * st / 2; xx < 760; xx += st) if (d[(y * 760 + (xx | 0)) * 4 + 3] > 150) r.push([xx - 380, y - 110]);
  return r;
}
function ringOf(o) {
  const st = [];
  if (o.shape) o.shape.forEach((p, i) => { const j = (hash(i * 1.3 + o.seed) - .5) * .06; st.push({ vx: p[0] * o.k * (1 + j), vy: p[1] * o.k * (1 + j), b: 1, lf: .9 + hash(i + o.seed) * .2, ph: hash(i * 7 + o.seed) }); });
  else sphere(o.n, o.seed).forEach((d, i) => { const s = o.speed * (.94 + hash(i * 3.7 + o.seed) * .12); st.push({ vx: d[0] * s, vy: d[1] * s, b: .55 + .45 * (d[2] + 1) / 2, lf: .85 + hash(i + o.seed) * .3, ph: hash(i * 7 + o.seed) }); });
  return { ...o, st };
}

export function createSky({ lite = false } = {}) {
  const sky = document.createElement('canvas'); sky.width = W; sky.height = H; const k = sky.getContext('2d');
  const g1 = document.createElement('canvas'); g1.width = W / 4; g1.height = H / 4; const x1 = g1.getContext('2d');
  const g2 = document.createElement('canvas'); g2.width = W / 12; g2.height = H / 12; const x2 = g2.getContext('2d');
  const BGS = (() => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#020208'); g.addColorStop(.6, '#07060f'); g.addColorStop(1, '#120a0c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${hash(i) * .45 + .08})`; x.fillRect(hash(i + 1) * W, hash(i + 2) * H * .7, 1.2, 1.2); }
    for (let i = 0; i < 22; i++) { const r = 30 + hash(i + 9) * 70, xx = hash(i + 10) * W, yy = H * .6 + hash(i + 11) * H * .45, gg = x.createRadialGradient(xx, yy, 0, xx, yy, r); gg.addColorStop(0, `rgba(255,${160 + hash(i) * 60 | 0},90,.16)`); gg.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = gg; x.fillRect(xx - r, yy - r, r * 2, r * 2); }
    return c;
  })();
  let SHOW = [];

  /** The show for a style (tree, lanterns) with the name written in sparks. nf = {latin, fam}. */
  function buildShowFor(style, name, NF) {
    let sd2 = 1; const Sh = (t0, x0, tb, bx, by, rings, boom = 1) => ({ t0, x0, tb, bx, by, boom, rings: rings.map(r => ringOf({ ...r, n: lite && r.n ? Math.round(r.n * .6) : r.n, seed: (sd2 += 17) })) });
    const nf = NF.latin ? `900 SZpx ${UI}` : `600 SZpx ${NF.fam}`;
    const war = (t0, x, tb, y, a, b, boom = 1) => Sh(t0, x, tb, x, y, [{ n: 160, speed: 110, k: 1.5, g: 30, life: 1.4, cols: [C.white, a, b], trail: .22, size: 1 }, { n: 380, speed: 340, k: 1.15, g: 46, life: 3, cols: [C.white, a, b], trail: .8, size: 1, glitter: 1 }], boom);
    if (style === 'tree') SHOW = [war(18.8, W * .25, 19.6, H * .16, C.gold, C.red), war(19.4, W * .78, 20.2, H * .13, C.cyan, C.blue), Sh(20.3, W * .5, 21.2, W * .5, H * .09, [{ shape: namePts(name, nf), k: 2.5, g: 14, life: 3.6, cols: [C.white, C.gold, C.gold, C.amber], trail: .28, size: 1.2, glitter: 1 }], 1.2), Sh(23.6, W * .5, 24.5, W * .5, H * .14, [{ n: 520, speed: 430, k: 1.05, g: 60, life: 4, cols: [C.white, C.gold, C.amber, C.ember], trail: 1.35, size: 1, glitter: 1 }], 1.2)];
    else if (style === 'lanterns') SHOW = [war(19.4, W * .2, 20.3, H * .22, C.gold, C.amber, .8), war(20.2, W * .82, 21.1, H * .2, C.pink, C.rose, .8), Sh(25.5, W * .5, 26.4, W * .5, H * .12, [{ n: 480, speed: 420, k: 1.05, g: 60, life: 3.8, cols: [C.white, C.gold, C.amber, C.ember], trail: 1.3, size: 1, glitter: 1 }], 1)];
    else SHOW = [];
    return SHOW;
  }

  /** Draw the sky at time t. Returns [light amount, light colour 0..1] for the scene lights. */
  function draw(t) {
    k.drawImage(BGS, 0, 0); let L = 0; const Lc = [0, 0, 0];
    SHOW.forEach(s => { const a = t - s.tb; if (a > 0) { const f = Math.exp(-a * 4.5) * s.boom; L += f; const col = s.rings[s.rings.length - 1].cols[1]; Lc[0] += col[0] * f; Lc[1] += col[1] * f; Lc[2] += col[2] * f; } });
    if (L > 0) { const cc = Lc.map(v => v / L | 0); k.fillStyle = `rgba(${cc[0]},${cc[1]},${cc[2]},${Math.min(.08, L * .05)})`; k.fillRect(0, 0, W, H); }
    k.globalCompositeOperation = 'lighter';
    SHOW.forEach((s, si) => {
      if (t > s.t0 && t < s.tb) {
        const u = (t - s.t0) / (s.tb - s.t0), e = oc(u), x = lerp(s.x0, s.bx, e) + Math.sin(u * 9) * 3, y = lerp(H * 1.02, s.by, e);
        k.strokeStyle = 'rgba(255,200,130,.5)'; k.lineWidth = 2; k.beginPath(); k.moveTo(x, y); k.lineTo(lerp(s.x0, s.bx, oc(Math.max(0, u - .08))), lerp(H * 1.02, s.by, oc(Math.max(0, u - .08)))); k.stroke(); k.fillStyle = '#fff3d6'; k.fillRect(x - 2, y - 2, 4, 4);
        for (let j = 0; j < 20; j++) { const aa = hash(j + si * 31) * .5, uu = u - aa * .6; if (uu < 0) continue; const ee = oc(uu), px = lerp(s.x0, s.bx, ee), py = lerp(H * 1.02, s.by, ee), age = aa * .9; k.fillStyle = `rgba(255,${170 + hash(j) * 60 | 0},90,${(1 - aa * 2) * .8})`; k.fillRect(px + (hash(j * 3 + si) - .5) * 30 * age, py + age * age * 120, 1.6, 1.6); }
      }
      const a = t - s.tb; if (a < 0) return;
      if (a < .6) { const f = Math.exp(-a * 9) * s.boom, r = 200 + a * 300, g = k.createRadialGradient(s.bx, s.by, 0, s.bx, s.by, r); g.addColorStop(0, `rgba(255,245,230,${.7 * f})`); g.addColorStop(.25, `rgba(255,220,180,${.18 * f})`); g.addColorStop(1, 'rgba(255,200,150,0)'); k.fillStyle = g; k.fillRect(s.bx - r, s.by - r, r * 2, r * 2); }
      s.rings.forEach(r => {
        if (a > r.life * 1.15) return; const f = a / r.life, col = mix(r.cols, Math.pow(cl(f), .6)), fade = cl(1 - Math.pow(cl(f), 2.3)) * cl(a * 12), N = 5;
        const cs = `${col[0] | 0},${col[1] | 0},${col[2] | 0}`, hot = `${Math.min(255, col[0] + 70) | 0},${Math.min(255, col[1] + 70) | 0},${Math.min(255, col[2] + 70) | 0}`;
        const pW = new Path2D(), pB = new Path2D(), hd = [];
        r.st.forEach(p => {
          const life = r.life * p.lf; if (a > life) return; if (r.glitter && a / life > .55 && !(Math.sin(t * 38 + p.ph * 60) > (.2 - ((a / life) - .55)))) return;
          const T = Math.min(a, r.trail); const [x0, y0] = pos(s.bx, s.by, p.vx, p.vy, r.k, r.g, a); pW.moveTo(x0, y0); pB.moveTo(x0, y0);
          for (let j = 1; j <= N; j++) { const [x, y] = pos(s.bx, s.by, p.vx, p.vy, r.k, r.g, Math.max(0, a - T * j / N)); pW.lineTo(x, y); if (j <= 2) pB.lineTo(x, y); }
          hd.push(x0, y0, p.b);
        });
        k.lineCap = 'round'; k.strokeStyle = `rgba(${cs},${.26 * fade})`; k.lineWidth = .9 * r.size; k.stroke(pW); k.strokeStyle = `rgba(${cs},${.6 * fade})`; k.lineWidth = 1.3 * r.size; k.stroke(pB);
        k.fillStyle = `rgba(${hot},${fade})`; for (let i = 0; i < hd.length; i += 3) { const z = 2.7 * r.size * hd[i + 2]; k.fillRect(hd[i] - z / 2, hd[i + 1] - z / 2, z, z); }
      });
    });
    k.globalCompositeOperation = 'source-over';
    x1.clearRect(0, 0, g1.width, g1.height); x1.drawImage(sky, 0, 0, g1.width, g1.height); x2.clearRect(0, 0, g2.width, g2.height); x2.drawImage(g1, 0, 0, g2.width, g2.height);
    k.save(); k.globalCompositeOperation = 'lighter'; k.globalAlpha = .4; k.drawImage(g1, 0, 0, W, H); k.globalAlpha = .55; k.drawImage(g2, 0, 0, W, H); k.restore();
    const n = Math.min(1.4, L); return [n, Lc.map(v => L > 0 ? v / L / 255 : 0)];
  }

  return { canvas: sky, buildShowFor, draw, get show() { return SHOW; } };
}
