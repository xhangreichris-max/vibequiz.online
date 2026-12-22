// notes.js: everything painted on 2D canvases: the theme card cover (opening), the keepsake (closing),
// and the note planes that carry the message inside each 3D world (kraft tag, letter, page, ticket…).

import { prog, io, oc, hash } from './timeline.js';
import { CIN, COR, PIN, UI, words } from './fonts.js';
import { paintEnding, paintNoteBg } from './endings.js';

export function createNotes(F) {
  const { THREE, scene } = F, P = F.P || {};
  function mkNote(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    if (!THREE) return { c, t: { needsUpdate: false }, m: { visible: false } };   // 2D only (cover / keepsake without Three.js)
    const t = P.TX(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; m.renderOrder = 8; scene.add(m); return { c, t, m };
  }
  const NB = mkNote(720, 900), NA = mkNote(720, 360), BRD = mkNote(1024, 520);
  const COVC = document.createElement('canvas'); COVC.width = 720; COVC.height = 1280;
  const KEEPC = document.createElement('canvas'); KEEPC.width = 720; KEEPC.height = 1280;

  const fontOf = (f, sz, script) => f.latin ? (script ? `${sz}px ${PIN}` : `italic 600 ${sz}px ${COR}`) : `${f.wt} ${sz}px ${f.fam}`;
  function wrapWords(x, txt, maxW) {
    const wd = words(txt), sep = /\s/.test(txt) ? ' ' : '', lines = []; let cur = [];
    wd.forEach(w => { const tt = [...cur, w].join(sep); if (x.measureText(tt).width > maxW && cur.length) { lines.push(cur); cur = [w]; } else cur.push(w); });
    if (cur.length) lines.push(cur); return { lines, sep, total: wd.length };
  }
  function drawWords(x, txt, f, cx, cy, maxW, maxH, start, t, col, glow) {
    if (!txt) return; let fs = f.latin ? 46 : 36, L;
    for (; fs >= 18; fs -= 2) { x.font = fontOf(f, fs); L = wrapWords(x, txt, maxW); if (L.lines.length * fs * 1.3 <= maxH) break; }
    const lh = fs * 1.3, y0 = cy - (L.lines.length - 1) * lh / 2, spW = L.sep ? x.measureText(' ').width : 0; let wi = 0;
    x.fillStyle = col; x.textBaseline = 'middle'; if (glow) { x.shadowColor = glow; x.shadowBlur = 16; }
    L.lines.forEach((ln, li) => {
      const ws = ln.map(w => x.measureText(w).width), tot = ws.reduce((a, b) => a + b, 0) + spW * (ln.length - 1); let xx = f.rtl ? cx + tot / 2 : cx - tot / 2;
      ln.forEach((w, j) => { const p = prog(t, start + (wi / Math.max(1, L.total)) * 2.6, .5); wi++; const px = f.rtl ? xx - ws[j] : xx; if (p > 0) { x.save(); x.globalAlpha = oc(p); x.textAlign = 'left'; x.fillText(w, px, y0 + li * lh + (1 - oc(p)) * 10); x.restore(); } xx = f.rtl ? xx - ws[j] - spW : xx + ws[j] + spW; });
    });
    x.shadowBlur = 0;
  }
  function wipeText(x, txt, f, cx, cy, maxW, sz, p, col, script = true, glow) {
    x.save(); let fs = sz; x.font = fontOf(f, fs, script); while (x.measureText(txt).width > maxW && fs > 20) { fs -= 3; x.font = fontOf(f, fs, script); }
    const w = x.measureText(txt).width; x.beginPath(); x.rect(cx - w / 2 - 30, cy - fs, (w + 60) * io(p), fs * 2); x.clip();
    x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; if (glow) { x.shadowColor = glow; x.shadowBlur = 20; } x.fillText(txt, cx, cy); x.restore();
  }
  const PAL = { kraft: ['#c99c66', '#5a3418', '#8a1a1c'], tag: ['#f7efdc', '#8a1a1c', '#1f5a36'], card: ['#fbf6ea', '#3a2a1c', '#9e1f1a'], mirror: ['#1a1410', '#f0cf78', '#f0cf78'], letter: ['#f6eedb', '#3a2a1c', '#8a1a1c'], page: ['#f6efdd', '#3a2a1c', '#9e1f1a'], sky: [null, '#fff3dc', '#ffe3a3'] };
  const THEMED = { kraft: 1, tag: 1, card: 1, letter: 1, page: 1 };
  const th = () => F.TJ[F.theme], art = () => F.ART[F.theme];

  function themeBg(x, w, h, shape) {
    const A = art(), col = th().colors; x.save();
    if (shape === 'tag') { x.beginPath(); x.moveTo(120, 0); x.lineTo(w - 120, 0); x.lineTo(w, 110); x.lineTo(w, h); x.lineTo(0, h); x.lineTo(0, 110); x.closePath(); x.clip(); }
    const s2 = Math.max(w / A.bg.width, h / A.bg.height), bw = A.bg.width * s2, bh = A.bg.height * s2; x.drawImage(A.bg, (w - bw) / 2, (h - bh) / 2, bw, bh);
    const cw = w * .36, ch = cw * A.co.height / A.co.width; x.drawImage(A.co, -6, -6, cw, ch); x.save(); x.translate(w + 6, h + 6); x.rotate(Math.PI); x.drawImage(A.co, 0, 0, cw, ch); x.restore();
    x.strokeStyle = col.gold; x.globalAlpha = .8; x.lineWidth = 3; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 1; x.strokeRect(32, 32, w - 64, h - 64); x.globalAlpha = 1;
    if (shape === 'tag') { x.strokeStyle = col.gold; x.lineWidth = 4; x.beginPath(); x.arc(w / 2, 70, 22, 0, 7); x.stroke(); }
    x.restore();
  }
  function paintNote(kind, tr, t0) {
    const c = NB.c, x = c.getContext('2d'), w = c.width, h = c.height; let [bg, ink, acc] = PAL[kind]; const { to, from, msg } = F.txt();
    x.clearRect(0, 0, w, h); const themed = THEMED[kind]; let accN = acc, accS = acc;
    const own = themed && paintNoteBg(F.style, x, w, h);   // a Pro style writes on its own world's material (endings.js)
    if (own) { ink = own.ink; accN = own.name; accS = own.script; }
    else if (themed) {
      const col = th().colors; themeBg(x, w, h, (kind === 'kraft' || kind === 'tag') ? 'tag' : 'rect'); ink = col.msg; accN = col.name; accS = col.script;
      if (kind === 'letter') { x.fillStyle = col.name; x.beginPath(); x.arc(w / 2, h - 70, 36, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.arc(w / 2 - 8, h - 78, 14, 0, 7); x.fill(); }
    } else if (bg) {
      x.fillStyle = bg; x.fillRect(0, 0, w, h);
      if (kind === 'mirror') { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.05)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
      x.strokeStyle = acc; x.lineWidth = 4; x.strokeRect(24, 24, w - 48, h - 48); x.lineWidth = 1.5; x.strokeRect(36, 36, w - 72, h - 72);
    }
    if (kind === 'sky') { const g = x.createRadialGradient(w / 2, h * .5, 20, w / 2, h * .5, h * .55); g.addColorStop(0, 'rgba(8,6,14,.7)'); g.addColorStop(1, 'rgba(8,6,14,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    const top = kind === 'page' ? 'The End… of 2026' : null;
    if (top) { x.fillStyle = accN; x.font = `italic 600 40px ${COR}, Georgia`; x.textAlign = 'center'; x.fillText(top, w / 2, 120); }
    const glow = kind === 'sky' ? 'rgba(255,190,110,.9)' : kind === 'mirror' ? 'rgba(255,200,110,.6)' : null; const tagged = kind === 'kraft' || kind === 'tag';
    if (kind !== 'sky') wipeText(x, to, F.NF, w / 2, tagged ? 230 : top ? 215 : 190, w - 160, F.NF.latin ? 110 : 72, prog(tr, t0, 1.3), accN, true, glow);
    drawWords(x, msg, F.MF, w / 2, kind === 'sky' ? h * .42 : h * .55, w - 170, kind === 'sky' ? h * .6 : h * .4, t0 + 1.0, tr, ink, glow);
    wipeText(x, F.SF.latin ? '— love, ' + from : '— ' + from, F.SF, w / 2, h - (kind === 'letter' ? 150 : 115), w - 180, F.SF.latin ? 62 : 40, prog(tr, t0 + 4.2, 1.2), accS, true, glow);
    NB.t.needsUpdate = true;
  }
  function paintCover() {
    const x = COVC.getContext('2d'), col = th().colors, { to, from } = F.txt(), NF = F.NF; themeBg(x, 720, 1280, 'rect');
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col.kicker || col.gold; x.font = `700 26px ${CIN}, Georgia`; x.fillText('A CHRISTMAS FILM FOR', 360, 430);
    let fs = NF.latin ? 150 : 96; const nf = z => NF.latin ? `${z}px ${PIN}` : `${NF.wt} ${z}px ${NF.fam}`; x.font = nf(fs); while (x.measureText(to).width > 560 && fs > 40) { fs -= 6; x.font = nf(fs); }
    x.fillStyle = col.name; x.fillText(to, 360, 560);
    x.strokeStyle = col.gold; x.lineWidth = 2; x.beginPath(); x.moveTo(250, 660); x.lineTo(470, 660); x.stroke(); x.fillStyle = col.msg; x.font = `italic 600 34px ${COR}, Georgia`; x.fillText(`with love from ${from}`, 360, 715);
    x.fillStyle = col.merry; x.font = `800 40px ${CIN}, Georgia`; x.fillText('MERRY CHRISTMAS', 360, 860);
  }
  /* the keepsake (closing card, also the "Save card" picture): all the text sits on a panel in the middle, so the theme's
     art (stars and garlands at the top, trees and lanterns at the bottom, corner sprigs) never runs under it; every line
     is fitted to the panel (long names, long messages, long signatures) */
  const KP = { x: 64, y: 184, w: 592, h: 920 };
  const isLight = hex => { const n = parseInt(String(hex).slice(1), 16); return ((n >> 16 & 255) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) > 150; };
  function fitFont(x, txt, maxW, sz, min, mk) { x.font = mk(sz); while (x.measureText(txt).width > maxW && sz > min) { sz -= 2; x.font = mk(sz); } return sz; }
  function paintKeep() {
    const x = KEEPC.getContext('2d'), col = th().colors, { to, from, msg } = F.txt(), NF = F.NF, SF = F.SF;
    // each Pro style has its own ending card in its own world (endings.js); tree / dinner / naughty keep the theme card
    if (paintEnding(F.style, x, { to, from, msg, NF, MF: F.MF, SF, photo: F.PH && F.PH[0], drawWords, fitFont })) return;
    themeBg(x, 720, 1280, 'rect');
    const dark = isLight(col.msg), cx = 360, inner = KP.w - 72;
    x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 26; x.shadowOffsetY = 6; x.fillStyle = dark ? 'rgba(10,14,32,.84)' : 'rgba(252,248,238,.94)';
    x.beginPath(); x.roundRect(KP.x, KP.y, KP.w, KP.h, 26); x.fill(); x.restore();
    x.save(); x.strokeStyle = col.gold; x.globalAlpha = .75; x.lineWidth = 2; x.beginPath(); x.roundRect(KP.x + 10, KP.y + 10, KP.w - 20, KP.h - 20, 20); x.stroke(); x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col.merry; fitFont(x, 'MERRY CHRISTMAS', inner, 44, 24, z => `800 ${z}px ${CIN}, Georgia`); x.fillText('MERRY CHRISTMAS', cx, KP.y + 70);
    const im = F.PH[0];
    if (im) {
      const asp = im.width / im.height; let w = inner - 20, h = w / asp; if (h > 350) { h = 350; w = h * asp; } const X0 = cx - w / 2, Y0 = KP.y + 300 - h / 2;
      x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 24; x.shadowOffsetY = 10; const g = x.createLinearGradient(X0, Y0, X0 + w, Y0 + h); g.addColorStop(0, '#f6dc8c'); g.addColorStop(.5, '#b8892e'); g.addColorStop(1, '#f0d27a'); x.fillStyle = g; x.fillRect(X0 - 12, Y0 - 12, w + 24, h + 24); x.restore();
      x.fillStyle = '#fbf6ea'; x.fillRect(X0 - 5, Y0 - 5, w + 10, h + 10); x.drawImage(im, X0, Y0, w, h);
    }
    x.fillStyle = col.name; fitFont(x, to, inner, NF.latin ? 104 : 72, 30, z => (NF.latin ? `${z}px ${PIN}` : `${NF.wt} ${z}px ${NF.fam}`)); x.fillText(to, cx, KP.y + 562);
    drawWords(x, msg, F.MF, cx, KP.y + 700, inner, 160, -99, 0, col.msg);
    const sig = SF.latin ? '— love, ' + from : '— ' + from;
    x.fillStyle = col.script; fitFont(x, sig, inner, SF.latin ? 58 : 40, 22, z => (SF.latin ? `${z}px ${PIN}` : `${SF.wt} ${z}px ${SF.fam}`)); x.fillText(sig, cx, KP.y + 852);
  }
  function paintFrost(tr, t0) {
    const c = NA.c, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); const { to } = F.txt();
    x.save(); x.globalAlpha = .92; wipeText(x, to, F.NF, c.width / 2, c.height / 2, c.width - 60, F.NF.latin ? 190 : 110, prog(tr, t0, 2.2), 'rgba(240,248,255,.95)', true, 'rgba(200,225,255,.9)'); x.restore(); NA.t.needsUpdate = true;
  }
  function paintTicket(tr) {
    const c = NA.c, x = c.getContext('2d'), w = c.width, h = c.height; const { to: to0, from: from0 } = F.txt(), to = to0.toUpperCase(), from = from0.toUpperCase();
    x.fillStyle = '#f3e3b8'; x.fillRect(0, 0, w, h); x.fillStyle = '#8a1a1c'; x.fillRect(0, 0, w, 70); x.fillStyle = '#fff1cf'; x.font = `900 34px ${UI}`; x.textAlign = 'center'; x.fillText('NORTH POLE EXPRESS', w / 2, 48);
    x.fillStyle = '#3a2414'; x.font = '700 26px "Courier New", monospace'; x.textAlign = 'left'; x.fillText('ADMIT ONE · CHRISTMAS EVE', 40, 120); const cf = (txt, wt, sz) => { while (sz > 14) { x.font = `${wt} ${sz}px "Courier New", monospace`; if (x.measureText(txt).width <= w - 200) break; sz -= 2; } return txt; };
    x.fillText(cf('TO:   ' + to, 800, 44), 40, 190); x.fillText(cf('FROM: ' + from, 700, 28), 40, 245); x.font = '700 28px "Courier New", monospace'; x.fillText('SEAT: 25  CAR: ❤', 40, 300);
    x.setLineDash([10, 8]); x.strokeStyle = '#8a5a2a'; x.lineWidth = 3; x.beginPath(); x.moveTo(w - 150, 80); x.lineTo(w - 150, h - 10); x.stroke(); x.setLineDash([]);
    x.fillStyle = '#8a1a1c'; x.font = `900 40px ${UI}`; x.save(); x.translate(w - 75, h / 2 + 20); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillText('2026', 0, 0); x.restore();
    if (tr > 2.05) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(w - 150, 150, 22, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; }
    NA.t.needsUpdate = true;
  }
  function paintSign() {
    const c = NA.c, x = c.getContext('2d'), w = c.width, h = c.height; const { to } = F.txt();
    x.fillStyle = '#1f3a2a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e3bb5c'; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#f3e3b8'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = 96; const txt = (to + "'s Station").toUpperCase(); x.font = `900 ${fs}px ${UI}`; while (x.measureText(txt).width > w - 80 && fs > 30) { fs -= 4; x.font = `900 ${fs}px ${UI}`; }
    x.fillText(txt, w / 2, h / 2 - 20); x.font = `700 34px ${UI}`; x.fillStyle = '#e3bb5c'; x.fillText('★ PLATFORM 25 ★', w / 2, h - 70); NA.t.needsUpdate = true;
  }
  const FLAP = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'-❤';
  function paintBoard(tr, t0) {
    const c = BRD.c, x = c.getContext('2d'), w = c.width, h = c.height; x.fillStyle = '#101012'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a3a3e'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
    const { from, msg } = F.txt(), txt = (msg + '  — ' + from); const lat = /^[\x00-\x7F\s❤—’']*$/.test(txt);
    if (!lat) { x.save(); x.fillStyle = '#f3e3b8'; drawWords(x, txt, F.MF, w / 2, h / 2, w - 80, h - 60, t0, tr, '#f3e3b8'); x.restore(); BRD.t.needsUpdate = true; return; }
    const COLS = 24, ROWS = 6, cw = (w - 40) / COLS, ch = (h - 40) / ROWS; const up = txt.toUpperCase(); const lines = []; let cur = '';
    up.split(/\s+/).forEach(wd => { if ((cur + ' ' + wd).trim().length > COLS) { lines.push(cur.trim()); cur = wd; } else cur += ' ' + wd; }); lines.push(cur.trim());
    x.font = `800 ${Math.floor(ch * .62)}px "Courier New", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let r = 0; r < ROWS; r++) {
      const ln = (lines[r] || '').padStart(Math.floor((COLS + (lines[r] || '').length) / 2)).padEnd(COLS);
      for (let cc = 0; cc < COLS; cc++) {
        const X = 20 + cc * cw, Y = 20 + r * ch; x.fillStyle = '#1c1c20'; x.fillRect(X + 2, Y + 3, cw - 4, ch - 6); x.fillStyle = '#000'; x.fillRect(X + 2, Y + ch / 2 - 1, cw - 4, 2);
        const target = ln[cc] || ' ', st = t0 + (cc + r * COLS) * .012 + hash(cc + r * 31) * .4, settle = st + .9; let chr = target;
        if (tr < st) chr = ' '; else if (tr < settle) chr = FLAP[Math.floor(hash(Math.floor(tr * 22) + cc * 7 + r * 13) * FLAP.length)];
        x.fillStyle = tr >= settle ? '#f3e3b8' : '#c9c2a8'; x.fillText(chr, X + cw / 2, Y + ch / 2 + 2);
      }
    }
    BRD.t.needsUpdate = true;
  }
  function paintBanner(fam) {
    const c = NA.c, x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
    x.fillStyle = '#1f4a2e'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h - 60); x.lineTo(w / 2, h); x.lineTo(0, h - 60); x.closePath(); x.fill(); x.strokeStyle = '#e3bb5c'; x.lineWidth = 8; x.stroke();
    x.fillStyle = '#f3e3b8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 40px ${CIN}, Georgia`; x.fillText('MERRY CHRISTMAS', w / 2, 80); x.font = `italic 600 38px ${COR}, Georgia`; x.fillText('from', w / 2, 140);
    let fs = 86; const t2 = `the ${fam} Family`; x.font = `${fs}px ${PIN}, cursive`; while (x.measureText(t2).width > w - 60 && fs > 30) { fs -= 4; x.font = `${fs}px ${PIN}, cursive`; }
    x.fillStyle = '#ffe08a'; x.fillText(t2, w / 2, 215); NA.t.needsUpdate = true;
  }
  /** Show a note plane at pos, size sx × sy, facing the camera (or quat). */
  function showNote(note, pos, sx, sy, quat) { note.m.visible = true; note.m.position.copy(pos); note.m.scale.set(sx, sy, 1); if (quat) note.m.quaternion.copy(quat); else note.m.quaternion.copy(F.cam.quaternion); }
  function hide() { NB.m.visible = false; NA.m.visible = false; BRD.m.visible = false; }

  return { NB, NA, BRD, COVC, KEEPC, paintNote, paintCover, paintKeep, paintFrost, paintTicket, paintSign, paintBoard, paintBanner, drawWords, wipeText, showNote, hide };
}
