// codec.js: Family Express links, /xmas/family/ride/#fx1.<base64url(deflate-raw(JSON))>
//   { f: family name, r: from, p: [[name, role, line, photoId] × 2–6], x?: [name, line, photoId] (+1 seat),
//     fp?: family photo id, m?: [[photoId, caption] × ≤4], l: letter text | 0 (= LETTER_1), s: ride id (the Family
//     Pack card it uses) }
// "#fx0.<base64url(JSON)>" is the same without compression (a browser without CompressionStream). The part after "#"
// never reaches a server. Old links of the other products (#e1/#e2/#f1/#p3/v1/v2) are untouched (other pages).
import { LIMITS, MIN_PAX, MAX_PAX, LETTER_1 } from './config.js';

const ID_RE = /^[a-z0-9]{6,32}$/;
const txt = (s, n) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim();
const pid = v => (typeof v === 'string' && ID_RE.test(v) ? v : '');

const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
/** bytes through a (De)CompressionStream, driven directly (no Blob / Response: a stalled blob read must never hold up a
 *  link); gives up after 3 s (→ the caller's fallback: an uncompressed fx0 link, or our own inflate). */
async function pipe(bytes, Stream) {
  const run = (async () => {
    const cs = new Stream('deflate-raw'), w = cs.writable.getWriter(), r = cs.readable.getReader(), out = [];
    w.write(bytes).catch(() => {}); w.close().catch(() => {});
    for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); }
    const all = new Uint8Array(out.reduce((n, c) => n + c.length, 0)); let k = 0; for (const c of out) { all.set(c, k); k += c.length; }
    return all;
  })();
  return Promise.race([run, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))]);
}

/** The data a link carries, cleaned (the maker's state → this). */
export function linkData(c) {
  const o = { f: txt(c.fam, LIMITS.fam), r: txt(c.from, LIMITS.from),
    p: (c.m || []).slice(0, MAX_PAX).map(m => [txt(m.n, LIMITS.name), txt(m.role, LIMITS.role), txt(m.line, LIMITS.line), pid(m.photo)]).filter(p => p[0]),
    l: txt(c.letter, LIMITS.letter) === txt(LETTER_1, LIMITS.letter) || !txt(c.letter, LIMITS.letter) ? 0 : txt(c.letter, LIMITS.letter), s: (Number(c.s) >>> 0) };
  if (c.x && txt(c.x.n, LIMITS.xName)) o.x = [txt(c.x.n, LIMITS.xName), txt(c.x.line, LIMITS.line), pid(c.x.photo)];
  if (pid(c.famPhoto)) o.fp = pid(c.famPhoto);
  const m = (c.mem || []).slice(0, LIMITS.mem).map(x => [pid(x.photo), txt(x.cap, LIMITS.cap)]).filter(x => x[0]);
  if (m.length) o.m = m;
  return o;
}

/** card (maker state) → "fx1.…" (or "fx0.…" without CompressionStream) */
export async function encodeFamily(card) {
  const json = new TextEncoder().encode(JSON.stringify(linkData(card)));
  if (typeof CompressionStream === 'function') { try { return 'fx1.' + b64(await pipe(json, CompressionStream)); } catch (e) { /* below */ } }
  return 'fx0.' + b64(json);
}

/** "#fx1.…" / "#fx0.…" → { fam, from, m: [{n, role, line, photo}], x, famPhoto, mem: [{photo, cap}], letter, s } or null.
 *  Photos are Cloudinary ids ('' = none). 2–6 passengers, all text cleaned. */
export async function decodeFamily(hash) {
  try {
    const mm = /^(fx[01])\.([A-Za-z0-9_-]{8,8000})$/.exec(String(hash || '').replace(/^#/, '').trim());
    if (!mm) return null;
    let bytes = unb64(mm[2]);
    if (mm[1] === 'fx1') bytes = typeof DecompressionStream === 'function' ? await pipe(bytes, DecompressionStream).catch(() => inflateRaw(bytes)) : inflateRaw(bytes);
    return readFamily(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), pid);
  } catch (e) { return null; }
}

/** The link's data object → the family (text cleaned and limited as for a link). photo(v) turns a photo field into what
 *  the ride uses ('' = none): pid (Cloudinary ids) for links, or the maker's local preview photos (readPreview). */
export function readFamily(o, photo = pid) {
  try {
    if (!o || typeof o !== 'object' || !Array.isArray(o.p)) return null;
    const m = o.p.slice(0, MAX_PAX).map(p => (Array.isArray(p) ? { n: txt(p[0], LIMITS.name), role: txt(p[1], LIMITS.role), line: txt(p[2], LIMITS.line), photo: photo(p[3]) } : null)).filter(p => p && p.n);
    const fam = txt(o.f, LIMITS.fam), from = txt(o.r, LIMITS.from);
    if (m.length < MIN_PAX || !fam || !from) return null;
    const x = Array.isArray(o.x) && txt(o.x[0], LIMITS.xName) ? { n: txt(o.x[0], LIMITS.xName), line: txt(o.x[1], LIMITS.line), photo: photo(o.x[2]) } : null;
    const mem = (Array.isArray(o.m) ? o.m : []).slice(0, LIMITS.mem).map(p => (Array.isArray(p) ? { photo: photo(p[0]), cap: txt(p[1], LIMITS.cap) } : null)).filter(p => p && p.photo);
    return { fam, from, m, x, famPhoto: photo(o.fp), mem, letter: typeof o.l === 'string' && txt(o.l, LIMITS.letter) ? txt(o.l, LIMITS.letter) : LETTER_1, s: (Number(o.s) >>> 0) };
  } catch (e) { return null; }
}

const PV_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,600000}$/;
/** The maker's "Preview with my photos" (only on that phone, never a link): { o: the same data object a link carries,
 *  with placeholder photo ids, ph: { id: small local JPEG data: URL } } → the family, photos as those data: URLs. */
export function readPreview(v) {
  try {
    const ph = v && v.ph; if (!ph || typeof ph !== 'object') return null;
    return readFamily(v.o, id => { const u = pid(id) && ph[id]; return typeof u === 'string' && PV_RE.test(u) ? u : ''; });
  } catch (e) { return null; }
}

/* ---- raw DEFLATE decoder (RFC 1951), our own, for browsers without DecompressionStream (Safari before 16.4).
   Canonical-Huffman decoding as in zlib's puff.c. ---- */
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
export function inflateRaw(src) {
  let pos = 0, bitbuf = 0, bitcnt = 0; const out = [];
  const bits = n => { while (bitcnt < n) { if (pos >= src.length) throw new Error('inflate: out of input'); bitbuf |= src[pos++] << bitcnt; bitcnt += 8; } const v = bitbuf & ((1 << n) - 1); bitbuf >>>= n; bitcnt -= n; return v; };
  const table = lens => {
    const count = new Uint16Array(16), offs = new Uint16Array(16), sym = new Uint16Array(lens.length);
    for (const l of lens) count[l]++; count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    for (let i = 0; i < lens.length; i++) if (lens[i]) sym[offs[lens[i]]++] = i;
    return { count, sym };
  };
  const decode = t => { let code = 0, first = 0, index = 0; for (let len = 1; len < 16; len++) { code |= bits(1); const c = t.count[len]; if (code - c < first) return t.sym[index + (code - first)]; index += c; first += c; first <<= 1; code <<= 1; } throw new Error('inflate: bad code'); };
  const codes = (lit, dist) => {
    for (;;) {
      const s = decode(lit);
      if (s < 256) out.push(s);
      else if (s === 256) return;
      else {
        const k = s - 257; if (k >= 29) throw new Error('inflate: bad length');
        const len = LB[k] + bits(LE[k]), d = decode(dist), back = DB[d] + bits(DE[d]);
        if (back > out.length) throw new Error('inflate: distance too far');
        for (let i = 0; i < len; i++) out.push(out[out.length - back]);
      }
    }
  };
  let last;
  do {
    last = bits(1); const type = bits(2);
    if (type === 0) {
      bitbuf = 0; bitcnt = 0; if (pos + 4 > src.length) throw new Error('inflate: stored');
      const len = src[pos] | (src[pos + 1] << 8); pos += 4;
      for (let i = 0; i < len; i++) out.push(src[pos++]);
    } else if (type === 1) {
      const l = new Array(288); for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
      codes(table(l), table(new Array(30).fill(5)));
    } else if (type === 2) {
      const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4, cl = new Array(19).fill(0);
      for (let i = 0; i < ncode; i++) cl[ORD[i]] = bits(3);
      const ct = table(cl), lens = [];
      while (lens.length < nlen + ndist) {
        const s = decode(ct);
        if (s < 16) lens.push(s);
        else { let rep, val = 0; if (s === 16) { if (!lens.length) throw new Error('inflate: repeat'); val = lens[lens.length - 1]; rep = 3 + bits(2); } else if (s === 17) rep = 3 + bits(3); else rep = 11 + bits(7); while (rep--) lens.push(val); }
      }
      codes(table(lens.slice(0, nlen)), table(lens.slice(nlen, nlen + ndist)));
    } else throw new Error('inflate: bad block');
  } while (!last);
  return Uint8Array.from(out);
}
