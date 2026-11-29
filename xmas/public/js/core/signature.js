// signature.js: "handwriting" reveals for SVG text (verse lines + signed name), as GSAP timelines.

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function el(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}

function textWidth(t, fallback) {
  try { return t.getComputedTextLength() || fallback; } catch (e) { return fallback; }
}

/** Write lines one after another, left to right, via a growing clip rect. */
export function writeLines(svg, lines, { x = 134, y0 = 24, gap = 30, pause = 0.16 } = {}) {
  const gsap = window.gsap;
  const tl = gsap.timeline();
  const defs = el('defs'); svg.appendChild(defs);
  const pre = `wl${++uid}_`;
  lines.forEach((line, i) => {
    const cp = el('clipPath', { id: pre + i });
    const r = el('rect', { x: 0, y: y0 + i * gap - gap + 4, height: gap + 6, width: 0 });
    cp.appendChild(r); defs.appendChild(cp);
    const t = el('text', { x, y: y0 + i * gap, 'text-anchor': 'middle', 'clip-path': `url(#${pre}${i})` });
    t.textContent = line; svg.appendChild(t);
    const w = textWidth(t, 260);
    r.setAttribute('x', x - w / 2 - 4);
    tl.to(r, { attr: { width: w + 8 }, duration: Math.max(0.7, w * 0.009), ease: 'none' }, i ? `+=${pause}` : 0);
  });
  return tl;
}

/** Sign a name in script, then draw the flourish underneath. */
export function signName(svg, name, { x = 120, y = 52, onScratch = null } = {}) {
  const gsap = window.gsap;
  svg.innerHTML = '';
  const id = `sg${++uid}`;
  const cp = el('clipPath', { id });
  const r = el('rect', { y: 0, height: 78, width: 0 });
  cp.appendChild(r);
  const defs = el('defs'); defs.appendChild(cp); svg.appendChild(defs);
  const t = el('text', { x, y, 'text-anchor': 'middle', 'clip-path': `url(#${id})` });
  t.textContent = name; svg.appendChild(t);
  let w = textWidth(t, 160);
  if (w > 220) { t.style.fontSize = (54 * 220 / w).toFixed(1) + 'px'; w = textWidth(t, 220); } // long names
  const x0 = x - w / 2;
  r.setAttribute('x', x0 - 6);

  const p = el('path', {
    d: `M${x0 - 8} 64 C ${x0 + w * 0.3} 76, ${x0 + w * 0.7} 54, ${x0 + w + 12} 62 S ${x0 + w + 26} 74, ${x0 + w - 4} 72`,
    fill: 'none', stroke: '#8e1b16', 'stroke-width': '1.5', 'stroke-linecap': 'round',
  });
  svg.appendChild(p);
  const L = p.getTotalLength();
  p.style.strokeDasharray = L; p.style.strokeDashoffset = L;

  let last = 0;
  const tl = gsap.timeline();
  tl.to(r, {
    attr: { width: w + 12 }, duration: Math.max(0.9, w * 0.009), ease: 'none',
    onUpdate: () => { const n = performance.now(); if (onScratch && n - last > 90) { last = n; onScratch(); } },
  });
  tl.to(p, { strokeDashoffset: 0, duration: 0.8, ease: 'power1.inOut' });
  return tl;
}
