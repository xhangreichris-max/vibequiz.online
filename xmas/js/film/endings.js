// endings.js: each Pro style's own ending card (the keepsake, 720×1280), in its own world, and its entrance.
// Same words on every card: their name, the message, "— love, <from>". Free tree / dinner / naughty keep the theme card
// (notes.js paintKeep). The card is a complete picture (own backdrop): it is also the "Save card" keepsake and the
// no-WebGL fallback. Entrances draw on top of the finished card, so the MP4 export gets them for free.
//
//   paintEnding(style, x, K) → true if the style has its own card   (K: text + fonts + helpers from notes.js)
//   enterEnding(style, o, W, H, card, k, tr) → true if drawn        (k: 0 → 1 over the entrance, tr: film time)

import { prog, io, oc, hash } from './timeline.js';
import { CIN, COR, PIN, UI } from './fonts.js';

const CW = 720, CH = 1280;
const rnd = (i, s = 0) => hash(i * 7.31 + s * 13.7);

/* ---------- the shared words: MERRY CHRISTMAS · name · message · — love, from ---------- */
function words(x, K, { cx = 360, kick, kickY, kickCol, kickSz = 32, nameY, nameCol, nameSz = 96, msgY, msgW, msgH, msgCol, sigY, sigCol, sigSz = 56, nameW, ink }) {
  x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (ink) { x.shadowColor = ink.c; x.shadowOffsetX = ink.dx; x.shadowOffsetY = ink.dy; x.shadowBlur = ink.b || 0; }
  if (kick) { x.fillStyle = kickCol; K.fitFont(x, kick, msgW, kickSz, 18, z => `800 ${z}px ${CIN}, Georgia`); x.fillText(kick, cx, kickY); }
  x.fillStyle = nameCol; K.fitFont(x, K.to, nameW || msgW, K.NF.latin ? nameSz : Math.round(nameSz * .7), 30, z => (K.NF.latin ? `${z}px ${PIN}` : `${K.NF.wt} ${z}px ${K.NF.fam}`)); x.fillText(K.to, cx, nameY);
  x.restore();
  x.save(); if (ink) { x.shadowColor = ink.c; x.shadowOffsetX = ink.dx; x.shadowOffsetY = ink.dy; x.shadowBlur = ink.b || 0; }
  K.drawWords(x, K.msg, K.MF, cx, msgY, msgW, msgH, -99, 0, msgCol); x.restore();
  const sig = K.SF.latin ? '— love, ' + K.from : '— ' + K.from;
  x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; if (ink) { x.shadowColor = ink.c; x.shadowOffsetX = ink.dx; x.shadowOffsetY = ink.dy; x.shadowBlur = ink.b || 0; }
  x.fillStyle = sigCol; K.fitFont(x, sig, msgW, K.SF.latin ? sigSz : Math.round(sigSz * .7), 22, z => (K.SF.latin ? `${z}px ${PIN}` : `${K.SF.wt} ${z}px ${K.SF.fam}`)); x.fillText(sig, cx, sigY); x.restore();
}
const lin = (x, x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const rad = (x, cx, cy, r0, r1, stops) => { const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
function glowDot(x, cx, cy, r, col, a = 1) { x.save(); x.globalAlpha = a; x.fillStyle = rad(x, cx, cy, 0, r, [[0, col], [1, 'rgba(0,0,0,0)']]); x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
function stars(x, n, y0, y1, seed) { for (let i = 0; i < n; i++) { const r = .6 + rnd(i, seed) * 1.6; x.globalAlpha = .25 + rnd(i, seed + 1) * .75; x.fillStyle = '#fff'; x.beginPath(); x.arc(rnd(i, seed + 2) * CW, y0 + rnd(i, seed + 3) * (y1 - y0), r, 0, 7); x.fill(); } x.globalAlpha = 1; }
function speckle(x, x0, y0, w, h, n, col, seed) { x.fillStyle = col; for (let i = 0; i < n; i++) { x.globalAlpha = .08 + rnd(i, seed) * .18; x.fillRect(x0 + rnd(i, seed + 1) * w, y0 + rnd(i, seed + 2) * h, 1 + rnd(i, seed + 3) * 2.5, 1 + rnd(i, seed + 4) * 2.5); } x.globalAlpha = 1; }
function cover(x, im, X, Y, w, h) { if (!im) return; const s = Math.max(w / im.width, h / im.height), iw = im.width * s, ih = im.height * s; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.drawImage(im, X + (w - iw) / 2, Y + (h - ih) / 2, iw, ih); x.restore(); }

/* ---------- the cards ---------- */
const PAINT = {
  /* Wish Lanterns: the message written on a big glowing paper lantern, rising among the others */
  lanterns(x, K) {
    x.fillStyle = lin(x, 0, 0, 0, CH, [[0, '#060a1e'], [.6, '#15102c'], [1, '#2a1426']]); x.fillRect(0, 0, CW, CH); stars(x, 90, 0, 700, 1);
    for (let i = 0; i < 36; i++) { const X = rnd(i, 5) * CW, Y = 80 + rnd(i, 6) * 1150, s = 5 + rnd(i, 7) * 13; glowDot(x, X, Y, s * 2.6, 'rgba(255,170,80,.55)', .7); x.fillStyle = '#ffc677'; x.fillRect(X - s * .45, Y - s * .6, s * .9, s * 1.2); }
    const L = { t: 150, b: 1150, tl: 92, tr: 628, bl: 138, br: 582 };
    glowDot(x, 360, 650, 600, 'rgba(255,160,70,.42)');
    x.save(); x.beginPath(); x.moveTo(L.tl, L.t + 40); x.quadraticCurveTo(360, L.t - 40, L.tr, L.t + 40); x.lineTo(L.br, L.b); x.quadraticCurveTo(360, L.b + 30, L.bl, L.b); x.closePath();
    x.shadowColor = 'rgba(255,150,60,.9)'; x.shadowBlur = 60; x.fillStyle = rad(x, 360, 980, 40, 720, [[0, '#fff6dc'], [.35, '#ffd58e'], [.75, '#f6a24c'], [1, '#d9692a']]); x.fill(); x.shadowBlur = 0; x.clip();
    x.strokeStyle = 'rgba(150,60,10,.16)'; x.lineWidth = 2; for (let i = 1; i < 7; i++) { const u = i / 7; x.beginPath(); x.moveTo(L.tl + (L.tr - L.tl) * u, L.t); x.lineTo(L.bl + (L.br - L.bl) * u, L.b + 30); x.stroke(); }
    x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(L.tl, L.t, 60, L.b - L.t + 40); x.restore();
    x.strokeStyle = '#6b2a10'; x.lineWidth = 7; x.beginPath(); x.moveTo(L.tl, L.t + 40); x.quadraticCurveTo(360, L.t - 40, L.tr, L.t + 40); x.stroke();   // the paper's top rim
    x.strokeStyle = '#4a1c08'; x.lineWidth = 4; x.beginPath(); x.ellipse(360, L.b + 14, 220, 18, 0, 0, 7); x.stroke(); glowDot(x, 360, L.b + 40, 70, 'rgba(255,240,190,1)');
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: 290, kickCol: '#8a3208', nameY: 405, nameCol: '#7a1c06', msgY: 680, msgW: 400, msgH: 360, msgCol: '#4a1e06', sigY: 950, sigCol: '#7a1c06' });
  },
  /* Snow Globe: an engraved gold plaque on the globe's base, under the frosted glass */
  globe(x, K) {
    x.fillStyle = rad(x, 360, 500, 60, 900, [[0, '#2a1d18'], [1, '#07050a']]); x.fillRect(0, 0, CW, CH);
    x.save(); x.beginPath(); x.arc(360, -60, 560, 0, Math.PI); x.clip(); x.fillStyle = rad(x, 300, 120, 40, 600, [[0, 'rgba(255,255,255,.14)'], [1, 'rgba(200,220,255,.04)']]); x.fillRect(0, 0, CW, 520);
    for (let i = 0; i < 70; i++) { x.globalAlpha = .4 + rnd(i, 21) * .5; x.fillStyle = '#fff'; x.beginPath(); x.arc(rnd(i, 22) * CW, rnd(i, 23) * 480, 1.5 + rnd(i, 24) * 3, 0, 7); x.fill(); } x.globalAlpha = 1;
    x.fillStyle = 'rgba(245,248,255,.9)'; x.beginPath(); x.ellipse(360, 500, 560, 90, 0, Math.PI, 0); x.fill(); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 6; x.beginPath(); x.arc(360, -60, 556, .35, 1.05); x.stroke();
    x.fillStyle = lin(x, 0, 470, 0, 1240, [[0, '#7a5320'], [.08, '#d8b060'], [.2, '#8a5d22'], [1, '#3a2410']]); x.beginPath(); x.moveTo(40, 470); x.lineTo(680, 470); x.lineTo(712, 1240); x.lineTo(8, 1240); x.closePath(); x.fill();
    const P = { x: 92, y: 560, w: 536, h: 600 };
    x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillStyle = lin(x, P.x, P.y, P.x + P.w, P.y + P.h, [[0, '#f8e3a0'], [.45, '#d4a94e'], [.6, '#f1d58a'], [1, '#b88a34']]); x.beginPath(); x.roundRect(P.x, P.y, P.w, P.h, 18); x.fill(); x.restore();
    x.strokeStyle = 'rgba(90,60,20,.55)'; x.lineWidth = 3; x.beginPath(); x.roundRect(P.x + 16, P.y + 16, P.w - 32, P.h - 32, 12); x.stroke(); x.strokeStyle = 'rgba(255,245,210,.6)'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(P.x + 20, P.y + 20, P.w - 40, P.h - 40, 10); x.stroke();
    [[P.x + 34, P.y + 34], [P.x + P.w - 34, P.y + 34], [P.x + 34, P.y + P.h - 34], [P.x + P.w - 34, P.y + P.h - 34]].forEach(([a, b]) => { x.fillStyle = rad(x, a - 2, b - 2, 1, 9, [[0, '#fff3c8'], [1, '#8a6224']]); x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); });
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: P.y + 80, kickCol: '#4a3410', kickSz: 30, nameY: P.y + 175, nameCol: '#3e2a0c', nameSz: 88, msgY: P.y + 355, msgW: 430, msgH: 230, msgCol: '#3a280c', sigY: P.y + 530, sigCol: '#4a300c', sigSz: 50, ink: { c: 'rgba(255,244,205,.75)', dx: 0, dy: 1.5 } });
  },
  /* Fairy-Light Garland: a kraft gift tag hanging from the string of lights */
  garland(x, K) {
    x.fillStyle = lin(x, 0, 0, 0, CH, [[0, '#0b0a1c'], [1, '#1d0f1a']]); x.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 26; i++) glowDot(x, rnd(i, 31) * CW, rnd(i, 32) * CH, 30 + rnd(i, 33) * 60, ['rgba(255,190,90,.5)', 'rgba(255,120,90,.4)', 'rgba(255,230,160,.45)'][i % 3], .6);
    const cy = u => 150 + Math.sin(u * Math.PI) * 80, pts = [];
    x.strokeStyle = '#2a2a24'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, X = -20 + u * 760, Y = cy(u); i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke();
    const cols = ['#ff5a4a', '#ffd25a', '#5ad07a', '#5aaaff', '#ff8ad0'];
    for (let i = 0; i < 11; i++) { const u = (i + .5) / 11, X = -20 + u * 760, Y = cy(u) + 16; glowDot(x, X, Y + 8, 44, cols[i % 5], .75); x.fillStyle = cols[i % 5]; x.beginPath(); x.ellipse(X, Y + 10, 9, 14, 0, 0, 7); x.fill(); x.fillStyle = '#3a3a30'; x.fillRect(X - 6, Y - 6, 12, 8); }
    const pv = [360, cy(.5) + 6];
    x.strokeStyle = '#c9b08a'; x.lineWidth = 3; x.beginPath(); x.moveTo(pv[0], pv[1]); x.lineTo(340, 340); x.moveTo(pv[0], pv[1]); x.lineTo(380, 340); x.stroke();
    const T = [[230, 300], [490, 300], [600, 410], [600, 1160], [120, 1160], [120, 410]];
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.beginPath(); T.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath();
    x.fillStyle = lin(x, 120, 300, 600, 1160, [[0, '#d9b07a'], [.5, '#c79a5e'], [1, '#b0834a']]); x.fill(); x.restore();
    x.save(); x.beginPath(); T.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.clip(); speckle(x, 120, 300, 480, 860, 900, '#5a3a1a', 41); x.restore();
    x.strokeStyle = 'rgba(90,52,24,.5)'; x.lineWidth = 2; x.setLineDash([10, 8]); x.beginPath(); [[244, 322], [478, 322], [578, 420], [578, 1138], [142, 1138], [142, 420]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#f3e6c8'; x.beginPath(); x.arc(360, 366, 26, 0, 7); x.fill(); x.fillStyle = '#1a1218'; x.beginPath(); x.arc(360, 366, 13, 0, 7); x.fill();
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: 470, kickCol: '#8a1a1c', nameY: 580, nameCol: '#5a1e0c', msgY: 795, msgW: 400, msgH: 310, msgCol: '#3a220e', sigY: 1050, sigCol: '#8a1a1c' });
  },
  /* Constellation of Us: a night-sky star-chart card with gold lines */
  stars(x, K) {
    x.fillStyle = rad(x, 360, 500, 40, 1000, [[0, '#16224a'], [1, '#04060f']]); x.fillRect(0, 0, CW, CH); stars(x, 220, 0, CH, 51);
    const C = { x: 60, y: 130, w: 600, h: 1020 };
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.fillStyle = 'rgba(9,14,36,.9)'; x.beginPath(); x.roundRect(C.x, C.y, C.w, C.h, 16); x.fill(); x.restore();
    x.strokeStyle = '#e8c877'; x.lineWidth = 3; x.beginPath(); x.roundRect(C.x + 14, C.y + 14, C.w - 28, C.h - 28, 10); x.stroke(); x.lineWidth = 1; x.beginPath(); x.roundRect(C.x + 22, C.y + 22, C.w - 44, C.h - 44, 8); x.stroke();
    const cx = 360, cy = 370, R = 170; x.save(); x.strokeStyle = 'rgba(232,200,119,.35)'; x.lineWidth = 1.2;
    [R, R * .66, R * .33].forEach(r => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke(); }
    x.fillStyle = 'rgba(232,200,119,.6)'; x.font = `600 15px ${CIN}, Georgia`; x.textAlign = 'center'; ['N', 'E', 'S', 'W'].forEach((d, i) => { const a = i / 4 * Math.PI * 2 - Math.PI / 2; x.fillText(d, cx + Math.cos(a) * (R + 18), cy + Math.sin(a) * (R + 18) + 5); }); x.restore();
    const heart = []; for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; heart.push([cx + 16 * Math.pow(Math.sin(t), 3) * 7.2, cy + 8 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 7.2]); }
    x.strokeStyle = '#f0d488'; x.lineWidth = 2.2; x.shadowColor = 'rgba(255,220,140,.9)'; x.shadowBlur = 10; x.beginPath(); heart.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.stroke(); x.shadowBlur = 0;
    heart.forEach(([a, b], i) => { if (i % 2) return; glowDot(x, a, b, 16, 'rgba(255,240,200,.9)'); x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, i % 4 ? 3 : 4.5, 0, 7); x.fill(); });
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: 600, kickCol: '#e8c877', kickSz: 30, nameY: 700, nameCol: '#fff3dc', nameSz: 92, msgY: 880, msgW: 470, msgH: 240, msgCol: '#efe6d2', sigY: 1075, sigCol: '#e8c877', sigSz: 52 });
  },
  /* Christmas Train: a vintage railway postcard, stamped and postmarked */
  train(x, K) {
    x.fillStyle = lin(x, 0, 0, 0, CH, [[0, '#0d1f17'], [1, '#04100a']]); x.fillRect(0, 0, CW, CH);
    x.strokeStyle = 'rgba(160,140,110,.18)'; x.lineWidth = 6; for (const yy of [1200, 1250]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(CW, yy); x.stroke(); }
    const C = { x: 72, y: 150, w: 576, h: 980 };
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.shadowOffsetY = 12; x.fillStyle = lin(x, C.x, C.y, C.x + C.w, C.y + C.h, [[0, '#f6ead0'], [1, '#e9d6a8']]); x.fillRect(C.x, C.y, C.w, C.h); x.restore();
    x.fillStyle = rad(x, 360, 640, 300, 720, [[0, 'rgba(120,80,30,0)'], [1, 'rgba(120,80,30,.28)']]); x.fillRect(C.x, C.y, C.w, C.h); speckle(x, C.x, C.y, C.w, C.h, 600, '#7a5a2a', 61);
    x.fillStyle = '#7a1a1c'; x.fillRect(C.x, C.y, C.w, 120); x.fillStyle = '#f3e3b8'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 22px ${CIN}, Georgia`; x.fillText('GREETINGS FROM THE', 360 - 40, C.y + 40); K.fitFont(x, 'NORTH POLE EXPRESS', 400, 34, 20, z => `800 ${z}px ${CIN}, Georgia`); x.fillText('NORTH POLE EXPRESS', 360 - 40, C.y + 82);
    const S = { x: C.x + C.w - 120, y: C.y + 18, w: 96, h: 112 };
    x.fillStyle = '#f6ead0'; x.fillRect(S.x - 6, S.y - 6, S.w + 12, S.h + 12); x.fillStyle = '#b02a24'; x.fillRect(S.x, S.y, S.w, S.h); x.fillStyle = '#f6ead0';
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.arc(S.x - 6 + i * (S.w + 12) / 8, S.y - 6, 4, 0, 7); x.arc(S.x - 6 + i * (S.w + 12) / 8, S.y + S.h + 6, 4, 0, 7); x.fill(); }
    x.fillRect(S.x + 18, S.y + 50, 44, 26); x.fillRect(S.x + 56, S.y + 38, 16, 38); x.fillRect(S.x + 24, S.y + 36, 10, 16); x.beginPath(); x.arc(S.x + 30, S.y + 82, 8, 0, 7); x.arc(S.x + 58, S.y + 82, 8, 0, 7); x.fill();
    x.font = `800 13px ${UI}`; x.fillText('25¢', S.x + S.w / 2, S.y + S.h - 12);
    x.save(); x.translate(C.x + 150, C.y + 205); x.rotate(-.18); x.strokeStyle = 'rgba(40,30,60,.55)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 62, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 48, 0, 7); x.stroke();
    x.fillStyle = 'rgba(40,30,60,.6)'; x.font = `800 14px ${UI}`; x.fillText('CHRISTMAS EVE', 0, -14); x.font = `800 18px ${UI}`; x.fillText('24 DEC 2026', 0, 10);
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(70, -24 + i * 16); for (let k = 0; k < 6; k++) x.quadraticCurveTo(84 + k * 28, -32 + i * 16, 98 + k * 28, -24 + i * 16); x.stroke(); } x.restore();
    x.strokeStyle = 'rgba(122,26,28,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(C.x + 40, C.y + 300); x.lineTo(C.x + C.w - 40, C.y + 300); x.stroke();
    words(x, K, { nameY: C.y + 375, nameCol: '#7a1a1c', msgY: C.y + 590, msgW: 470, msgH: 300, msgCol: '#3a2414', sigY: C.y + 800, sigCol: '#7a1a1c' });
    x.setLineDash([10, 8]); x.strokeStyle = '#8a5a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(C.x + 30, C.y + C.h - 110); x.lineTo(C.x + C.w - 30, C.y + C.h - 110); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#3a2414'; x.font = '700 24px "Courier New", monospace'; x.textAlign = 'center'; x.fillText('ADMIT ONE · PLATFORM 25 · SEAT ❤', 360, C.y + C.h - 58);
  },
  /* Polaroid Develop: the message handwritten on a big polaroid */
  polaroid(x, K) {
    x.fillStyle = lin(x, 0, 0, CW, 0, [[0, '#4a2c18'], [.5, '#5c3820'], [1, '#43281a']]); x.fillRect(0, 0, CW, CH);
    x.strokeStyle = 'rgba(30,16,8,.35)'; x.lineWidth = 2; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(i * 120 + rnd(i, 71) * 20, 0); x.lineTo(i * 120 + rnd(i, 72) * 20, CH); x.stroke(); }
    speckle(x, 0, 0, CW, CH, 700, '#2a160a', 73);
    const P = { x: 66, y: 120, w: 588, h: 1060 }, PH = { x: P.x + 34, y: P.y + 34, w: P.w - 68, h: 470 };
    x.save(); x.translate(360, 650); x.rotate(-.025); x.translate(-360, -650);
    x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 34; x.shadowOffsetY = 14; x.fillStyle = '#f7f3ea'; x.fillRect(P.x, P.y, P.w, P.h); x.restore();
    x.fillStyle = '#2a2622'; x.fillRect(PH.x, PH.y, PH.w, PH.h); cover(x, K.photo, PH.x, PH.y, PH.w, PH.h);
    x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(PH.x, PH.y, PH.w, PH.h * .35);
    x.fillStyle = 'rgba(235,225,190,.6)'; x.save(); x.translate(360, P.y - 4); x.rotate(.04); x.fillRect(-90, -22, 180, 44); x.restore();
    const ink = '#22306a';
    words(x, K, { nameY: PH.y + PH.h + 85, nameCol: ink, nameSz: 88, msgY: PH.y + PH.h + 265, msgW: 500, msgH: 230, msgCol: '#28305e', sigY: P.y + P.h - 60, sigCol: ink, sigSz: 52 });
    x.restore();
  },
  /* Starlight Carousel: a brass sign hanging under the carousel's striped canopy */
  carousel(x, K) {
    x.fillStyle = lin(x, 0, 0, 0, CH, [[0, '#3a0a14'], [1, '#14040a']]); x.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#f3e6c8' : '#b0202c'; x.beginPath(); x.moveTo(i * 80, 0); x.lineTo(i * 80 + 80, 0); x.lineTo(i * 80 + 80, 170); x.lineTo(i * 80, 170); x.fill(); }
    for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#f3e6c8' : '#b0202c'; x.beginPath(); x.arc(i * 80 + 40, 170, 40, 0, Math.PI); x.fill(); }
    x.fillStyle = '#d8b060'; x.fillRect(0, 160, CW, 10);
    for (let i = 0; i < 18; i++) { const X = 20 + i * 40; glowDot(x, X, 232, 24, 'rgba(255,220,140,.9)', .8); x.fillStyle = '#fff4c8'; x.beginPath(); x.arc(X, 232, 5, 0, 7); x.fill(); }
    for (let i = 0; i < 18; i++) { const X = 20 + i * 40; glowDot(x, X, 1215, 24, 'rgba(255,220,140,.9)', .7); x.fillStyle = '#fff4c8'; x.beginPath(); x.arc(X, 1215, 5, 0, 7); x.fill(); }
    x.strokeStyle = '#c9a24a'; x.lineWidth = 5; for (const X of [200, 520]) { x.setLineDash([12, 6]); x.beginPath(); x.moveTo(X, 250); x.lineTo(X, 330); x.stroke(); } x.setLineDash([]);
    const S = { x: 86, y: 320, w: 548, h: 820 };
    const sign = () => { x.beginPath(); x.moveTo(S.x, S.y + 70); x.quadraticCurveTo(360, S.y - 50, S.x + S.w, S.y + 70); x.lineTo(S.x + S.w, S.y + S.h - 24); x.quadraticCurveTo(S.x + S.w, S.y + S.h, S.x + S.w - 24, S.y + S.h); x.lineTo(S.x + 24, S.y + S.h); x.quadraticCurveTo(S.x, S.y + S.h, S.x, S.y + S.h - 24); x.closePath(); };
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 30; x.shadowOffsetY = 12; sign(); x.fillStyle = lin(x, S.x, S.y, S.x + S.w, S.y + S.h, [[0, '#f6dc90'], [.3, '#b8862c'], [.55, '#efcf78'], [.8, '#9a6c22'], [1, '#d9b060']]); x.fill(); x.restore();
    const E = { x: S.x + 34, y: S.y + 100, w: S.w - 68, h: S.h - 134 };
    x.fillStyle = '#5a1220'; x.beginPath(); x.roundRect(E.x, E.y, E.w, E.h, 14); x.fill(); x.strokeStyle = '#f0d27a'; x.lineWidth = 3; x.beginPath(); x.roundRect(E.x + 10, E.y + 10, E.w - 20, E.h - 20, 10); x.stroke();
    [[S.x + 18, S.y + 90], [S.x + S.w - 18, S.y + 90], [S.x + 18, S.y + S.h - 18], [S.x + S.w - 18, S.y + S.h - 18]].forEach(([a, b]) => { x.fillStyle = rad(x, a - 2, b - 2, 1, 9, [[0, '#fff3c8'], [1, '#7a5418']]); x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); });
    x.fillStyle = '#5a1220'; x.font = `800 24px ${CIN}, Georgia`; x.textAlign = 'center'; x.fillText('★ STARLIGHT CAROUSEL ★', 360, S.y + 58);
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: E.y + 62, kickCol: '#f0d27a', kickSz: 30, nameY: E.y + 160, nameCol: '#fff1cf', nameSz: 90, msgY: E.y + 360, msgW: 420, msgH: 280, msgCol: '#f6ead2', sigY: E.y + 575, sigCol: '#f0d27a', sigSz: 52 });
  },
  /* Advent Calendar: the last door is open, and the message is behind it */
  advent(x, K) {
    x.fillStyle = lin(x, 0, 0, 0, CH, [[0, '#5a1418'], [1, '#3a0c10']]); x.fillRect(0, 0, CW, CH);
    x.font = `700 26px ${CIN}, Georgia`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) { const X = 12 + c * 176, Y = 14 + r * 182, n = 1 + ((r * 4 + c) * 7) % 24; x.fillStyle = (r + c) % 2 ? '#1f4a2e' : '#7a1a20'; x.fillRect(X, Y, 168, 172); x.strokeStyle = '#c9a24a'; x.lineWidth = 2; x.strokeRect(X + 6, Y + 6, 156, 160); x.fillStyle = '#e8c877'; x.fillText(String(n), X + 84, Y + 86); }
    const D = { x: 84, y: 150, w: 552, h: 980 };
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(D.x - 26, D.y - 26, D.w + 52, D.h + 52);
    x.fillStyle = '#c9a24a'; x.fillRect(D.x - 14, D.y - 14, D.w + 28, D.h + 28);
    x.fillStyle = lin(x, D.x, D.y, D.x, D.y + D.h, [[0, '#fbf3e0'], [1, '#efdfb9']]); x.fillRect(D.x, D.y, D.w, D.h);
    x.fillStyle = '#1f4a2e'; x.beginPath(); x.moveTo(D.x - 14, D.y - 14); x.lineTo(D.x + 30, D.y + 18); x.lineTo(D.x + 30, D.y + D.h - 18); x.lineTo(D.x - 14, D.y + D.h + 14); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(D.x + D.w + 14, D.y - 14); x.lineTo(D.x + D.w - 30, D.y + 18); x.lineTo(D.x + D.w - 30, D.y + D.h - 18); x.lineTo(D.x + D.w + 14, D.y + D.h + 14); x.closePath(); x.fill();
    x.fillStyle = '#9e1f1a'; x.font = `800 30px ${CIN}, Georgia`; x.fillText('DECEMBER 25', 360, D.y + 90);
    x.fillStyle = '#c9a24a'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 14 : 32; x.lineTo(360 + Math.cos(a) * r, D.y + 160 + Math.sin(a) * r); } x.closePath(); x.fill();
    words(x, K, { kick: 'MERRY CHRISTMAS', kickY: D.y + 240, kickCol: '#1f4a2e', kickSz: 30, nameY: D.y + 345, nameCol: '#9e1f1a', msgY: D.y + 570, msgW: 440, msgH: 300, msgCol: '#3a2a1c', sigY: D.y + 790, sigCol: '#9e1f1a' });
  },
  /* Pop-up Storybook: the storybook's final page */
  book(x, K) {
    x.fillStyle = lin(x, 0, 0, CW, CH, [[0, '#3a2414'], [1, '#1e120a']]); x.fillRect(0, 0, CW, CH);
    const P = { x: 70, y: 110, w: 590, h: 1080 };
    for (let i = 5; i > 0; i--) { x.fillStyle = i % 2 ? '#e9dcc0' : '#d8c8a6'; x.fillRect(P.x + i * 3, P.y + i * 3, P.w, P.h); }
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 30; x.fillStyle = '#f6efdd'; x.fillRect(P.x, P.y, P.w, P.h); x.restore();
    x.fillStyle = lin(x, P.x, 0, P.x + 70, 0, [[0, 'rgba(90,60,30,.35)'], [1, 'rgba(90,60,30,0)']]); x.fillRect(P.x, P.y, 70, P.h);
    x.fillStyle = rad(x, 360, 650, 320, 720, [[0, 'rgba(160,120,60,0)'], [1, 'rgba(160,120,60,.22)']]); x.fillRect(P.x, P.y, P.w, P.h);
    x.fillStyle = '#9e1f1a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `italic 600 40px ${COR}, Georgia`; x.fillText('The End… of 2026', 360, P.y + 100);
    x.strokeStyle = '#a1823b'; x.lineWidth = 2; x.beginPath(); x.moveTo(200, P.y + 160); x.lineTo(320, P.y + 160); x.moveTo(400, P.y + 160); x.lineTo(520, P.y + 160); x.stroke();
    x.fillStyle = '#a1823b'; x.beginPath(); x.moveTo(360, P.y + 146); x.lineTo(374, P.y + 160); x.lineTo(360, P.y + 174); x.lineTo(346, P.y + 160); x.closePath(); x.fill();
    words(x, K, { nameY: P.y + 270, nameCol: '#9e1f1a', msgY: P.y + 500, msgW: 450, msgH: 320, msgCol: '#3a2a1c', sigY: P.y + 740, sigCol: '#9e1f1a' });
    x.fillStyle = '#7a5a3a'; x.font = `700 22px ${CIN}, Georgia`; x.fillText('~ THE END ~', 360, P.y + P.h - 130); x.font = `italic 600 26px ${COR}, Georgia`; x.fillText('25', 360, P.y + P.h - 70);
  },
};

export function paintEnding(style, x, K) {
  const p = PAINT[style]; if (!p) return false;
  x.save(); x.clearRect(0, 0, CW, CH); p(x, K); x.restore(); return true;
}

/* ---------- entrances (o: the output canvas, W × H; card: the finished 720×1280 card) ---------- */
const T0 = 27.6;
const swing = (tr, a0, f = 4.2, d = 1.1) => { const t = Math.max(0, tr - T0); return a0 * Math.cos(t * f) * Math.exp(-t * d); };
function draw(o, W, H, card, { a = 1, dx = 0, dy = 0, sc = 1, rot = 0, px = W / 2, py = H / 2 }) {
  o.save(); o.globalAlpha = a; o.translate(px + dx, py + dy); o.rotate(rot); o.scale(sc, sc); o.translate(-px, -py); o.drawImage(card, 0, 0, W, H); o.restore();
}
const ENTER = {
  lanterns(o, W, H, card, k, tr) { const rise = (1 - oc(prog(tr, T0, 2.2))) * H * .3; draw(o, W, H, card, { a: k, dy: rise }); const f = .5 + .5 * Math.sin(tr * 7.3) * Math.sin(tr * 3.1); o.save(); o.globalAlpha = k * .12 * f; o.globalCompositeOperation = 'lighter'; o.fillStyle = '#ff9a3c'; o.fillRect(0, 0, W, H); o.restore(); },
  globe(o, W, H, card, k, tr) { draw(o, W, H, card, { a: k, sc: .94 + .06 * k }); const fr = 1 - io(prog(tr, T0 + .2, 1.8)); if (fr > 0) { o.save(); o.globalAlpha = .55 * fr * k; o.fillStyle = '#e6eeff'; o.fillRect(0, 0, W, H); o.restore(); } },
  garland(o, W, H, card, k, tr) { draw(o, W, H, card, { a: k, rot: swing(tr, .16), px: W / 2, py: H * .17 }); },
  stars(o, W, H, card, k, tr) { draw(o, W, H, card, { a: k, sc: .96 + .04 * k }); o.save(); o.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const tw = Math.max(0, Math.sin(tr * (1.3 + rnd(i, 91) * 2) + i)); o.globalAlpha = k * tw * .9; o.fillStyle = '#fff'; const X = rnd(i, 92) * W, Y = rnd(i, 93) * H * .98, r = (1 + rnd(i, 94) * 2.2) * W / 720; o.beginPath(); o.arc(X, Y, r, 0, 7); o.fill(); } o.restore(); },
  train(o, W, H, card, k, tr) { const p = oc(prog(tr, T0, 1.5)); draw(o, W, H, card, { a: Math.min(1, k * 1.4), dy: (1 - p) * H * .45, rot: (1 - p) * -.16 - .012 }); },
  polaroid(o, W, H, card, k, tr) {
    draw(o, W, H, card, { a: k }); const dev = io(prog(tr, T0 + .3, 2.4)); if (dev >= 1) return;
    const s = W / 720;   // the card and the output are both 9:16
    o.save(); o.translate(360 * s, 650 * s); o.rotate(-.025); o.translate(-360 * s, -650 * s); o.globalAlpha = k * (1 - dev); o.fillStyle = '#3a3024'; o.fillRect(100 * s, 154 * s, 520 * s, 470 * s); o.restore();
  },
  carousel(o, W, H, card, k, tr) { draw(o, W, H, card, { a: k, rot: swing(tr, .12, 3.6, 1), px: W / 2, py: H * .19 }); },
  advent(o, W, H, card, k, tr) {
    draw(o, W, H, card, { a: k }); const op = io(prog(tr, T0 + .5, 1.4)); if (op >= 1) return;
    const sx = W / 720, sy = H / 1280, D = { x: 84 * sx, y: 150 * sy, w: 552 * sx, h: 980 * sy }, half = D.w / 2 * (1 - op);
    o.save(); o.globalAlpha = k; for (const side of [0, 1]) { const X = side ? D.x + D.w - half : D.x; o.fillStyle = '#1f4a2e'; o.fillRect(X, D.y, half, D.h); o.strokeStyle = '#c9a24a'; o.lineWidth = 4 * sx; o.strokeRect(X + 10 * sx, D.y + 10 * sy, Math.max(0, half - 20 * sx), D.h - 20 * sy);
      if (half > 60 * sx) { o.fillStyle = '#e8c877'; o.font = `800 ${Math.round(140 * sx)}px ${CIN}, Georgia`; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(side ? '5' : '2', X + half / 2, D.y + D.h / 2); } }
    o.restore();
  },
  book(o, W, H, card, k, tr) {
    const p = io(prog(tr, T0, 1.6)), edge = W * (1 - p); o.save(); o.globalAlpha = Math.min(1, k * 2); o.beginPath(); o.rect(edge, 0, W - edge, H); o.clip(); o.drawImage(card, 0, 0, W, H); o.restore();
    if (p < 1) { o.save(); o.globalAlpha = Math.min(1, k * 2); o.fillStyle = lin(o, edge - 60 * W / 720, 0, edge, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']]); o.fillRect(edge - 60 * W / 720, 0, 60 * W / 720, H); o.fillStyle = '#efe4c8'; o.fillRect(edge, 0, 26 * W / 720 * (1 - p), H); o.restore(); }
  },
};
export function enterEnding(style, o, W, H, card, k, tr) { const e = ENTER[style]; if (!e) return false; e(o, W, H, card, k, tr); return true; }
export const ENDING_STYLES = Object.keys(PAINT);

/* ---------- the message note inside each world (notes.js paintNote, 720×900) ----------
   The themed notes (plaid card) were the same in every style; a Pro style with its own ending writes its message on
   its own world's material instead. → the ink colours { ink, name, script }, or null (keep the theme note). */
const NOTE = {
  garland(x, w, h) {   // a kraft gift tag
    x.beginPath(); x.moveTo(120, 0); x.lineTo(w - 120, 0); x.lineTo(w, 110); x.lineTo(w, h); x.lineTo(0, h); x.lineTo(0, 110); x.closePath(); x.save(); x.clip();
    x.fillStyle = lin(x, 0, 0, w, h, [[0, '#d9b07a'], [.5, '#c79a5e'], [1, '#b0834a']]); x.fillRect(0, 0, w, h); speckle(x, 0, 0, w, h, 800, '#5a3a1a', 141); x.restore();
    x.strokeStyle = 'rgba(90,52,24,.5)'; x.lineWidth = 2; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(132, 18); x.lineTo(w - 132, 18); x.lineTo(w - 18, 118); x.lineTo(w - 18, h - 18); x.lineTo(18, h - 18); x.lineTo(18, 118); x.closePath(); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#f3e6c8'; x.beginPath(); x.arc(w / 2, 70, 26, 0, 7); x.fill(); x.fillStyle = '#1a1218'; x.beginPath(); x.arc(w / 2, 70, 12, 0, 7); x.fill();
    return { ink: '#3a220e', name: '#5a1e0c', script: '#8a1a1c' };
  },
  globe(x, w, h) {   // the engraved gold plaque
    x.fillStyle = lin(x, 0, 0, w, h, [[0, '#f8e3a0'], [.45, '#d4a94e'], [.6, '#f1d58a'], [1, '#b88a34']]); x.beginPath(); x.roundRect(0, 0, w, h, 22); x.fill();
    x.strokeStyle = 'rgba(90,60,20,.55)'; x.lineWidth = 4; x.beginPath(); x.roundRect(18, 18, w - 36, h - 36, 14); x.stroke(); x.strokeStyle = 'rgba(255,245,210,.6)'; x.lineWidth = 2; x.beginPath(); x.roundRect(24, 24, w - 48, h - 48, 12); x.stroke();
    [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]].forEach(([a, b]) => { x.fillStyle = rad(x, a - 2, b - 2, 1, 11, [[0, '#fff3c8'], [1, '#8a6224']]); x.beginPath(); x.arc(a, b, 11, 0, 7); x.fill(); });
    return { ink: '#3a280c', name: '#3e2a0c', script: '#4a300c' };
  },
  polaroid(x, w, h) {   // polaroid-white paper
    x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, w, h); x.fillStyle = rad(x, w / 2, h / 2, h * .3, h * .75, [[0, 'rgba(160,140,110,0)'], [1, 'rgba(160,140,110,.18)']]); x.fillRect(0, 0, w, h);
    return { ink: '#28305e', name: '#22306a', script: '#22306a' };
  },
  advent(x, w, h) {   // the paper behind the last door
    x.fillStyle = '#c9a24a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f4a2e'; x.fillRect(10, 10, w - 20, h - 20);
    x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#fbf3e0'], [1, '#efdfb9']]); x.fillRect(34, 34, w - 68, h - 68);
    return { ink: '#3a2a1c', name: '#9e1f1a', script: '#9e1f1a' };
  },
  book(x, w, h) {   // a parchment page
    x.fillStyle = '#f6efdd'; x.fillRect(0, 0, w, h); x.fillStyle = lin(x, 0, 0, 70, 0, [[0, 'rgba(90,60,30,.3)'], [1, 'rgba(90,60,30,0)']]); x.fillRect(0, 0, 70, h);
    x.fillStyle = rad(x, w / 2, h / 2, h * .3, h * .75, [[0, 'rgba(160,120,60,0)'], [1, 'rgba(160,120,60,.22)']]); x.fillRect(0, 0, w, h);
    return { ink: '#3a2a1c', name: '#9e1f1a', script: '#9e1f1a' };
  },
};
export function paintNoteBg(style, x, w, h) { const n = NOTE[style]; if (!n) return null; x.save(); const c = n(x, w, h); x.restore(); return c; }
