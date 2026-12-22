// mg/kits.js: the 2D motion-graphics layer drawn over the 3D render. Every style has its own kit:
// transition, arrival hit, doodle, memory counter, kinetic intro type and confetti (see KIT).

import { W, H, cl, lerp, prog, io, oc, sOut, spring, hash } from '../timeline.js';
import { CIN, COR, PIN, UI } from '../fonts.js';
import { ENDING_STYLES } from '../endings.js';

export const MGACC = { velvet: '#f3cf72', goldnight: '#f3cf72', snowy: '#cfe6ff', kraft: '#f3cf72', nativity: '#f3cf72' };
export const KIT = {
  garland: { intro: 'swing', whip: 'streak', hit: 'bulbs', badge: 'tag', dood: 'scribble', conf: 'bulbs', hl: '#ff6b6b', punch: 3, snd: [700, 1568] },
  tree: { intro: 'rise', whip: 'swirl', hit: 'twinkle', badge: 'bauble', dood: 'sparkle', conf: 'stars', hl: '#f3cf72', punch: 3.2, snd: [500, 2093] },
  polaroid: { intro: 'type', font: 'mono', col: '#ffa24a', whip: 'flash', hit: 'viewfinder', badge: 'lcd', dood: 'arrow', conf: 'prints', hl: '#ff9f43', punch: 4.5, snd: [1800, 0] },
  carousel: { intro: 'wave', whip: 'spin', hit: 'notes', badge: 'note', dood: 'heart', conf: 'notes', hl: '#ff8fb1', punch: 2.5, snd: [600, 1319] },
  stars: { intro: 'twinkle', col: '#eef5ff', whip: 'shoot', hit: 'constel', badge: 'star', dood: 'dots', conf: 'stars', hl: '#9ec9ff', punch: 2.2, snd: [900, 2637] },
  advent: { intro: 'flip', whip: 'doors', hit: 'stamp', badge: 'cal', dood: 'bow', conf: 'ribbon', hl: '#e0453a', punch: 3.5, snd: [350, 1175] },
  globe: { intro: 'frost', col: '#e8f4ff', whip: 'vortex', hit: 'flake', badge: 'frost', dood: 'crystals', conf: 'snow', hl: '#cfe6ff', punch: 2.6, snd: [1200, 2349] },
  train: { intro: 'flap', font: 'mono', whip: 'steam', hit: 'punch', badge: 'flap', dood: 'route', conf: 'tickets', hl: '#e0453a', punch: 3, snd: [300, 880] },
  lanterns: { intro: 'float', col: '#ffe6c0', whip: 'embers', hit: 'embers', badge: 'glow', dood: 'halo', conf: 'embers', hl: '#ffb35c', punch: 1.8, snd: [450, 1047] },
  book: { intro: 'ink', font: 'script', whip: 'page', hit: 'ink', badge: 'chapter', dood: 'flourish', conf: 'leaf', hl: '#d4a73c', punch: 2, snd: [1500, 1568] },
};
/** dinner (Family Pack) and naughty use the garland kit. */
export const kitOf = style => KIT[style] || KIT.garland;

export function createMG(F) {
  const { THREE } = F, o = F.o, cam = F.cam;
  const kit = () => kitOf(F.style), acc = () => MGACC[F.theme] || '#f3cf72';
  function photoObj(k) { const p = F.PRINTS[k]; if (!p) return null; if (p.pol && p.pol.visible) return p.pol; if (p.lan && p.lan.visible) return p.lan.children[2]; /* the photo on the lantern, not the lantern + its glow */ if (p.g.visible) return p.g; return null; }
  const _bx = new THREE.Box3(), _v = new THREE.Vector3();
  function screenBox(obj) {
    _bx.setFromObject(obj); if (_bx.isEmpty()) return null; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { _v.set(i & 1 ? _bx.max.x : _bx.min.x, i & 2 ? _bx.max.y : _bx.min.y, i & 4 ? _bx.max.z : _bx.min.z).project(cam); const sx = (_v.x + 1) / 2 * W, sy = (1 - _v.y) / 2 * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = (x1 - x0) * .78, h = (y1 - y0) * .78; if (w < 20 || w > W * 1.6) return null; return { cx, cy, w, h };
  }
  const FB = (cx, cy) => ({ cx, cy, w: 300, h: 360 });
  /** Clip to everything EXCEPT the photo (b = screenBox: w, h are 78 % of the photo's box): glows never cover a photo. */
  function outsidePhoto(b) { const pw = b.w / .78, ph = b.h / .78; o.beginPath(); o.rect(0, 0, W, H); o.rect(b.cx - pw / 2 - 4, b.cy - ph / 2 - 4, pw + 8, ph + 8); o.clip('evenodd'); }
  function starShape(x, y, r, rot, a, col) { if (a <= 0) return; o.save(); o.translate(x, y); o.rotate(rot); o.scale(a, a); o.fillStyle = col; o.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .42 : r, an = -Math.PI / 2 + i * Math.PI / 5; o.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } o.fill(); o.restore(); }
  function star4(x, y, r, rot, col) { o.save(); o.translate(x, y); o.rotate(rot); o.fillStyle = col; o.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .12 : r, an = i * Math.PI / 4; o.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } o.fill(); o.restore(); }
  function flake(x, y, r, rot, p, col, lw = 3) { o.save(); o.translate(x, y); o.rotate(rot); o.strokeStyle = col; o.lineWidth = lw; o.lineCap = 'round'; for (let i = 0; i < 6; i++) { o.rotate(Math.PI / 3); const L = r * p; o.beginPath(); o.moveTo(0, 0); o.lineTo(0, -L); if (p > .4) { [.45, .7].forEach(f => { o.moveTo(0, -r * f * p); o.lineTo(-r * .22 * p, -r * (f + .18) * p); o.moveTo(0, -r * f * p); o.lineTo(r * .22 * p, -r * (f + .18) * p); }); } o.stroke(); } o.restore(); }
  function drawStroke(P, p, col, lw) { if (!P.length || p <= 0) return; const n = Math.max(2, Math.floor(P.length * p)); o.save(); o.strokeStyle = col; o.lineWidth = lw; o.lineCap = 'round'; o.lineJoin = 'round'; o.shadowColor = 'rgba(0,0,0,.45)'; o.shadowBlur = 6; o.beginPath(); o.moveTo(P[0][0], P[0][1]); for (let i = 1; i < n; i++) o.lineTo(P[i][0], P[i][1]); o.stroke(); o.restore(); }
  function heartPath(hx, hy, s) { const P = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * Math.PI * 2; P.push([hx + 16 * Math.pow(Math.sin(t), 3) * s / 16, hy - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s / 16]); } return P; }

  /* ---------- transitions: one per style ---------- */
  function whipInfo(tr, TK) { let a = 0, dir = 1, p0 = 0; TK.forEach((t, k) => { const p = prog(tr, t - .3, .45); if (p > 0 && p < 1) { const s = Math.sin(p * Math.PI); if (s > a) { a = s; dir = k % 2 ? -1 : 1; p0 = p; } } }); return { a, dir, p: p0 }; }
  function ghosts(n, fn, al) { for (let i = 1; i <= n; i++) { o.save(); o.globalAlpha = al; fn(i); o.drawImage(F.glc, 0, 0); o.restore(); } }
  function drawGL(tr, TK) {
    o.drawImage(F.glc, 0, 0); const w = tr > 6.4 && tr < 18.8 ? whipInfo(tr, TK) : { a: 0 }; if (w.a < .02) return; const { a, dir, p } = w, A = acc(), cx = W / 2, cy = H / 2; o.save();
    switch (kit().whip) {
      case 'streak': { ghosts(6, i => o.translate(dir * i * a * 26, 0), .16 * a); o.globalCompositeOperation = 'lighter'; const x = W * (dir > 0 ? lerp(-.3, 1.3, p) : lerp(1.3, -.3, p)), g = o.createLinearGradient(x - 260, 0, x + 260, 0); g.addColorStop(0, 'rgba(255,170,80,0)'); g.addColorStop(.5, `rgba(255,210,150,${.42 * a})`); g.addColorStop(1, 'rgba(255,120,60,0)'); o.fillStyle = g; o.fillRect(0, 0, W, H); break; }
      case 'swirl': { ghosts(5, i => { o.translate(cx, cy); o.rotate(dir * i * a * .03); o.scale(1 + i * a * .025, 1 + i * a * .025); o.translate(-cx, -cy); }, .14 * a); o.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const an = i * .45 + p * 9 * dir, r = (i / 60) * W * .75 * (.3 + p); o.globalAlpha = a * (1 - i / 70); o.fillStyle = i % 3 ? A : '#fff'; o.beginPath(); o.arc(cx + Math.cos(an) * r, cy + Math.sin(an) * r * 1.3, 3 + i % 3, 0, 7); o.fill(); } break; }
      case 'flash': { ghosts(3, i => { o.translate(cx, cy); o.scale(1 + i * a * .04, 1 + i * a * .04); o.translate(-cx, -cy); }, .2 * a); o.globalAlpha = Math.pow(a, 1.6) * .96; o.fillStyle = '#fffdf6'; o.fillRect(0, 0, W, H); break; }
      case 'spin': { ghosts(6, i => { o.translate(cx, H * .4); o.rotate(dir * i * a * .035); o.translate(-cx, -H * .4); }, .15 * a); o.font = '700 40px serif'; o.textAlign = 'center'; for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + dir * (p * 4 + i * .6), r = W * .42; o.globalAlpha = a * (1 - i / 11); o.fillStyle = i % 2 ? '#ff8fb1' : A; o.fillText(i % 2 ? '♫' : '♪', cx + Math.cos(an) * r, H * .4 + Math.sin(an) * r * .8); } break; }
      case 'shoot': { ghosts(3, i => o.translate(dir * i * a * 14, i * a * 7), .15 * a); const hx = dir > 0 ? lerp(-.15 * W, 1.15 * W, p) : lerp(1.15 * W, -.15 * W, p), hy = lerp(H * .12, H * .5, p), tx = hx - dir * 420, ty = hy - 180; o.globalCompositeOperation = 'lighter'; const g = o.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, 'rgba(160,200,255,0)'); g.addColorStop(1, `rgba(235,245,255,${a})`); o.strokeStyle = g; o.lineWidth = 6; o.lineCap = 'round'; o.beginPath(); o.moveTo(tx, ty); o.lineTo(hx, hy); o.stroke(); const rg = o.createRadialGradient(hx, hy, 0, hx, hy, 60); rg.addColorStop(0, `rgba(255,255,255,${a})`); rg.addColorStop(1, 'rgba(150,190,255,0)'); o.fillStyle = rg; o.fillRect(hx - 60, hy - 60, 120, 120); break; }
      case 'doors': { const d = W / 2 * io(a); [[0, d], [W - d, d]].forEach(([x, wd], i) => { const g = o.createLinearGradient(x, 0, x + wd, 0); g.addColorStop(0, i ? '#5a0c0c' : '#8b1a1a'); g.addColorStop(1, i ? '#8b1a1a' : '#5a0c0c'); o.fillStyle = g; o.fillRect(x, 0, wd, H); o.strokeStyle = A; o.lineWidth = 4; o.strokeRect(x + 18, 30, Math.max(0, wd - 36), H - 60); if (wd > 60) { o.fillStyle = A; o.beginPath(); o.arc(i ? x + 40 : x + wd - 40, H / 2, 10, 0, 7); o.fill(); } }); break; }
      case 'vortex': { ghosts(5, i => { o.translate(cx, cy); o.scale(1 + i * a * .035, 1 + i * a * .035); o.translate(-cx, -cy); }, .15 * a); for (let i = 0; i < 110; i++) { const an = hash(i) * 6.283 + p * 7 * dir, r = (.15 + hash(i * 3) * .7) * W * (1 - p * .4); o.globalAlpha = a * .9; o.fillStyle = '#fff'; o.beginPath(); o.arc(cx + Math.cos(an) * r, cy + Math.sin(an) * r, 1.5 + hash(i * 5) * 3, 0, 7); o.fill(); } break; }
      case 'steam': { for (let i = 0; i < 16; i++) { const x = (dir > 0 ? lerp(-.6, 1.4, p) : lerp(1.4, -.6, p)) * W + (hash(i) - .5) * W * .6, y = H * (.1 + hash(i * 3) * .85), r = 120 + hash(i * 7) * 140, g = o.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(245,245,250,${.9 * a})`); g.addColorStop(1, 'rgba(245,245,250,0)'); o.fillStyle = g; o.fillRect(x - r, y - r, r * 2, r * 2); } break; }
      case 'embers': { ghosts(5, i => o.translate(0, -i * a * 18), .15 * a); o.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const y = H - ((hash(i) * H * 1.2 + p * H * 1.3) % (H * 1.2)), x = W * hash(i * 3) + Math.sin(tr * 3 + i) * 20; o.globalAlpha = a; o.fillStyle = i % 2 ? '#ffb35c' : '#ff7a2a'; o.beginPath(); o.arc(x, y, 2 + hash(i * 9) * 3, 0, 7); o.fill(); } break; }
      case 'page': { const x = dir > 0 ? lerp(W * 1.25, -W * .25, p) : lerp(-W * .25, W * 1.25, p); o.translate(x, 0); o.transform(1, 0, -.22, 1, H * .11, 0); const s = dir > 0 ? 1 : -1, g = o.createLinearGradient(-220 * s, 0, 180 * s, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${.5 * a})`); g.addColorStop(.55, `rgba(255,246,222,${.95 * a})`); g.addColorStop(.8, `rgba(236,220,186,${.7 * a})`); g.addColorStop(1, 'rgba(236,220,186,0)'); o.fillStyle = g; o.fillRect(-260, -H * .2, 520, H * 1.4); break; }
    }
    o.restore();
  }

  /* ---------- arrival hit: one per style ---------- */
  function hit(b, t0, tr, seed, k, big = 1) {
    const a = tr - t0; if (a < 0 || a > 1.5) return; const K = kit().hit, A = acc(), { cx, cy, w, h } = b, fade = Math.max(0, 1 - a / 1.3); o.save();
    switch (K) {
      case 'bulbs': { const C = ['#e0453a', '#3fa34d', '#f3cf72', '#7fb8ff']; o.globalCompositeOperation = 'lighter'; o.save(); outsidePhoto(b); o.globalAlpha = Math.max(0, 1 - a / .3) * .7; o.fillStyle = '#fff'; o.beginPath(); o.arc(cx, cy, w * .9 * oc(a / .3), 0, 7); o.fill(); o.restore(); for (let i = 0; i < 18; i++) { const an = i / 18 * 6.283 + seed, d = (w * .45 + 120 * big) * oc(a / .8); o.globalAlpha = fade; o.fillStyle = C[i % 4]; o.shadowColor = C[i % 4]; o.shadowBlur = 20; o.beginPath(); o.arc(cx + Math.cos(an) * d, cy + Math.sin(an) * d * 1.1, 9 * fade + 2, 0, 7); o.fill(); } break; }
      case 'twinkle': { o.globalCompositeOperation = 'lighter'; const s = sOut(cl(a / .35)) * fade; o.globalAlpha = s; star4(cx + w * .48, cy - h * .48, 120 * big, a * 1.5, '#fff'); star4(cx + w * .48, cy - h * .48, 60 * big, -a * 2, A); for (let i = 0; i < 12; i++) { const an = hash(i + seed) * 6.283, d = w * .7 * oc(a / 1); o.globalAlpha = fade; star4(cx + Math.cos(an) * d, cy + Math.sin(an) * d, 14, a * 3, i % 2 ? '#fff' : A); } break; }
      case 'viewfinder': { const s = lerp(1.5, 1, oc(cl(a / .25))), bw = w * .62 * s, bh = h * .62 * s, L = 40; o.globalAlpha = fade; o.strokeStyle = '#fff'; o.lineWidth = 5; o.shadowColor = 'rgba(0,0,0,.6)'; o.shadowBlur = 8; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { const x = cx + sx * bw, y = cy + sy * bh; o.beginPath(); o.moveTo(x, y - sy * L); o.lineTo(x, y); o.lineTo(x - sx * L, y); o.stroke(); }); o.lineWidth = 2; o.beginPath(); o.moveTo(cx - 14, cy); o.lineTo(cx + 14, cy); o.moveTo(cx, cy - 14); o.lineTo(cx, cy + 14); o.stroke(); o.fillStyle = '#ff3b30'; o.font = `800 22px ${UI}`; o.textAlign = 'left'; if (Math.floor(a * 4) % 2 === 0) { o.beginPath(); o.arc(cx - bw + 18, cy - bh + 26, 7, 0, 7); o.fill(); o.fillText('REC', cx - bw + 32, cy - bh + 34); } break; }
      case 'notes': { o.font = '700 46px serif'; o.textAlign = 'center'; for (let i = 0; i < 10; i++) { const x = cx + (hash(i + seed) - .5) * w * 1.3 + Math.sin(a * 5 + i) * 20, y = cy - h * .3 - a * (160 + hash(i * 3 + seed) * 200); o.globalAlpha = fade; o.fillStyle = i % 3 === 0 ? '#fff' : i % 3 === 1 ? '#ff8fb1' : A; o.save(); o.translate(x, y); o.rotate(Math.sin(a * 4 + i) * .3); o.scale(sOut(cl(a / .3)), sOut(cl(a / .3))); o.fillText(i % 2 ? '♫' : '♪', 0, 0); o.restore(); } break; }
      case 'constel': { const N = 7, P = []; for (let i = 0; i < N; i++) { const an = i / N * 6.283 + hash(i + seed) * .5; P.push([cx + Math.cos(an) * w * (.7 + hash(i * 2 + seed) * .15), cy + Math.sin(an) * h * (.66 + hash(i * 3 + seed) * .12)]); } const lp = oc(cl(a / .9)) * N; o.globalAlpha = fade; o.strokeStyle = 'rgba(200,225,255,.85)'; o.lineWidth = 2; o.beginPath(); o.moveTo(P[0][0], P[0][1]); for (let i = 1; i <= N; i++) { const f = cl(lp - i + 1); if (f <= 0) break; const A2 = P[i - 1], B = P[i % N]; o.lineTo(lerp(A2[0], B[0], f), lerp(A2[1], B[1], f)); } o.stroke(); o.globalCompositeOperation = 'lighter'; P.forEach((q, i) => { if (lp > i) star4(q[0], q[1], 16 + 6 * Math.sin(tr * 8 + i), tr, '#fff'); }); break; }
      case 'stamp': { const s = lerp(2.6, 1, oc(cl(a / .18))), x = cx + w * .36, y = cy + h * .36; o.globalAlpha = Math.min(1, a / .1) * Math.max(0, 1 - (a - .9) / .6) * .9; o.translate(x, y); o.rotate(-.22); o.scale(s, s); o.strokeStyle = '#d42a2a'; o.fillStyle = '#d42a2a'; o.lineWidth = 5; o.beginPath(); o.arc(0, 0, 62, 0, 7); o.stroke(); o.lineWidth = 2; o.beginPath(); o.arc(0, 0, 52, 0, 7); o.stroke(); o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `800 18px ${UI}`; o.fillText('DEC', 0, -22); o.font = `900 44px ${UI}`; o.fillText(String([1, 3, 5, 7, 9, 25][k] || k + 1), 0, 14); break; }
      case 'flake': { o.globalCompositeOperation = 'lighter'; outsidePhoto(b); o.globalAlpha = fade; o.shadowColor = '#bfe0ff'; o.shadowBlur = 18; flake(cx, cy, (w * .55 + 60) * big, a * .8, oc(cl(a / .5)), 'rgba(235,246,255,.95)', 4); for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + .5, d = w * .75 * oc(a); flake(cx + Math.cos(an) * d, cy + Math.sin(an) * d, 16, a * 2, 1, '#fff', 2); } break; }
      case 'punch': { const x = cx + w * .42, y = cy - h * .42, s = sOut(cl(a / .2)); o.globalAlpha = fade; o.fillStyle = '#f6ecd2'; o.beginPath(); o.arc(x, y, 30 * s, 0, 7); o.fill(); o.fillStyle = '#1a1410'; o.beginPath(); o.arc(x, y, 18 * s, 0, 7); o.fill(); for (let i = 0; i < 8; i++) { o.fillStyle = '#f6ecd2'; o.beginPath(); o.arc(x + (hash(i + seed) - .5) * 60 + Math.sin(a * 6 + i) * 8, y + a * a * 260 * (.6 + hash(i * 3)), 5, 0, 7); o.fill(); } o.font = '900 30px "Courier New",monospace'; o.fillStyle = '#e0453a'; o.textAlign = 'center'; o.fillText('✓ STOP ' + String(k + 1).padStart(2, '0'), cx, cy + h * .62 + 40); break; }
      case 'embers': { o.globalCompositeOperation = 'lighter'; o.save(); outsidePhoto(b); const rg = o.createRadialGradient(cx, cy, w * .5, cx, cy, w * 1.05); rg.addColorStop(0, `rgba(255,180,90,${.3 * Math.max(0, 1 - a / .5)})`); rg.addColorStop(1, 'rgba(255,150,60,0)'); o.fillStyle = rg; o.fillRect(cx - w * 1.1, cy - w * 1.1, w * 2.2, w * 2.2); o.restore(); for (let i = 0; i < 34; i++) { const x = cx + (hash(i + seed) - .5) * w * 1.4 + Math.sin(a * 3 + i) * 24, y = cy + h * .5 - a * (200 + hash(i * 2 + seed) * 360); o.globalAlpha = fade; o.fillStyle = i % 2 ? '#ffb35c' : '#ff7a2a'; o.beginPath(); o.arc(x, y, 2 + hash(i * 5) * 4, 0, 7); o.fill(); } break; }
      case 'ink': { for (let i = 0; i < 16; i++) { const an = hash(i + seed) * 6.283, d = (w * .5 + hash(i * 3 + seed) * 120) * oc(cl(a / .35)), r = (4 + hash(i * 7 + seed) * 12) * (1 - a / 1.6); o.globalAlpha = fade; o.fillStyle = i % 3 ? '#c9a03a' : '#f3dd94'; o.beginPath(); o.arc(cx + Math.cos(an) * d, cy + Math.sin(an) * d, r, 0, 7); o.fill(); } o.strokeStyle = '#d4a73c'; o.lineWidth = 2; o.globalAlpha = Math.max(0, 1 - a / .8); o.beginPath(); o.arc(cx, cy, w * .7 * oc(cl(a / .8)), 0, 7); o.stroke(); break; }
    }
    o.restore();
  }

  /* ---------- doodles: one per style ---------- */
  function doodles(tr, TK) {
    const n = TK.length, A = acc(), D = kit().dood;
    TK.forEach((t, k) => {
      const end = k < n - 1 ? TK[k + 1] - .55 : 18.6, a = cl((end - tr) / .25) * cl((tr - t - .1) / .2); if (a <= 0) return; const obj = photoObj(k); if (!obj) return; const b = screenBox(obj); if (!b) return;
      const { cx, cy, w, h } = b, p = io(prog(tr, t + .15, .8)); o.save(); o.globalAlpha = a;
      if (F.MEM[k] && F.MEM[k].text) { const y = H * .835; o.beginPath(); o.rect(0, 0, W, H); o.rect(0, y - 92, W, 184); o.clip('evenodd'); }   // never through the caption
      switch (D) {
        case 'scribble': { const P = []; for (let i = 0; i <= 80; i++) { const q = i / 80 * Math.PI * 2 * 1.12 - .6, r = 1 + .05 * Math.sin(q * 3 + k); P.push([cx + Math.cos(q) * w * .62 * r, cy + Math.sin(q) * h * .6 * r]); } drawStroke(P, p, A, 6); if (p > .95) for (let i = 0; i < 3; i++) starShape(cx + w * .55 + i * 22, cy - h * .58 - i * 14, 10 - i * 2, tr + i, sOut(prog(tr, t + .95 + i * .1, .35)), '#fff'); break; }
        case 'sparkle': { o.globalCompositeOperation = 'lighter'; [[-.58, -.5], [.58, -.46], [.6, .48], [-.62, .44], [0, -.62]].forEach(([dx, dy], i) => { const s = sOut(prog(tr, t + .2 + i * .1, .4)); if (s > 0) { o.globalAlpha = a * s; star4(cx + dx * w, cy + dy * h, (18 + 8 * Math.sin(tr * 6 + i)) * s, tr * .6 + i, i % 2 ? '#fff' : A); } }); break; }
        case 'arrow': { if (k % 2 === 0) { const sx = cx - w * .62, sy = cy + h * .55, ex = cx - w * .42, ey = cy + h * .3, P = []; for (let i = 0; i <= 30; i++) { const u = i / 30; P.push([lerp(sx - 90, ex, u), lerp(sy + 70, ey, u) - Math.sin(u * Math.PI) * 40]); } P.push([ex - 22, ey + 4], [ex, ey], [ex - 6, ey + 22]); drawStroke(P, p, '#ff9f43', 6); if (p > .9) { o.fillStyle = '#ff9f43'; o.font = `700 36px ${PIN},cursive`; o.textAlign = 'center'; o.fillText('this one! ❤', sx - 50, sy + 110); } } else { const P = []; for (let i = 0; i <= 40; i++) { const u = i / 40; P.push([cx - w * .5 + u * w, cy + h * .6 + Math.sin(u * 9) * 5 + u * 8]); } drawStroke(P, p, '#ff9f43', 7); if (p > .9) { o.fillStyle = '#ff9f43'; o.font = '800 26px "Courier New",monospace'; o.textAlign = 'right'; o.fillText("'26 ★", cx + w * .5, cy + h * .6 + 44); } } break; }
        case 'heart': { drawStroke(heartPath(cx + w * .5, cy - h * .5, Math.min(70, w * .22)), p, '#ff6b9a', 6); drawStroke(heartPath(cx - w * .55, cy + h * .45, Math.min(40, w * .13)), io(prog(tr, t + .6, .6)), '#fff', 4); break; }
        case 'dots': { const per = 2 * (w * 1.3 + h * 1.3), N = Math.floor(per / 22), sh = Math.floor(N * p); o.globalCompositeOperation = 'lighter'; for (let i = 0; i < sh; i++) { let d = i / N * per, x, y; const W2 = w * 1.3, H2 = h * 1.3, x0 = cx - W2 / 2, y0 = cy - H2 / 2; if (d < W2) { x = x0 + d; y = y0; } else if ((d -= W2) < H2) { x = x0 + W2; y = y0 + d; } else if ((d -= H2) < W2) { x = x0 + W2 - d; y = y0 + H2; } else { d -= W2; x = x0; y = y0 + H2 - d; } o.globalAlpha = a * (.5 + .5 * Math.sin(tr * 6 + i)); o.fillStyle = '#dceaff'; o.beginPath(); o.arc(x, y, 2.6, 0, 7); o.fill(); } break; }
        case 'bow': { const ty = cy - h * .62, P = []; for (let i = 0; i <= 70; i++) { const q = i / 70 * Math.PI * 2; P.push([cx + 70 * Math.sin(q), ty + 26 * Math.sin(2 * q)]); } drawStroke(P, p, '#e0453a', 8); const P2 = [[cx, ty], [cx - 30, ty + 60], [cx - 20, ty + 80]], P3 = [[cx, ty], [cx + 34, ty + 58], [cx + 24, ty + 82]]; if (p > .8) { drawStroke(P2, 1, '#e0453a', 7); drawStroke(P3, 1, '#e0453a', 7); o.fillStyle = A; o.beginPath(); o.arc(cx, ty, 10, 0, 7); o.fill(); } break; }
        case 'crystals': { o.shadowColor = '#bfe0ff'; o.shadowBlur = 10; [[-.56, -.52], [.56, -.52], [.56, .52], [-.56, .52]].forEach(([dx, dy], i) => { const s = oc(prog(tr, t + .15 + i * .12, .6)); if (s > 0) flake(cx + dx * w, cy + dy * h, 34, tr * .3 + i, s, 'rgba(235,246,255,.95)', 3); }); break; }
        case 'route': { const y = cy + h * .62 + 28, x0 = cx - w * .55, x1 = cx + w * .55; o.strokeStyle = A; o.lineWidth = 5; o.setLineDash([16, 12]); o.lineDashOffset = -tr * 40; o.beginPath(); o.moveTo(x0, y); o.lineTo(lerp(x0, x1, p), y); o.stroke(); o.setLineDash([]); for (let i = 0; i < 4; i++) { const u = i / 3; if (p >= u) { o.fillStyle = i === 3 ? '#e0453a' : '#fff3dc'; o.beginPath(); o.arc(lerp(x0, x1, u), y, i === 3 ? 11 : 8, 0, 7); o.fill(); } } o.font = '18px serif'; o.fillText('🚂', lerp(x0, x1, p) - 14, y - 14); break; }
        case 'halo': { o.globalCompositeOperation = 'lighter'; const pu = 1 + .06 * Math.sin(tr * 3), rg = o.createRadialGradient(cx, cy, w * .55, cx, cy, w * 1.1 * pu); rg.addColorStop(0, 'rgba(255,190,110,0)'); rg.addColorStop(.6, `rgba(255,180,90,${.28 * p})`); rg.addColorStop(1, 'rgba(255,160,70,0)'); o.save(); outsidePhoto(b); o.fillStyle = rg; o.fillRect(cx - w * 1.3, cy - w * 1.3, w * 2.6, w * 2.6); o.restore(); o.globalCompositeOperation = 'source-over'; drawStroke(heartPath(cx, cy - h * .62 - 30, 30), io(prog(tr, t + .4, .7)), '#ffcf8a', 4); break; }
        case 'flourish': { const P = []; for (let i = 0; i <= 120; i++) { const u = i / 120; P.push([cx - w * .55 + u * w * 1.1 + 22 * Math.sin(u * Math.PI * 6), cy + h * .62 + 26 + 16 * Math.cos(u * Math.PI * 6) * Math.sin(u * Math.PI)]); } drawStroke(P, p, '#d4a73c', 3.5); if (p > .95) { o.fillStyle = '#d4a73c'; o.font = `700 28px ${COR},serif`; o.textAlign = 'center'; o.fillText('❦', cx, cy - h * .62 - 20); } break; }
      }
      o.restore();
    });
  }

  /* ---------- memory counter: one look per style ---------- */
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function counter(tr, TK) {
    const n = TK.length; if (n < 2 || tr < 6.4 || tr > 18.7) return; let k = -1; TK.forEach((t, i) => { if (tr >= t - .25) k = i; }); if (k < 0) return;
    const t = TK[k], a = cl((18.6 - tr) / .3), pop = sOut(prog(tr, t - .25, .45)), A = acc(), N2 = String(k + 1).padStart(2, '0'), T2 = String(n).padStart(2, '0'), dt = tr - t + .25;
    o.save(); o.globalAlpha = a; o.textBaseline = 'middle'; o.textAlign = 'center';
    switch (kit().badge) {
      case 'tag': { const r = Math.sin(dt * 6) * .4 * Math.exp(-dt * 1.5); o.translate(W - 140, 0); o.strokeStyle = '#d8c39a'; o.lineWidth = 2; o.rotate(r); o.beginPath(); o.moveTo(0, 0); o.lineTo(0, 70); o.stroke(); o.translate(0, 70 + (1 - pop) * -120); o.fillStyle = '#f6ecd2'; o.beginPath(); o.moveTo(-60, 14); o.lineTo(-40, 0); o.lineTo(40, 0); o.lineTo(60, 14); o.lineTo(60, 96); o.lineTo(-60, 96); o.closePath(); o.fill(); o.fillStyle = '#1a1410'; o.beginPath(); o.arc(0, 14, 5, 0, 7); o.fill(); o.fillStyle = '#b3261e'; o.font = `italic 700 20px ${COR},serif`; o.fillText('memory no.', 0, 38); o.font = `900 40px ${UI}`; o.fillText(N2, 0, 72); break; }
      case 'bauble': { o.translate(90, lerp(-120, 120, spring(pop))); o.strokeStyle = A; o.lineWidth = 2; o.beginPath(); o.moveTo(0, -120); o.lineTo(0, -52); o.stroke(); o.fillStyle = A; o.fillRect(-12, -56, 24, 14); const g = o.createRadialGradient(-14, -14, 4, 0, 0, 48); g.addColorStop(0, '#ff8a80'); g.addColorStop(1, '#8b1a1a'); o.fillStyle = g; o.beginPath(); o.arc(0, 0, 46, 0, 7); o.fill(); o.fillStyle = '#fff'; o.font = `900 34px ${UI}`; o.fillText(N2, 0, 2); o.font = `700 12px ${UI}`; o.fillText('of ' + T2, 0, 28); break; }
      case 'lcd': { o.translate(30 - (1 - pop) * 300, 60); o.fillStyle = 'rgba(15,10,6,.8)'; o.beginPath(); o.roundRect(0, 0, 280, 62, 10); o.fill(); o.shadowColor = '#ff7a1a'; o.shadowBlur = 14; o.fillStyle = '#ffa24a'; o.font = '700 34px "Courier New",monospace'; o.textAlign = 'left'; o.fillText(`EXP ${N2}/${T2}`, 52, 33); if (Math.floor(tr * 2) % 2) { o.fillStyle = '#ff3b30'; o.beginPath(); o.arc(28, 31, 8, 0, 7); o.fill(); } break; }
      case 'note': { o.translate(30 - (1 - pop) * 240, 64); o.scale(1.4, 1.4); o.rotate(Math.sin(tr * 3) * .04); o.fillStyle = 'rgba(60,10,30,.55)'; o.beginPath(); o.roundRect(0, 0, 170, 50, 25); o.fill(); o.strokeStyle = '#ff8fb1'; o.lineWidth = 1.5; o.stroke(); o.fillStyle = '#ff8fb1'; o.font = '700 28px serif'; o.fillText('♪', 30, 26 + Math.sin(tr * 6) * 3); o.fillStyle = '#fff3dc'; o.font = `900 22px ${UI}`; o.fillText(N2, 80, 26); o.font = `600 14px ${UI}`; o.fillText('/ ' + T2, 126, 27); break; }
      case 'star': { o.translate(40, 70); o.scale(1.4, 1.4); o.globalCompositeOperation = 'lighter'; starShape(36, 36, 34 * pop, tr * .4, 1, 'rgba(220,235,255,.9)'); o.globalCompositeOperation = 'source-over'; o.fillStyle = '#0b1430'; o.font = `900 22px ${UI}`; o.fillText(String(k + 1), 36, 40); o.textAlign = 'left'; o.fillStyle = '#dceaff'; o.font = `italic 600 26px ${COR},serif`; o.globalAlpha = a * pop; o.fillText(`star ${k + 1} of ${n}`, 82, 38); break; }
      case 'cal': { o.translate(40, 56); o.scale(1, Math.max(.02, spring(pop))); o.fillStyle = '#fffaf0'; o.beginPath(); o.roundRect(0, 0, 110, 124, 10); o.fill(); o.fillStyle = '#c92a2a'; o.beginPath(); o.roundRect(0, 0, 110, 36, [10, 10, 0, 0]); o.fill(); o.fillStyle = '#fff'; o.font = `800 18px ${UI}`; o.fillText('DEC', 55, 19); o.fillStyle = '#1a1410'; o.font = `900 58px ${UI}`; o.fillText(String([1, 3, 5, 7, 9, 25][k] || k + 1), 55, 84); break; }
      case 'frost': { o.translate(30, 64 - (1 - pop) * 120); o.scale(1.4, 1.4); o.fillStyle = 'rgba(230,240,255,.18)'; o.beginPath(); o.roundRect(0, 0, 180, 50, 25); o.fill(); o.strokeStyle = 'rgba(255,255,255,.8)'; o.lineWidth = 1.5; o.stroke(); o.fillStyle = '#fff'; o.font = '22px serif'; o.fillText('❄', 28, 26); o.font = `900 22px ${UI}`; o.fillText(N2, 80, 26); o.font = `600 14px ${UI}`; o.fillText('/ ' + T2, 128, 27); break; }
      case 'flap': { o.translate(30, 56); o.scale(1.4, 1.4); o.fillStyle = '#e8d9b0'; o.font = '800 15px "Courier New",monospace'; o.textAlign = 'left'; o.fillText('NEXT STOP', 4, 10); const lock = prog(tr, t - .25, .6); [...N2].forEach((c, i) => { const x = i * 62, ch = lock >= 1 || hash(i + Math.floor(tr * 22)) > lock ? String(Math.floor(hash(i * 3 + Math.floor(tr * 22)) * 10)) : c; o.fillStyle = '#141414'; o.beginPath(); o.roundRect(x, 24, 56, 76, 6); o.fill(); o.fillStyle = '#f6ecd2'; o.font = '900 52px "Courier New",monospace'; o.textAlign = 'center'; o.fillText(lock >= 1 ? c : ch, x + 28, 64); o.strokeStyle = '#000'; o.lineWidth = 2; o.beginPath(); o.moveTo(x, 62); o.lineTo(x + 56, 62); o.stroke(); }); break; }
      case 'glow': { o.translate(110, 140 + Math.sin(tr * 1.6) * 8 - (1 - pop) * 80); o.scale(1.5, 1.5); o.globalCompositeOperation = 'lighter'; const g = o.createRadialGradient(0, 0, 0, 0, 0, 90); g.addColorStop(0, 'rgba(255,200,120,.9)'); g.addColorStop(.45, 'rgba(255,150,60,.45)'); g.addColorStop(1, 'rgba(255,120,40,0)'); o.fillStyle = g; o.fillRect(-90, -90, 180, 180); o.globalCompositeOperation = 'source-over'; o.fillStyle = '#4a2207'; o.font = `900 40px ${UI}`; o.fillText(String(k + 1), 0, 2); o.font = `700 12px ${UI}`; o.fillText('wish', 0, 28); break; }
      case 'chapter': { o.translate(44, 66); o.scale(1.4, 1.4); o.textAlign = 'left'; o.globalAlpha = a * pop; o.fillStyle = '#e8cf8a'; o.font = `38px ${PIN},cursive`; o.fillText('Chapter', 0, 20); o.font = `700 44px ${COR},serif`; o.fillText(ROM[k] || k + 1, 140, 18); o.strokeStyle = '#d4a73c'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(0, 52); o.lineTo(220 * io(pop), 52); o.stroke(); break; }
    }
    o.restore();
  }

  /* ---------- kinetic type: one motion per style ---------- */
  const FLAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  /** A kinetic line of text; any line wider than 90 % of the frame (a long name) is scaled down about its centre. */
  function kinLine(txt, x, y, font, ...rest) {
    o.font = font; const k = Math.min(1, W * .9 / Math.max(1, o.measureText(txt).width)); if (k >= 1) { kinLine0(txt, x, y, font, ...rest); return; }
    o.save(); o.translate(x, y); o.scale(k, k); o.translate(-x, -y); kinLine0(txt, x, y, font, ...rest); o.restore();
  }
  function kinLine0(txt, x, y, font, t0, tr, mode, col, A, st = .05) {
    o.font = font; const fs = +(font.match(/(\d+)px/) || [0, 40])[1], ch = [...txt], ws = ch.map(c => o.measureText(c).width), tot = ws.reduce((p, q) => p + q, 0); let xx = x - tot / 2; o.textAlign = 'left'; o.textBaseline = 'middle';
    if (mode === 'ink') { const p = io(prog(tr, t0, .9)); o.save(); o.globalAlpha = A; o.beginPath(); o.rect(xx - 20, y - fs, (tot + 40) * p, fs * 2); o.clip(); o.fillStyle = col; o.shadowColor = 'rgba(212,167,60,.6)'; o.shadowBlur = 12; o.fillText(txt, xx, y); o.restore(); if (p > 0 && p < 1) { o.save(); o.globalAlpha = A; o.fillStyle = '#d4a73c'; o.beginPath(); o.arc(xx + tot * p, y + fs * .2, 5, 0, 7); o.fill(); o.restore(); } return; }
    ch.forEach((c, i) => {
      const w = ws[i], cx = xx + w / 2; xx += w; let d = t0 + i * (mode === 'flap' ? .035 : st); if (mode === 'twinkle') d = t0 + hash(i * 7 + ch.length) * .55; const p = prog(tr, d, mode === 'float' ? 1 : mode === 'flap' ? .55 : .5); if (p <= 0) return;
      o.save(); o.translate(cx, y); let al = cl(p * 3), c2 = c;
      switch (mode) {
        case 'swing': { const r = Math.sin((tr - d) * 8) * .6 * Math.exp(-(tr - d) * 2.2); o.translate(0, -fs * .8); o.rotate(r); o.translate(0, fs * .8 - (1 - oc(cl(p * 2))) * 50); break; }
        case 'rise': { o.translate(0, (1 - oc(p)) * 90); if (p < 1) { o.save(); o.globalAlpha = A * (1 - p); o.globalCompositeOperation = 'lighter'; star4(0, -fs * .7 + (1 - p) * 40, 10, tr * 4, '#fff'); o.restore(); } break; }
        case 'type': al = 1; break;
        case 'wave': { const s = lerp(.2, 1, spring(p)); o.translate(0, Math.sin(tr * 4 + i * .55) * 7); o.scale(s, s); break; }
        /* a small "+" sparkle above each letter as it appears (fixed in the port: the reference's spinning flash sat on
           the letter and read as an ✕ through it) */
        case 'twinkle': { const f = 1 - cl(p * 2); if (f > 0 && p < .5) { o.save(); o.globalAlpha = A * f * .6; o.globalCompositeOperation = 'lighter'; star4(0, -fs * .55, fs * .35 * f + 4, 0, '#fff'); o.restore(); } al = cl(p * 2); break; }
        case 'flip': o.scale(1, Math.max(.02, spring(p))); break;
        case 'frost': { o.filter = `blur(${(1 - oc(p)) * 12}px)`; o.translate(0, (1 - oc(p)) * -10); al = oc(p); break; }
        case 'flap': { if (p < 1 && c.trim()) c2 = FLAPS[Math.floor(hash(i * 13 + Math.floor(tr * 24)) * 36)]; if (c.trim()) { o.save(); o.globalAlpha = A * .85; o.fillStyle = '#141414'; o.fillRect(-w / 2 - 2, -fs * .62, w + 4, fs * 1.24); o.strokeStyle = '#000'; o.beginPath(); o.moveTo(-w / 2, 0); o.lineTo(w / 2, 0); o.stroke(); o.restore(); } al = 1; break; }
        case 'float': { o.translate(Math.sin(tr * 2 + i) * 4, (1 - oc(p)) * 130); al = cl(p * 1.6); break; }
      }
      o.globalAlpha = A * al; o.fillStyle = col; o.shadowColor = 'rgba(255,180,90,.7)'; o.shadowBlur = mode === 'flap' ? 0 : 16; o.fillText(c2, -w / 2, 0); o.restore();
    });
  }
  function kFonts(K) {
    if (K.font === 'mono') return { dear: '700 60px "Courier New",monospace', sm: '700 34px "Courier New",monospace', big: '900 88px "Courier New",monospace' };
    if (K.font === 'script') return { dear: `84px ${PIN},cursive`, sm: `italic 600 44px ${COR},serif`, big: `700 100px ${COR},serif` };
    return { dear: `78px ${PIN},cursive`, sm: `italic 600 44px ${COR},serif`, big: `900 92px ${UI}` };
  }
  function introText(tr) {
    if (tr < .9 || tr > 6.4) return; const K = kit(), FT = kFonts(K), { to } = F.txt(), n = F.PRINTS.length, A = acc(), col = K.col || '#fff3dc', m = K.intro, y = H * .8, up = s => K.font === 'mono' ? s.toUpperCase() : s, NF = F.NF; o.save();
    const band = a => { const g = o.createLinearGradient(0, y - 130, 0, y + 130); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${.5 * a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, y - 130, W, 260); };
    const seg = (s, e) => cl((tr - s) / .25) * cl((e - tr) / .25); let a;
    if ((a = seg(1.0, 2.3)) > 0) { band(a); kinLine(up(`Dear ${to},`), W / 2, y, NF.latin || K.font === 'mono' ? FT.dear : `${NF.wt} 60px ${NF.fam}`, 1.0, tr, m, col, a); }
    if ((a = seg(2.3, 3.6)) > 0) { band(a); kinLine(up('this year gave us'), W / 2, y - 44, FT.sm, 2.3, tr, m, col, a, .035); kinLine('2026', W / 2, y + 40, FT.big, 2.6, tr, m, A, a, .08); }
    if ((a = seg(3.6, 4.9)) > 0) { band(a); kinLine(String(n), W / 2, y - 36, FT.big, 3.6, tr, m, A, a); kinLine(up(n === 1 ? 'little moment' : 'little moments'), W / 2, y + 44, FT.sm, 3.75, tr, m, col, a, .035); }
    if ((a = seg(4.9, 6.3)) > 0) { band(a); kinLine(up('worth keeping forever') + ' ✨', W / 2, y, FT.sm, 4.95, tr, m, col, a, .04); }
    o.restore();
  }
  function outroText(tr) {
    const a = cl((tr - 18.75) / .2) * cl((19.9 - tr) / .3); if (a <= 0) return; const K = kit(), FT = kFonts(K);
    o.save(); kinLine(K.font === 'mono' ? '…AND ONE MORE THING' : '…and one more thing', W / 2, H * .5, FT.sm.replace(/\d+px/, K.font === 'mono' ? '38px' : '52px'), 18.75, tr, K.intro, K.col || '#fff3dc', a, .035); o.restore();
  }

  /* ---------- confetti: one shape and motion per style ---------- */
  /** opts.band: keep to the outer side bands and fade out by opts.end (the keepsake: the message and the signature
      in the middle stay readable; fixed in the port, the reference covered them). */
  function confetti(t0, tr, seed, n = 70, opts = {}) {
    const a = tr - t0; if (a < 0 || a > 3.2) return; if (opts.end && tr >= opts.end) return; const K = kit().conf, A = acc(), C2 = ['#f3cf72', '#e0453a', '#3fa34d', '#ffffff', '#7fb8ff', '#ff8fb1']; o.save();
    for (let i = 0; i < n; i++) {
      let x, y; const h1 = hash(i + seed), h2 = hash(i * 2 + seed), h3 = hash(i * 3 + seed);
      const bx = opts.band ? (h1 < .5 ? W * h1 * .36 : W * (1 - (1 - h1) * .36)) : W * h1, sway = opts.band ? .25 : 1;
      if (K === 'snow') { x = bx + Math.sin(a * 2 + i) * 30 * sway; y = -30 + a * (120 + h2 * 160) * 1.6 + h3 * -200; }
      else if (K === 'embers') { x = bx + Math.sin(a * 2.5 + i) * 30 * sway; y = H + 20 - a * (160 + h2 * 260) + h3 * 120; }
      else { x = bx + ((h2 - .5) * 260 * a + Math.sin(a * 4 + i) * 30) * sway; y = H * 1.02 - (380 + h3 * 520) * a + 420 * a * a; }
      if (y > H + 40 || y < -60) continue; const rot = a * (4 + h1 * 8);
      o.globalAlpha = opts.end ? Math.min(1, (3.2 - a) * 1.2, (opts.end - tr) / .5) : Math.min(1, (3.2 - a) * 1.2); o.save(); o.translate(x, y);
      switch (K) {
        case 'bulbs': o.fillStyle = C2[i % 5]; o.shadowColor = C2[i % 5]; o.shadowBlur = 14; o.beginPath(); o.arc(0, 0, 6, 0, 7); o.fill(); break;
        case 'stars': starShape(0, 0, 9, rot, 1, i % 2 ? '#fff' : A); break;
        case 'prints': o.rotate(rot * .4); o.fillStyle = '#fffaf0'; o.fillRect(-10, -12, 20, 24); o.fillStyle = C2[(i % 4) + 1]; o.fillRect(-8, -10, 16, 14); break;
        case 'notes': o.rotate(Math.sin(rot) * .4); o.font = '700 26px serif'; o.fillStyle = i % 2 ? '#ff8fb1' : A; o.fillText(i % 2 ? '♫' : '♪', 0, 0); break;
        case 'ribbon': o.rotate(rot); o.scale(1, Math.abs(Math.cos(a * 6 + i))); o.fillStyle = i % 2 ? '#e0453a' : A; o.fillRect(-3, -12, 6, 24); break;
        case 'snow': flake(0, 0, 7 + h2 * 6, rot * .3, 1, 'rgba(255,255,255,.95)', 1.6); break;
        case 'tickets': o.rotate(rot * .5); o.fillStyle = '#f6ecd2'; o.fillRect(-12, -7, 24, 14); o.fillStyle = '#e0453a'; o.fillRect(-12, -7, 6, 14); break;
        case 'embers': o.globalCompositeOperation = 'lighter'; o.fillStyle = i % 2 ? '#ffb35c' : '#ff7a2a'; o.beginPath(); o.arc(0, 0, 2 + h2 * 4, 0, 7); o.fill(); break;
        case 'leaf': o.rotate(rot); o.scale(1, Math.abs(Math.cos(a * 5 + i))); o.fillStyle = i % 3 ? '#d4a73c' : '#f3dd94'; o.beginPath(); o.moveTo(-9, -4); o.lineTo(7, -8); o.lineTo(10, 5); o.lineTo(-6, 8); o.fill(); break;
        default: o.rotate(rot); o.fillStyle = C2[i % 6]; o.fillRect(-7, -4, 14, 8);
      }
      o.restore();
    }
    o.restore();
  }

  /** After the 3D render: intro type, per-photo hits / doodles / counter, outro, the name-reveal hit. */
  function post(tr, TK) {
    introText(tr);
    if (tr > 6.3 && tr < 18.8) { TK.forEach((t, k) => { if (tr < t - .1 || tr > t + 1.5) return; const obj = photoObj(k); const b = (obj && screenBox(obj)) || FB(W / 2, H * .45); hit(b, t - .1, tr, k * 13 + 1, k, 1); }); doodles(tr, TK); counter(tr, TK); }
    outroText(tr); if (tr > 20.3 && tr < 21.8) hit(FB(W / 2, H * .2), 20.3, tr, 77, 0, 1.3);
  }
  /** On top of everything: confetti at the name reveal and the keepsake, and the keepsake's light rays. */
  function top(tr) {
    confetti(20.4, tr, 11, 60); confetti(27.7, tr, 29, 60, { band: true, end: 29.4 });
    if (tr > 27.6 && tr < 30) {
      // a Pro style's own ending card (endings.js) is fully on screen by 28.5 s: its rays fade out then, so the card sits clean
      const own = ENDING_STYLES.includes(F.style), a = io(prog(tr, 27.6, .8)) * (own ? 1 - io(prog(tr, 28.5, .7)) : cl(30 - tr)); if (a <= 0) return; o.save(); o.globalCompositeOperation = 'lighter'; o.translate(W / 2, H * .37); o.rotate(tr * .25);
      for (let i = 0; i < 12; i++) { o.rotate(Math.PI / 6); const g = o.createLinearGradient(0, 0, 0, -H * .7); g.addColorStop(0, `rgba(255,230,170,${.16 * a})`); g.addColorStop(1, 'rgba(255,230,170,0)'); o.fillStyle = g; o.beginPath(); o.moveTo(-18, 0); o.lineTo(18, 0); o.lineTo(90, -H * .7); o.lineTo(-90, -H * .7); o.fill(); }
      o.restore();
    }
  }
  /** Camera FOV punch on each arrival (strength per kit). */
  function camPunch(tr, TK) {
    if (tr < 6.3 || tr > 19) { if (cam.fov !== 35) { cam.fov = 35; cam.updateProjectionMatrix(); } return; }
    const P = kit().punch; let k = 0; TK.forEach(t => { const a = tr - (t - .1); if (a > 0 && a < 1.2) k = Math.max(k, Math.exp(-a * 4.5) * Math.cos(a * 9) * (a < .06 ? a / .06 : 1)); });
    cam.fov = 35 - P * k; cam.updateProjectionMatrix();
  }
  return { drawGL, post, top, camPunch, kit };
}
