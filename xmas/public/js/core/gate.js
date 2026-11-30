// gate.js: the velvet envelope (ported from prototypes/full-prototype.html envSVG).
// One SVG builder for two uses:
//   - the recipient gate (DOM): "For {to}" + the sender's monogram are added as SVG <text> nodes (textContent)
//   - the GIF frames (js/sender/gif.js): the SAME envelope WITHOUT any text (fonts don't load in SVG-as-image);
//     gif.js draws the name, monogram and "tap the link below" on the canvas itself.
// Textures (velvet, tartan) are code-drawn for now; tex-* images can replace them later via the manifest.

const NS = 'http://www.w3.org/2000/svg';
const f1 = n => (+n).toFixed(1);

function sprig(x, y, ang, len, dark) {
  const c = Math.cos(ang), s = Math.sin(ang);
  let n = '';
  for (let i = 2; i < len; i += 4) {
    const px = x + c * i, py = y + s * i, l = Math.max(4, 9 - i / len * 5);
    n += `M${f1(px)} ${f1(py)} l${f1(Math.cos(ang + 0.7) * l)} ${f1(Math.sin(ang + 0.7) * l)}M${f1(px)} ${f1(py)} l${f1(Math.cos(ang - 0.7) * l)} ${f1(Math.sin(ang - 0.7) * l)}`;
  }
  return `<path d="M${x} ${y} l${f1(c * len)} ${f1(s * len)}" stroke="#5a3a1a" stroke-width="1.6"/><path d="${n}" stroke="${dark ? '#1d4a2a' : '#2f6a3a'}" stroke-width="1.5" stroke-linecap="round"/>`;
}
const berries = (x, y, u) => [[0, 0], [7, -4], [6, 5], [-6, 4]]
  .map(o => `<circle cx="${x + o[0]}" cy="${y + o[1]}" r="4.6" fill="url(#bry${u})"/><circle cx="${f1(x + o[0] - 1.4)}" cy="${f1(y + o[1] - 1.6)}" r="1.2" fill="#fff" opacity=".8"/>`).join('');
function sealPath(r) {
  let d = '';
  for (let i = 0; i <= 36; i++) {
    const a = i / 36 * 6.283, rr = r + (i % 2 ? 1.6 : -1.2) + Math.sin(i * 1.7) * 1.2;
    d += (i ? 'L' : 'M') + f1(Math.cos(a) * rr) + ' ' + f1(Math.sin(a) * rr);
  }
  return d + 'Z';
}
const sealBody = (u, r = 30) =>
  `<path d="${sealPath(r)}" fill="url(#gld${u})" stroke="#8a5a0a" stroke-width="1"/><circle r="${r * 0.72}" fill="none" stroke="#9a6a10" stroke-width="2" opacity=".7"/><circle r="${r * 0.72}" fill="none" stroke="#fff3c0" stroke-width=".8" opacity=".5" transform="translate(-.8 -.8)"/>`;

function defs(u) {
  return `<defs><pattern id="pl${u}" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="#7d1616"/><rect y="17" width="44" height="10" fill="#0f3a24" opacity=".85"/><rect x="17" width="10" height="44" fill="#0f3a24" opacity=".7"/><rect y="21.4" width="44" height="1.2" fill="#d4a640" opacity=".7"/><rect x="21.4" width="1.2" height="44" fill="#d4a640" opacity=".7"/><rect y="35" width="44" height="2" fill="#2a0606" opacity=".6"/><rect x="35" width="2" height="44" fill="#2a0606" opacity=".6"/><rect y="6" width="44" height="1" fill="#f0e6d0" opacity=".25"/></pattern>
<filter id="vel${u}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .28 0" result="g"/><feBlend in="SourceGraphic" in2="g" mode="soft-light" result="b"/><feComposite in="b" in2="SourceGraphic" operator="in"/></filter>
<linearGradient id="grn${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f7a4a"/><stop offset=".5" stop-color="#1a5232"/><stop offset="1" stop-color="#0c2e1a"/></linearGradient>
<linearGradient id="grn2${u}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a7044"/><stop offset=".5" stop-color="#174a2c"/><stop offset="1" stop-color="#0a2816"/></linearGradient>
<linearGradient id="rib${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a0606"/><stop offset=".3" stop-color="#b3191a"/><stop offset=".55" stop-color="#d9393a"/><stop offset=".8" stop-color="#8a0e0e"/><stop offset="1" stop-color="#4a0606"/></linearGradient>
<radialGradient id="gld${u}" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff4c2"/><stop offset=".35" stop-color="#ecc05a"/><stop offset=".75" stop-color="#b8861a"/><stop offset="1" stop-color="#7a5208"/></radialGradient>
<radialGradient id="bry${u}"><stop offset="0" stop-color="#ff5a4a"/><stop offset=".7" stop-color="#b3121a"/><stop offset="1" stop-color="#6a0a0a"/></radialGradient>
<clipPath id="hl${u}"><rect x="-40" y="-40" width="40" height="80"/></clipPath>
<clipPath id="hr${u}"><rect x="0" y="-40" width="40" height="80"/></clipPath></defs>`;
}

/** Envelope markup, 300×380 viewBox. No user text is ever put into this string. */
export function envelopeSVG(u) {
  const cx = 150, cy = 190;
  let sp = '';
  [[-2.6, 52], [-2.2, 46], [2.5, 50], [2.15, 44], [-0.5, 40], [0.55, 42], [-3.0, 38], [3.05, 36]].forEach((a, i) => { sp += sprig(cx, cy, a[0], a[1], i % 2); });
  return `<svg viewBox="0 0 300 380" xmlns="${NS}">${defs(u)}
<rect width="300" height="380" fill="url(#pl${u})"/>
<g class="flapL"><polygon points="0,0 150,190 0,380" fill="url(#grn${u})" filter="url(#vel${u})"/><polyline points="0,0 150,190 0,380" fill="none" stroke="#d9b45a" stroke-width="1.6"/></g>
<g class="flapR"><polygon points="300,0 150,190 300,380" fill="url(#grn2${u})" filter="url(#vel${u})"/><polyline points="300,0 150,190 300,380" fill="none" stroke="#d9b45a" stroke-width="1.6"/></g>
<g class="ribbon"><rect x="0" y="168" width="300" height="44" fill="url(#rib${u})" filter="url(#vel${u})"/><rect y="173" width="300" height="3" fill="#fff" opacity=".12"/>
<path d="M150 190 Q96 150 92 178 Q90 204 150 190Z" fill="url(#rib${u})"/><path d="M150 190 Q204 150 208 178 Q210 204 150 190Z" fill="url(#rib${u})"/><path d="M150 192 L118 250 L128 246 L132 258Z" fill="#8a0e0e"/><path d="M150 192 L182 250 L172 246 L168 258Z" fill="#8a0e0e"/>
<g fill="none">${sp}</g>${berries(116, 214, u)}${berries(186, 166, u)}${berries(194, 222, u)}</g>
<g class="seal" transform="translate(${cx} ${cy})"><g class="sealL" clip-path="url(#hl${u})">${sealBody(u)}</g><g class="sealR" clip-path="url(#hr${u})">${sealBody(u)}</g></g>
</svg>`;
}

/** Seal centre and radius in the 300×380 envelope (for drawing on top, e.g. the GIF monogram). */
export const SEAL = { x: 150, y: 190, r: 30 };

function svgText(attrs, text) {
  const t = document.createElementNS(NS, 'text');
  for (const k in attrs) t.setAttribute(k, attrs[k]);
  t.textContent = text;   // user text only ever via textContent
  return t;
}

let gateN = 0;

/**
 * Mount the velvet gate into `box` and wait for the tap.
 * Resolves when the opening animation has finished. onTap() runs synchronously inside the tap (audio unlock).
 */
export function mountGate(box, { to, from }, { onTap = null, onCrack = null } = {}) {
  const gsap = window.gsap;
  const u = `vg${++gateN}`;
  box.innerHTML = envelopeSVG(u);
  const svg = box.querySelector('svg');
  const initial = (String(from || '').trim().charAt(0) || '✦').toUpperCase();
  ['.sealL', '.sealR'].forEach(sel => svg.querySelector(sel).appendChild(
    svgText({ class: 'vg-mono', 'text-anchor': 'middle', y: '9' }, initial)));
  const name = svgText({ class: 'vg-name', x: '150', y: '336', 'text-anchor': 'middle' }, `For ${to}`);
  svg.appendChild(name);

  const q = s => svg.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const idle = reduced ? null : gsap.timeline({ repeat: -1, repeatDelay: 1.3, delay: 0.8 })
    .to(box, { rotation: -4, y: -5, duration: 0.12, ease: 'sine.inOut' })
    .to(box, { rotation: 4, y: -7, duration: 0.12, ease: 'sine.inOut' })
    .to(box, { rotation: -2, y: -2, duration: 0.1 })
    .to(box, { rotation: 0, y: 0, duration: 0.1 });

  return new Promise(resolve => {
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      if (onTap) onTap();
      if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) {}
      if (idle) idle.kill();
      gsap.set(box, { rotation: 0, y: 0 });
      const tl = gsap.timeline({ onComplete: resolve });
      tl.to(q('.seal'), { scale: 1.15, duration: 0.12, ease: 'power1.out', svgOrigin: '150 190' })
        .call(() => { if (onCrack) onCrack(); })
        .to(q('.sealL'), { x: -46, y: 70, rotation: -40, autoAlpha: 0, duration: 0.7, ease: 'power2.in', transformOrigin: '50% 50%' }, '>')
        .to(q('.sealR'), { x: 46, y: 70, rotation: 40, autoAlpha: 0, duration: 0.7, ease: 'power2.in', transformOrigin: '50% 50%' }, '<')
        .to(q('.ribbon'), { y: 260, rotation: 6, autoAlpha: 0, duration: 0.9, ease: 'power2.in', svgOrigin: '150 190' }, '<0.15')
        .to(name, { autoAlpha: 0, duration: 0.4 }, '<')
        .to(q('.flapL'), { x: -310, duration: 1.1, ease: 'power3.inOut' }, '<0.25')
        .to(q('.flapR'), { x: 310, duration: 1.1, ease: 'power3.inOut' }, '<')
        .to(box, { scale: 1.06, autoAlpha: 0, duration: 0.5, ease: 'power1.in' }, '>-0.2');
      if (reduced) tl.progress(1);
    };
    box.addEventListener('click', open);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}
