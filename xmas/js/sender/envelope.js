// envelope.js: the 1080×1080 share image: a sealed envelope with their name and a frosted peek of the window.

import { loadBg } from '../core/layers.js';

const S = 1080;
const UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function loadImage(src) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

function roundRect(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r);
  x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
}

/** Soft blur that works everywhere (no ctx.filter needed): shrink, then scale back up. */
function blurred(img, w, h) {
  const small = document.createElement('canvas'); small.width = 36; small.height = 45;
  const s = small.getContext('2d');
  const k = Math.max(36 / img.width, 45 / img.height);
  s.drawImage(img, (36 - img.width * k) / 2, (45 - img.height * k) / 2, img.width * k, img.height * k);
  const mid = document.createElement('canvas'); mid.width = w; mid.height = h;
  const m = mid.getContext('2d'); m.imageSmoothingQuality = 'high';
  m.drawImage(small, 0, 0, w, h);
  return mid;
}

export const OPEN_LABEL = { eve: 'DO NOT OPEN UNTIL CHRISTMAS EVE', morning: 'DO NOT OPEN UNTIL CHRISTMAS MORNING' };

/**
 * opts: { to, from, win, openKind: null | 'eve' | 'morning' }
 * Returns a canvas.
 */
export async function drawEnvelope({ to, from, win, openKind = null }) {
  try {
    await Promise.all(['130px "Pinyon Script"', '80px "Pinyon Script"', '600 30px Cinzel'].map(f => document.fonts.load(f)));
  } catch (e) {}
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d');

  // night background
  const bg = x.createRadialGradient(540, 300, 60, 540, 540, 820);
  bg.addColorStop(0, '#22345f'); bg.addColorStop(0.55, '#0e1834'); bg.addColorStop(1, '#060a16');
  x.fillStyle = bg; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    x.fillStyle = `rgba(255,255,255,${Math.random() * 0.55 + 0.15})`;
    x.beginPath(); x.arc(Math.random() * S, Math.random() * S, Math.random() * 2.2 + 0.4, 0, 7); x.fill();
  }

  x.textAlign = 'center';
  x.fillStyle = '#e8c877'; x.font = '600 30px Cinzel';
  if ('letterSpacing' in x) x.letterSpacing = '6px';
  x.fillText('✦ A CHRISTMAS WINDOW ✦', 540, 160);
  if ('letterSpacing' in x) x.letterSpacing = '0px';

  // envelope body
  const X = 70, Y = 230, W = 940, H = 650;
  x.save();
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 24;
  const paper = x.createLinearGradient(0, Y, 0, Y + H);
  paper.addColorStop(0, '#efe2c6'); paper.addColorStop(1, '#dcc8a2');
  x.fillStyle = paper; roundRect(x, X, Y, W, H, 18); x.fill();
  x.restore();
  // paper grain
  for (let i = 0; i < 2200; i++) {
    x.fillStyle = `rgba(120,90,40,${Math.random() * 0.07})`;
    x.fillRect(X + Math.random() * W, Y + Math.random() * H, 2, 2);
  }
  // lower flap seams
  x.strokeStyle = 'rgba(120,90,40,.22)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(X + 10, Y + H - 10); x.lineTo(540, Y + 380); x.lineTo(X + W - 10, Y + H - 10); x.stroke();
  // top flap
  const flap = x.createLinearGradient(0, Y, 0, Y + 330);
  flap.addColorStop(0, '#e3d1ad'); flap.addColorStop(1, '#cdb68c');
  x.save();
  x.shadowColor = 'rgba(60,40,10,.25)'; x.shadowBlur = 14; x.shadowOffsetY = 6;
  x.fillStyle = flap;
  x.beginPath(); x.moveTo(X, Y + 8); x.lineTo(X + W, Y + 8); x.lineTo(540, Y + 330); x.closePath(); x.fill();
  x.restore();

  // frosted peek window (bottom right)
  const PX = 770, PY = 600, PW = 190, PH = 236;
  x.fillStyle = '#4a2e1a'; x.fillRect(PX - 14, PY - 14, PW + 28, PH + 28);
  const src = await loadBg(win);
  const img = src && await loadImage(src);
  if (img) x.drawImage(blurred(img, PW, PH), PX, PY);
  else { x.fillStyle = '#1b2a55'; x.fillRect(PX, PY, PW, PH); }
  x.fillStyle = 'rgba(225,236,248,.42)'; x.fillRect(PX, PY, PW, PH);
  x.fillStyle = '#4a2e1a'; x.fillRect(PX + PW / 2 - 4, PY, 8, PH); x.fillRect(PX, PY + PH * 0.46 - 4, PW, 8);

  // postmark
  x.save();
  x.translate(880, 330); x.rotate(-0.24);
  x.strokeStyle = 'rgba(34,48,94,.5)'; x.lineWidth = 3;
  x.beginPath(); x.arc(0, 0, 64, 0, 7); x.stroke();
  x.fillStyle = 'rgba(34,48,94,.62)'; x.font = `800 15px ${UI_FONT}`;
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], d = new Date();
  x.fillText('BETHLEHEM', 0, -10); x.fillText('LANE', 0, 10); x.fillText(`${d.getDate()} ${MON[d.getMonth()]}`, 0, 30);
  x.restore();

  // their name
  x.textAlign = 'left';
  x.fillStyle = '#22305e'; x.font = '130px "Pinyon Script"';
  x.fillText(`For ${to}`, 120, 790, 600);
  if (openKind && OPEN_LABEL[openKind]) {
    x.fillStyle = '#7a5a2a'; x.font = `800 22px ${UI_FONT}`;
    if ('letterSpacing' in x) x.letterSpacing = '3px';
    x.fillText(OPEN_LABEL[openKind], 124, 846, 620);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
  }

  // wax seal with their initial
  const sx = 540, sy = Y + 330;
  x.save();
  x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 16; x.shadowOffsetY = 6;
  const wax = x.createRadialGradient(sx - 22, sy - 26, 8, sx, sy, 78);
  wax.addColorStop(0, '#c0392b'); wax.addColorStop(0.6, '#8e1b16'); wax.addColorStop(1, '#5e100c');
  x.fillStyle = wax; x.beginPath(); x.arc(sx, sy, 74, 0, 7); x.fill();
  x.restore();
  x.setLineDash([7, 7]); x.strokeStyle = 'rgba(255,210,190,.45)'; x.lineWidth = 3;
  x.beginPath(); x.arc(sx, sy, 56, 0, 7); x.stroke(); x.setLineDash([]);
  x.textAlign = 'center'; x.fillStyle = '#f3c9b8'; x.font = '84px "Pinyon Script"';
  x.fillText(from.charAt(0).toUpperCase(), sx, sy + 26);

  x.fillStyle = 'rgba(243,232,208,.5)'; x.font = `500 24px ${UI_FONT}`;
  x.fillText('vibequiz.online/xmas', 540, 990);
  return c;
}
