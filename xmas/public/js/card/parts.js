// parts.js: SVG placeholder layers for the card (ported from prototypes/full-prototype.html).
// Ribbons, florals and seals are drawn in code until real WebP art exists (then swap via the manifest).
// These functions only return markup built from numbers/colours, never user text.

const f1 = n => (+n).toFixed(1);

export function defs(u, p) {
  const [r0, r1, r2] = p.rib;
  return `<defs>
<linearGradient id="rv${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${r0}"/><stop offset=".3" stop-color="${r1}"/><stop offset=".55" stop-color="${r2}"/><stop offset=".8" stop-color="${r1}"/><stop offset="1" stop-color="${r0}"/></linearGradient>
<linearGradient id="rh${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r0}"/><stop offset=".3" stop-color="${r1}"/><stop offset=".55" stop-color="${r2}"/><stop offset=".8" stop-color="${r1}"/><stop offset="1" stop-color="${r0}"/></linearGradient>
<filter id="vel${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .28 0" result="g"/><feBlend in="SourceGraphic" in2="g" mode="soft-light" result="b"/><feComposite in="b" in2="SourceGraphic" operator="in"/></filter>
<pattern id="tt${u}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${r1}"/><rect y="8.5" width="22" height="5" fill="${p.leaf}" opacity=".85"/><rect x="8.5" width="5" height="22" fill="${p.leaf}" opacity=".7"/><rect y="10.7" width="22" height=".7" fill="${p.accent2}" opacity=".7"/><rect x="10.7" width=".7" height="22" fill="${p.accent2}" opacity=".7"/><rect y="17.5" width="22" height="1" fill="#000" opacity=".25"/></pattern>
<pattern id="bp${u}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#b89668"/><path d="M0 1.5h6M0 4.5h6" stroke="#8a6a40" stroke-width=".9" opacity=".7"/><path d="M1.5 0v6M4.5 0v6" stroke="#d8bc8c" stroke-width=".7" opacity=".6"/></pattern>
<radialGradient id="gd${u}" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff4c2"/><stop offset=".35" stop-color="#ecc05a"/><stop offset=".75" stop-color="#b8861a"/><stop offset="1" stop-color="#7a5208"/></radialGradient>
<radialGradient id="br${u}"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".35" stop-color="${p.berry}"/><stop offset="1" stop-color="${p.berry}" stop-opacity=".85"/></radialGradient>
<radialGradient id="bb${u}" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".25" stop-color="${p.bauble}"/><stop offset="1" stop-color="${p.bauble}" stop-opacity=".9"/></radialGradient>
</defs>`;
}

// ---------- ribbons ----------
/** A ribbon band filling its SVG box. orient 'v' (side strip) or 'h' (across). */
export function ribbonSVG(kind, orient, p, u) {
  const v = orient === 'v';
  const W = v ? 40 : 400, H = v ? 400 : 40;
  const grad = v ? `url(#rv${u})` : `url(#rh${u})`;
  let fill = grad, extra = '', filter = '';
  if (kind === 'velvet') filter = ` filter="url(#vel${u})"`;
  if (kind === 'satin') extra = v
    ? `<rect x="11" width="3" height="${H}" fill="#fff" opacity=".35"/><rect x="26" width="1.5" height="${H}" fill="#fff" opacity=".2"/>`
    : `<rect y="11" width="${W}" height="3" fill="#fff" opacity=".35"/><rect y="26" width="${W}" height="1.5" fill="#fff" opacity=".2"/>`;
  if (kind === 'tartan') fill = `url(#tt${u})`;
  if (kind === 'burlap') {
    fill = `url(#bp${u})`;
    extra = v
      ? `<path d="M8 0 V${H} M32 0 V${H}" stroke="#e8dcc0" stroke-width="1.6" stroke-dasharray="6 4" opacity=".9"/>`
      : `<path d="M0 8 H${W} M0 32 H${W}" stroke="#e8dcc0" stroke-width="1.6" stroke-dasharray="6 4" opacity=".9"/>`;
  }
  const edge = v
    ? `<rect width="1.5" height="${H}" fill="#000" opacity=".25"/><rect x="${W - 1.5}" width="1.5" height="${H}" fill="#000" opacity=".25"/>`
    : `<rect width="${W}" height="1.5" fill="#000" opacity=".25"/><rect y="${H - 1.5}" width="${W}" height="1.5" fill="#000" opacity=".25"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${defs(u, p)}<rect width="${W}" height="${H}" fill="${fill}"${filter}/>${extra}${edge}</svg>`;
}

/** A bow (loops + tails), 120×80 box, centred knot at (60,30). */
export function bowSVG(kind, p, u) {
  const fill = kind === 'tartan' ? `url(#tt${u})` : kind === 'burlap' ? `url(#bp${u})` : `url(#rh${u})`;
  const filter = kind === 'velvet' ? ` filter="url(#vel${u})"` : '';
  return `<svg viewBox="0 0 120 80" aria-hidden="true">${defs(u, p)}
<path d="M60 30 Q18 2 12 24 Q8 48 60 30Z" fill="${fill}"${filter} stroke="${p.rib[0]}" stroke-width=".8"/>
<path d="M60 30 Q102 2 108 24 Q112 48 60 30Z" fill="${fill}"${filter} stroke="${p.rib[0]}" stroke-width=".8"/>
<path d="M58 32 L36 76 L45 71 L49 79Z" fill="${p.rib[0]}"/><path d="M62 32 L84 76 L75 71 L71 79Z" fill="${p.rib[0]}"/>
<ellipse cx="60" cy="30" rx="8" ry="7" fill="${fill}"${filter} stroke="${p.rib[0]}" stroke-width=".8"/></svg>`;
}

// ---------- florals ----------
function sprig(x, y, ang, len, col) {
  const c = Math.cos(ang), s = Math.sin(ang);
  let n = '';
  for (let i = 2; i < len; i += 4) {
    const px = x + c * i, py = y + s * i, l = Math.max(4, 9 - i / len * 5);
    n += `M${f1(px)} ${f1(py)} l${f1(Math.cos(ang + 0.7) * l)} ${f1(Math.sin(ang + 0.7) * l)}M${f1(px)} ${f1(py)} l${f1(Math.cos(ang - 0.7) * l)} ${f1(Math.sin(ang - 0.7) * l)}`;
  }
  return `<path d="M${f1(x)} ${f1(y)} l${f1(c * len)} ${f1(s * len)}" stroke="#5a3a1a" stroke-width="1.6"/><path d="${n}" stroke="${col}" stroke-width="1.5" stroke-linecap="round"/>`;
}
function cedar(x, y, ang, len, col) {
  const c = Math.cos(ang), s = Math.sin(ang);
  let n = '';
  for (let i = 3; i < len; i += 5) {
    const px = x + c * i, py = y + s * i, l = 7 - i / len * 3;
    n += `<ellipse cx="${f1(px + Math.cos(ang + 1.2) * l / 2)}" cy="${f1(py + Math.sin(ang + 1.2) * l / 2)}" rx="${f1(l / 2)}" ry="1.6" transform="rotate(${f1((ang + 1.2) * 57.3)} ${f1(px + Math.cos(ang + 1.2) * l / 2)} ${f1(py + Math.sin(ang + 1.2) * l / 2)})" fill="${col}"/>`;
    n += `<ellipse cx="${f1(px + Math.cos(ang - 1.2) * l / 2)}" cy="${f1(py + Math.sin(ang - 1.2) * l / 2)}" rx="${f1(l / 2)}" ry="1.6" transform="rotate(${f1((ang - 1.2) * 57.3)} ${f1(px + Math.cos(ang - 1.2) * l / 2)} ${f1(py + Math.sin(ang - 1.2) * l / 2)})" fill="${col}"/>`;
  }
  return `<path d="M${f1(x)} ${f1(y)} l${f1(c * len)} ${f1(s * len)}" stroke="#5a3a1a" stroke-width="1.3"/>${n}`;
}
const berries = (x, y, u, n = 4) => [[0, 0], [7, -4], [6, 5], [-6, 4], [-2, -7]].slice(0, n)
  .map(o => `<circle cx="${f1(x + o[0])}" cy="${f1(y + o[1])}" r="4.4" fill="url(#br${u})"/>`).join('');
const holly = (x, y, ang, col) =>
  `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})" d="M0 0 C4 -3 6 -2 9 -5 C9 -1 12 0 15 -2 C14 2 17 3 20 2 C17 6 13 6 10 8 C10 5 6 5 4 7 C4 4 1 3 0 0Z" fill="${col}" stroke="#0a2414" stroke-width=".6"/>`;
const bauble = (x, y, r, u) =>
  `<line x1="${f1(x)}" y1="${f1(y - r - 8)}" x2="${f1(x)}" y2="${f1(y - r)}" stroke="#8a6a2a" stroke-width=".8"/><rect x="${f1(x - 2.5)}" y="${f1(y - r - 3)}" width="5" height="4" rx="1" fill="#c9a24a"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="url(#bb${u})"/>`;
const cone = (x, y, ang) => {
  let s = `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"><ellipse rx="5.5" ry="9" fill="#6a4020"/>`;
  for (let i = -6; i <= 6; i += 3) s += `<path d="M-5 ${i} Q0 ${i + 2.2} 5 ${i}" stroke="#3a2210" stroke-width=".9" fill="none"/>`;
  return s + '</g>';
};
const mistleLeaf = (x, y, ang) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="9" ry="3.6" transform="rotate(${f1(ang)} ${f1(x)} ${f1(y)})" fill="#8fae6a" stroke="#5e7a40" stroke-width=".5"/>`;
const pearl = (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.6" fill="#fbf8ee" stroke="#d8d2c0" stroke-width=".4"/>`;
const poinsettia = (x, y, s, berry) => {
  let h = `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s})">`;
  for (let i = 0; i < 6; i++) h += `<path transform="rotate(${i * 60})" d="M0 0 C4 -4 4 -12 0 -18 C-4 -12 -4 -4 0 0Z" fill="${berry}" stroke="#6a0a10" stroke-width=".5"/>`;
  for (let i = 0; i < 6; i++) h += `<path transform="rotate(${i * 60 + 30})" d="M0 0 C3 -3 3 -8 0 -12 C-3 -8 -3 -3 0 0Z" fill="${berry}" opacity=".85"/>`;
  return h + '<circle r="2.6" fill="#e8c040"/><circle cx="2" cy="1" r="1.2" fill="#c09020"/></g>';
};

/** A cluster of greenery around (0,0), in a 200×200 viewBox centred on (100,100). */
export function cluster(kind, p, u, spread = 1) {
  const cx = 100, cy = 100, L = 52 * spread;
  let h = '';
  const angs = [-2.6, -2.2, 2.5, 2.15, -0.5, 0.55, -3.0, 3.05];
  if (kind === 'pine-berries' || kind === 'baubles' || kind === 'poinsettia') {
    angs.forEach((a, i) => { h += sprig(cx, cy, a, L - (i % 3) * 6, i % 2 ? p.leaf : '#2f6a3a'); });
  } else if (kind === 'cedar-cones' || kind === 'mistletoe') {
    angs.forEach((a, i) => { h += cedar(cx, cy, a, L - (i % 3) * 6, i % 2 ? p.leaf : '#3f6a4a'); });
  } else if (kind === 'holly') {
    [-160, -30, 20, 150, 200, -80, 95].forEach((a, i) => { h += holly(cx, cy, a, i % 2 ? '#1d5a32' : '#2a6e40'); });
  }
  if (kind === 'pine-berries') h += berries(cx - 18, cy + 14, u) + berries(cx + 22, cy - 12, u) + berries(cx + 14, cy + 20, u, 3);
  if (kind === 'holly') h += berries(cx, cy, u, 5);
  if (kind === 'baubles') h += bauble(cx - 20, cy + 22, 9, u) + bauble(cx + 22, cy + 16, 7.5, u) + bauble(cx + 2, cy + 30, 6, u);
  if (kind === 'cedar-cones') h += cone(cx - 14, cy + 16, -20) + cone(cx + 16, cy + 12, 25);
  if (kind === 'mistletoe') {
    [[-14, 8, 30], [10, 10, -30], [-4, -14, 80], [18, -8, -60], [-22, -6, 10]].forEach(([dx, dy, a]) => { h += mistleLeaf(cx + dx, cy + dy, a); });
    h += pearl(cx - 3, cy + 3) + pearl(cx + 3, cy + 1) + pearl(cx, cy - 3) + pearl(cx + 6, cy + 6);
  }
  if (kind === 'poinsettia') h += poinsettia(cx, cy, 1.25 * spread, p.berry) + berries(cx + 26, cy + 18, u, 3);
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${defs(u, p)}<g fill="none">${h}</g></svg>`;
}

/** A garland across the top, 400×90 viewBox, with greenery along a sagging rope. */
export function garland(kind, p, u) {
  let h = '';
  const pts = 9;
  for (let i = 0; i < pts; i++) {
    const t = i / (pts - 1), x = 10 + t * 380, y = 14 + Math.sin(t * Math.PI) * 30;
    const col = i % 2 ? p.leaf : '#2f6a3a';
    if (kind === 'holly') { h += holly(x - 10, y, -20 + (i % 3) * 25, col) + holly(x, y + 4, 160 - (i % 2) * 30, col); }
    else if (kind === 'cedar-cones' || kind === 'mistletoe') { h += cedar(x, y, 0.4 + (i % 2) * 2.2, 30, col) + cedar(x, y, 2.6, 26, col); }
    else { h += sprig(x, y, 0.5 + (i % 2) * 2.1, 30, col) + sprig(x, y, 2.7 - (i % 2) * 0.4, 26, col) + sprig(x, y, -0.6, 18, col); }
    if (i % 2 === 0) {
      if (kind === 'baubles') h += bauble(x, y + 22, 7, u);
      else if (kind === 'poinsettia') h += poinsettia(x, y + 6, 0.75, p.berry);
      else if (kind === 'cedar-cones') h += cone(x, y + 14, (i % 4) * 15 - 10);
      else if (kind === 'mistletoe') h += pearl(x - 3, y + 6) + pearl(x + 3, y + 7) + pearl(x, y + 2);
      else h += berries(x, y + 8, u, kind === 'holly' ? 4 : 3);
    }
  }
  return `<svg viewBox="0 0 400 90" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${defs(u, p)}<g fill="none">${h}</g></svg>`;
}

// ---------- seal ----------
function sealPath(r) {
  let d = '';
  for (let i = 0; i <= 36; i++) {
    const a = i / 36 * 6.283, rr = r + (i % 2 ? 1.6 : -1.2) + Math.sin(i * 1.7) * 1.2;
    d += (i ? 'L' : 'M') + f1(Math.cos(a) * rr) + ' ' + f1(Math.sin(a) * rr);
  }
  return d + 'Z';
}
const EMBLEM = {
  tree: r => `<g fill="#a8741a"><polygon points="0,${-r * .55} ${r * .3},${-r * .12} ${-r * .3},${-r * .12}"/><polygon points="0,${-r * .32} ${r * .4},${r * .14} ${-r * .4},${r * .14}"/><polygon points="0,${-r * .08} ${r * .5},${r * .42} ${-r * .5},${r * .42}"/><rect x="${-r * .07}" y="${r * .42}" width="${r * .14}" height="${r * .14}"/></g>`,
  star: r => { let d = ''; for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .22 : r * .52, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + f1(Math.cos(a) * rr) + ' ' + f1(Math.sin(a) * rr); } return `<path d="${d}Z" fill="#a8741a"/>`; },
  dove: r => `<path transform="scale(${f1(r / 30)})" d="M-16 4 C-8 -2 0 -4 6 -10 C8 -6 10 -4 16 -4 C12 0 10 2 10 6 C6 10 -2 10 -8 8 L-14 14 L-12 7 C-14 7 -16 6 -16 4Z M6 -10 C6 -14 10 -16 13 -14 C11 -13 10 -11 10 -9Z" fill="#a8741a"/>`,
  bell: r => `<g transform="scale(${f1(r / 30)})" fill="#a8741a"><path d="M-12 8 C-12 -4 -8 -14 0 -14 C8 -14 12 -4 12 8 L15 11 H-15Z"/><circle cy="14" r="3"/><rect x="-1.5" y="-18" width="3" height="5"/></g>`,
  candle: r => `<g transform="scale(${f1(r / 30)})"><rect x="-5" y="-6" width="10" height="20" rx="1" fill="#a8741a"/><path d="M0 -18 C4 -13 3 -9 0 -8 C-3 -9 -4 -13 0 -18Z" fill="#7a4a08"/><rect x="-10" y="14" width="20" height="3" fill="#a8741a"/></g>`,
  holly: r => `<g transform="scale(${f1(r / 30)})">${holly(-2, 2, -150, '#a8741a')}${holly(2, 2, -30, '#a8741a')}<circle cx="-3" cy="0" r="3.2" fill="#7a4a08"/><circle cx="3" cy="-1" r="3.2" fill="#7a4a08"/><circle cx="0" cy="4" r="3.2" fill="#7a4a08"/></g>`,
  cross: r => `<g fill="#a8741a"><rect x="${-r * .09}" y="${-r * .5}" width="${r * .18}" height="${r}"/><rect x="${-r * .34}" y="${-r * .24}" width="${r * .68}" height="${r * .18}"/></g>`,
  monogram: () => '', // the letter is added as a <text> node by render.js (textContent, never innerHTML)
};

/** Gold wax seal, 100×100 viewBox centred on (50,50). */
export function sealSVG(kind, p, u) {
  const r = 34;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${defs(u, p)}<g transform="translate(50 50)">
<path d="${sealPath(r)}" fill="url(#gd${u})" stroke="#8a5a0a" stroke-width="1"/>
<circle r="${r * .72}" fill="none" stroke="#9a6a10" stroke-width="2" opacity=".7"/>
<circle r="${r * .72}" fill="none" stroke="#fff3c0" stroke-width=".8" opacity=".5" transform="translate(-.8 -.8)"/>
${(EMBLEM[kind] || EMBLEM.star)(r)}</g></svg>`;
}
