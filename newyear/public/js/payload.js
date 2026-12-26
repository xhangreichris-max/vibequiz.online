// payload.js: the New Year card lives in the link (no server), like /xmas: /newyear/c/#n1.<base64url JSON>
// { c: card id, w: 'one'|'all', to, fr, r: relation, n: message, p: photo id (Cloudinary, from /xmas upload.js),
//   m: reveal mode, mu: music, pl: photo layout full|arch|polaroid, pz: zoom 1–3, px/py: photo position -1…1,
//   pc: Polaroid caption }   The maker reads the same format as a draft (#d1.…) for "Send one back".
// Links made before the photo layouts (no pl) open with the Full photo layout.
import { MODE_IDS, MUSIC_IDS, RELATIONS } from './data.js';

export const MAX_NAME = 18, MAX_MSG = 160, MAX_CAP = 24;
export const LAYOUTS = ['full', 'arch', 'polaroid'];
const num = (v, a, b, d) => { const x = Number(v); return Number.isFinite(x) ? Math.round(Math.min(b, Math.max(a, x)) * 100) / 100 : d; };
const ID_RE = /^[a-z0-9-]{2,40}$/, PH_RE = /^[a-z0-9]{6,32}$/;
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

function b64e(str) {
  const b = new TextEncoder().encode(str);
  let s = ''; b.forEach(x => { s += String.fromCharCode(x); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64d(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); return new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0)));
}

/** the card as clean fields (everything checked, unknown ids fall back) */
export function normalize(o) {
  const all = o.who === 'all' || o.w === 'all';
  const r = {
    card: ID_RE.test(o.card || o.c || '') ? (o.card || o.c) : '',
    who: all ? 'all' : 'one',
    to: all ? '' : clean(o.to, MAX_NAME),
    from: clean(o.from ?? o.fr, MAX_NAME),
    rel: all ? 'Everyone' : (RELATIONS.includes(o.rel || o.r) ? (o.rel || o.r) : 'Friend'),
    note: clean(o.note ?? o.n, MAX_MSG),
    photo: PH_RE.test(o.photo || o.p || '') ? (o.photo || o.p) : '',
    mode: MODE_IDS.includes(o.mode || o.m) ? (o.mode || o.m) : 'ribbon',
    music: MUSIC_IDS.includes(o.music || o.mu) ? (o.music || o.mu) : 'auld',
    layout: LAYOUTS.includes(o.layout || o.pl) ? (o.layout || o.pl) : 'full',
    zoom: num(o.zoom ?? o.pz, 1, 3, 1), px: num(o.px, -1, 1, 0), py: num(o.py, -1, 1, 0),
    caption: clean(o.caption ?? o.pc, MAX_CAP),
  };
  if (r.layout !== 'polaroid') r.caption = '';
  if (all && r.mode === 'midnight') r.mode = 'ribbon';
  return r;
}

export function encode(c, kind = 'n1') {
  const n = normalize(c);
  const o = { c: n.card, w: n.who, fr: n.from, n: n.note, m: n.mode, mu: n.music };
  if (n.who === 'one') { o.to = n.to; o.r = n.rel; }
  if (n.photo) {
    o.p = n.photo; o.pl = n.layout;
    if (n.zoom !== 1) o.pz = n.zoom;
    if (n.px) o.px = n.px;
    if (n.py) o.py = n.py;
    if (n.caption) o.pc = n.caption;
  }
  return kind + '.' + b64e(JSON.stringify(o));
}

/** "#n1.…" (or "#d1.…" when kind='d1') → clean card, or null */
export function decode(hash, kind = 'n1') {
  try {
    const m = new RegExp(`^#?${kind}\\.([A-Za-z0-9_-]{8,1400})$`).exec(String(hash || '').trim());
    if (!m) return null;
    const o = JSON.parse(b64d(m[1]));
    return o && typeof o === 'object' ? normalize(o) : null;
  } catch (e) { return null; }
}

const ORIGIN = typeof location !== 'undefined' && /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) ? location.origin : 'https://vibequiz.online';
export const receiverUrl = c => new URL('/newyear/c/#' + encode(c), ORIGIN).href;
export const makerUrl = (c, kind = 'd1') => new URL('/newyear/make/' + (c ? '#' + encode(c, kind) : ''), ORIGIN).href;
