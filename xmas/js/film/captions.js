// captions.js: the one-line memory caption under each photo, written word by word (spring pop) while
// the camera passes it, with the last word highlighted in the style's colour. Any script; RTL aware.

import { W, H, cl, lerp, prog, io, spring, memPlan, TKs } from './timeline.js';
import { COR, words } from './fonts.js';
import { kitOf } from './mg/kits.js';

export function createCaptions(F) {
  const o = F.o;
  return function memories(tr) {
    if (tr < 6.6 || tr > 18.9) return; const fade = 1 - prog(tr, 18.4, .4), n = F.PRINTS.length, plan = memPlan(F.style, n), TK = TKs(F.style, n);
    F.PRINTS.forEach((p, idx) => {
      const m = F.MEM[idx]; if (!m || !m.text) return;
      /* on screen while its photo is held: in on arrival, out when the move to the next photo starts */
      const tIn = TK[idx] - .1, tOut = 6.7 + 11.9 * plan.he[idx] + .05, a = prog(tr, tIn, .25) * (1 - prog(tr, tOut, .2)) * fade; if (a <= 0) return;
      o.save(); const y = H * .835; const g = o.createLinearGradient(0, y - 110, 0, y + 110); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${.66 * a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, y - 110, W, 220);
      const wd = words(m.text), sep = /\s/.test(m.text) ? ' ' : ''; let fs = m.f.latin ? 54 : 40; const font = z => m.f.latin ? `italic 600 ${z}px ${COR}` : `${m.f.wt} ${z}px ${m.f.fam}`; o.font = font(fs);
      while (o.measureText(m.text).width > 1180 && fs > 26) { fs -= 2; o.font = font(fs); }
      const lines = []; let cur = []; wd.forEach(w => { const tt = [...cur, w].join(sep); if (o.measureText(tt).width > 620 && cur.length) { lines.push(cur); cur = [w]; } else cur.push(w); }); if (cur.length) lines.push(cur);
      const lh = fs * 1.25, spW = sep ? o.measureText(' ').width : 0, rev = cl((tr - TK[idx]) / .9); let wi = 0; o.textBaseline = 'middle'; o.fillStyle = '#fff3dc'; o.shadowColor = 'rgba(255,180,90,.85)'; o.shadowBlur = 18;
      lines.forEach((ln, li) => {
        const ws = ln.map(w => o.measureText(w).width), tot = ws.reduce((a2, b) => a2 + b, 0) + spW * (ln.length - 1); let xx = m.f.rtl ? W / 2 + tot / 2 : W / 2 - tot / 2;
        ln.forEach((w, j) => {
          const wa = cl(rev * wd.length * 1.2 - wi); wi++; const last = wi === wd.length; const px = m.f.rtl ? xx - ws[j] : xx, yy = y - (lines.length - 1) * lh / 2 + li * lh;
          if (wa > 0) {
            if (last && wa >= 1) { const mk = io(cl((rev * wd.length * 1.2 - wd.length) / 1.5)); o.save(); o.shadowBlur = 0; o.globalAlpha = a * .55; o.fillStyle = kitOf(F.style).hl; o.beginPath(); o.roundRect(px - 6, yy + fs * .05, (ws[j] + 12) * mk, fs * .42, 6); o.fill(); o.restore(); }
            o.globalAlpha = a * cl(wa * 2); o.textAlign = 'left'; const sc = lerp(1.6, 1, spring(wa)); o.save(); o.translate(px + ws[j] / 2, yy); o.scale(sc, sc); const ty = (1 - wa) * 14;
            o.save(); o.shadowColor = 'rgba(0,0,0,.9)'; o.shadowBlur = 8; o.shadowOffsetY = 3; o.fillText(w, -ws[j] / 2, ty); o.restore();   // dark shadow first: readable on bright stars and photos
            o.fillText(w, -ws[j] / 2, ty); o.restore();
          }
          xx = m.f.rtl ? xx - ws[j] - spW : xx + ws[j] + spW;
        });
      });
      o.restore();
    });
  };
}
