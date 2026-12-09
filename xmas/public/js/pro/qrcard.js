// qrcard.js: the Family Pack's printable 5×7 inch QR card (PNG, 300 dpi = 1500 × 2100 px), one per name.
// The QR opens that name's card link. Drawn on a canvas on the phone (nothing is uploaded).
//
//   qrCardBlob({ to, from, link }) → Promise<Blob>      downloadQrCard({ to, from, link })

import { drawQR } from '../sender/qr.js';
import { cinzel, pinyon, cormorant, ui, loadFonts } from './fonts.js';

const W = 1500, H = 2100;   // 5 × 7 in at 300 dpi
const GOLD = '#b8862b', INK = '#3a1d10';

function fit(c, text, font, max, start) {
  let s = start;
  while (s > 20) { c.font = font(s); if (c.measureText(text).width <= max) break; s -= 4; }
  return s;
}

export async function qrCardBlob({ to, from, link }) {
  await loadFonts([to, from]);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  // paper + gold double border
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f6ead2');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = GOLD; c.lineWidth = 14; c.strokeRect(60, 60, W - 120, H - 120);
  c.lineWidth = 4; c.strokeRect(96, 96, W - 192, H - 192);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  // title + name
  c.fillStyle = GOLD; c.font = cinzel(54); c.fillText('A CHRISTMAS CARD FOR', W / 2, 300);
  c.fillStyle = INK; const ns = fit(c, to, cinzel, W - 360, 150); c.font = cinzel(ns); c.fillText(to, W / 2, 300 + 40 + ns);
  c.fillStyle = '#9b2c2c'; c.font = pinyon(150); c.fillText('Merry Christmas', W / 2, 760);
  // QR (white tile)
  const q = document.createElement('canvas'); drawQR(q, link, 12);
  const qs = 820, qx = (W - qs) / 2, qy = 850;
  c.fillStyle = '#fff'; c.fillRect(qx - 30, qy - 30, qs + 60, qs + 60);
  c.strokeStyle = GOLD; c.lineWidth = 6; c.strokeRect(qx - 30, qy - 30, qs + 60, qs + 60);
  c.imageSmoothingEnabled = false; c.drawImage(q, qx, qy, qs, qs); c.imageSmoothingEnabled = true;
  // instructions + from
  c.fillStyle = INK; c.font = ui(54, 700); c.fillText('Scan with your phone camera', W / 2, 1810);
  c.font = ui(40, 500); c.fillStyle = '#6b5440'; c.fillText('to open your card · sound on 🔊', W / 2, 1872);
  c.fillStyle = INK; const fs = fit(c, 'with love, ' + from, cormorant, W - 360, 72); c.font = cormorant(fs); c.fillText('with love, ' + from, W / 2, 1950);
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

const slug = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';

export async function downloadQrCard({ to, from, link }) {
  const blob = await qrCardBlob({ to, from, link });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `qr-card-${slug(to)}-5x7.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return blob;
}
