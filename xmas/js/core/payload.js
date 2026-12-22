// payload.js: the card lives in the link: /xmas/c/<window>/#<payload>
//
// v1 format (before base64url), fields separated by "\n", message last:
//   1 \n to \n from \n flags \n open \n msg
//   flags = base36(occ * 2 + verse)
//   open  = "" or local "YYMMDDHH"  (e.g. 26122418 = 24 Dec 2026, 6 pm)
//   msg   = "@<n>" (ready message n of that occasion)  or  "~<custom text>"
//
// v2 = v1 + the card design (variety engine), message still last:
//   2 \n to \n from \n flags \n open \n variant \n region \n hero \n msg
//   variant = base36 shuffle number (0 = first design), optionally ".<base36 design seed>"
//             (no seed = design seeded from the names, as in the first v2 links)
//   region  = "i" (india) | "g" (global)   (picked once on the sender's device)
//   hero    = manifest id of the hero painting (picked once on the sender's device), may be ""
// v1 links keep decoding forever (they show the vintage card).
// v3 (Pro card, /xmas/pro/#p3.<base64url JSON>): {v:3, t:theme, to, from, msg?, m:music, s:seed, ph?:[id,…]}
//   ph = the sender's photos (Cloudinary public ids without the "xmas/" folder, max 6). No ph → church paintings.
//   vo = voice message id (folder xmas/audio/), vd = its length in s (the card is lengthened to fit it).
//   mu = own song {id, s: start second}: the receiver plays 30 s from s. No mu → the carol m.
//   Separate prefix, so v1/v2 decoding is untouched (decodeCard never accepts a "p3." hash).
// The part after "#" is never sent to any server.

import { OCCASIONS, MESSAGES } from '../messages.js';

export const MAX_NAME = 18;
export const MAX_MSG = 280;
const SEP = '\n';

export function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
}

export function cleanMsg(s) {
  return String(s || '')
    .replace(/\r/g, '')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_MSG);
}

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** open: "YYYY-MM-DDTHH:MM" (local) → "YYMMDDHH" */
function packOpen(open) {
  const m = /^20(\d\d)-(\d\d)-(\d\d)T(\d\d)/.exec(open || '');
  return m ? m[1] + m[2] + m[3] + m[4] : '';
}

const HERO_RE = /^[a-z0-9-]{1,48}$/;

/**
 * card: { to, from, occ (0-6), verse (bool), msg (number = ready message, or string = custom), open?,
 *         v?: 2, variant?, seed?: design seed (uint32), region?: 'india'|'global', hero?: manifest id }
 * Without v: 2 this writes a v1 link (what the sender makes today).
 */
export function encodeCard(card) {
  const flags = ((card.occ | 0) * 2 + (card.verse ? 1 : 0)).toString(36);
  const msg = typeof card.msg === 'number' ? '@' + card.msg : '~' + cleanMsg(card.msg);
  const head = [cleanName(card.to), cleanName(card.from), flags, packOpen(card.open)];
  if (card.v === 2) {
    let variant = Math.max(0, Math.min(46655, card.variant | 0)).toString(36);
    // optional design seed (keeps the same design when the sender re-sends to another friend)
    if (Number.isInteger(card.seed) && card.seed >= 0) variant += '.' + (card.seed >>> 0).toString(36);
    const region = card.region === 'india' ? 'i' : 'g';
    const hero = HERO_RE.test(card.hero || '') ? card.hero : '';
    return b64urlEncode(['2', ...head, variant, region, hero, msg].join(SEP));
  }
  return b64urlEncode(['1', ...head, msg].join(SEP));
}

/** Returns { v, to, from, occ, verse, msg, msgId, open, variant, region, hero, seed } or null if the link is broken. */
export function decodeCard(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '').trim();
    if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    const parts = b64urlDecode(raw).split(SEP);
    const v = parts[0] === '1' ? 1 : parts[0] === '2' ? 2 : 0;
    if (!v || parts.length < (v === 1 ? 6 : 9)) return null;
    const [, toRaw, fromRaw, flags, open] = parts;
    let rest = parts.slice(5), variant = 0, region = null, hero = null, seed = null;
    if (v === 2) {
      const [vr, rg, hr] = rest;
      const m = /^([0-9a-z]{1,3})(?:\.([0-9a-z]{1,7}))?$/.exec(vr);
      if (!m || !/^[ig]$/.test(rg) || !(hr === '' || HERO_RE.test(hr))) return null;
      variant = parseInt(m[1], 36); region = rg === 'i' ? 'india' : 'global'; hero = hr || null;
      if (m[2]) { seed = parseInt(m[2], 36); if (!(seed >= 0 && seed <= 4294967295)) return null; }
      rest = rest.slice(3);
    }
    const msgRaw = rest.join(SEP);

    const to = cleanName(toRaw), from = cleanName(fromRaw);
    if (!to || !from) return null;

    if (!/^[0-9a-z]$/.test(flags)) return null;
    const fl = parseInt(flags, 36);
    if (fl >= OCCASIONS.length * 2) return null;
    const occ = fl >> 1, verse = (fl & 1) === 1;

    let openIso = null;
    if (open) {
      if (!/^\d{8}$/.test(open)) return null;
      openIso = `20${open.slice(0, 2)}-${open.slice(2, 4)}-${open.slice(4, 6)}T${open.slice(6, 8)}:00`;
      if (isNaN(new Date(openIso).getTime())) return null;
    }

    let msg, msgId = null;
    if (msgRaw[0] === '@') {
      if (!/^@\d{1,3}$/.test(msgRaw)) return null;
      msgId = +msgRaw.slice(1);
      msg = (MESSAGES[OCCASIONS[occ].key] || [])[msgId];
      if (!msg) return null;
    } else if (msgRaw[0] === '~') {
      msg = cleanMsg(msgRaw.slice(1));
      if (!msg) return null;
    } else return null;

    return { v, to, from, occ, verse, msg, msgId, open: openIso, variant, region, hero, seed };
  } catch (e) {
    return null;
  }
}

// ---------------- v3: Pro card ----------------
export const PRO_MAX_NAME = 24;
export const PRO_MAX_MSG = 160;
const ID_RE = /^[a-z]{2,16}$/;
export const PRO_MAX_PHOTOS = 6;
const PH_RE = /^[a-z0-9]{6,32}$/;
const AU_RE = /^[a-z0-9]{6,32}$/;
const num = (v, lo, hi) => { const n = Math.round(Number(v) * 10) / 10; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
/** {vo, vd} and {mu} from a card / a decoded object, validated (null if absent or bad). */
function proAudio(o) {
  const r = {};
  const vd = num(o.vd, 0.3, 31);
  if (typeof o.vo === 'string' && AU_RE.test(o.vo) && vd !== null) { r.vo = o.vo; r.vd = vd; }
  const mu = o.mu, s = mu && num(mu.s, 0, 36000);
  if (mu && typeof mu.id === 'string' && AU_RE.test(mu.id) && s !== null) r.mu = { id: mu.id, s };
  return r;
}
const proPh = a => (Array.isArray(a) ? a.filter(x => typeof x === 'string' && PH_RE.test(x)).slice(0, PRO_MAX_PHOTOS) : []);
const proName = s => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, PRO_MAX_NAME);
const proMsg = s => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, PRO_MAX_MSG);

/** card: { t: theme id, to, from, msg?, m: music id, s: seed (uint32), ph?: [photo id], vo?, vd?, mu?: {id, s} } → "p3.<base64url JSON>" */
export function encodePro(card) {
  const o = { v: 3, t: ID_RE.test(card.t) ? card.t : 'velvet', to: proName(card.to), from: proName(card.from) };
  const msg = proMsg(card.msg);
  if (msg) o.msg = msg;
  o.m = ID_RE.test(card.m) ? card.m : 'silent';
  o.s = (Number.isInteger(card.s) ? card.s : 0) >>> 0;
  const ph = proPh(card.ph);
  if (ph.length) o.ph = ph;
  Object.assign(o, proAudio(card));
  return 'p3.' + b64urlEncode(JSON.stringify(o));
}

/** "#p3.<…>" → { v: 3, t, to, from, msg, m, s, ph, vo?, vd?, mu? } or null. Theme/music ids are checked again by the page. */
export function decodePro(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '').trim();
    const m = /^p3\.([A-Za-z0-9_-]{8,2000})$/.exec(raw);
    if (!m) return null;
    const o = JSON.parse(b64urlDecode(m[1]));
    if (!o || o.v !== 3 || typeof o !== 'object') return null;
    const to = proName(o.to), from = proName(o.from);
    if (!to || !from || !ID_RE.test(o.t) || !ID_RE.test(o.m)) return null;
    const s = Number(o.s);
    if (!Number.isInteger(s) || s < 0 || s > 4294967295) return null;
    return { v: 3, t: o.t, to, from, msg: proMsg(o.msg), m: o.m, s, ph: proPh(o.ph), ...proAudio(o) };
  } catch (e) {
    return null;
  }
}

// ---------------- f1: the 3D film card (/xmas/pro/#f1.<base64url JSON>) ----------------
// {v:'f1', st: style, t: theme, to, from, msg?, s: seed, ph?: [photo id], cp?: [caption per photo],
//  fam?: {n: family name, m: [member names]} (Dinner Table, Family Pack), vo?/vd? (voice), mu?: {id, s} (own song),
//  ms?: the carol track id (js/film/carols.js). No ms = the music-box carol, so every older link sounds as before.}
// Captions: one line per photo, max FILM_MAX_CAP characters each and FILM_MAX_CAPS in total (any language).
// No ph → the church paintings, no captions. Old p3 links keep opening the 2D card.
export const FILM_MAX_CAP = 70;
export const FILM_MAX_CAPS = 300;
export const FILM_MAX_FAM = 20;
export const FILM_MAX_MEMBERS = 10;
export const FILM_MAX_MEMBER = 16;
const filmText = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
/** Captions cleaned and capped (per line and in total); trailing empty lines dropped. */
export function filmCaps(a) {
  if (!Array.isArray(a)) return [];
  let left = FILM_MAX_CAPS; const r = a.slice(0, PRO_MAX_PHOTOS).map(x => { const c = filmText(x, Math.min(FILM_MAX_CAP, left)); left -= c.length; return c; });
  while (r.length && !r[r.length - 1]) r.pop();
  return r;
}
function filmFam(f) {
  if (!f || typeof f !== 'object') return null;
  const n = filmText(f.n, FILM_MAX_FAM), m = (Array.isArray(f.m) ? f.m : []).map(x => filmText(x, FILM_MAX_MEMBER)).filter(Boolean).slice(0, FILM_MAX_MEMBERS);
  return n || m.length ? { n, m } : null;
}

/** card: { st, t, to, from, msg?, s, ph?, cp?, fam?, vo?, vd?, mu? } → "f1.<base64url JSON>" */
export function encodeFilm(card) {
  const o = { v: 'f1', st: ID_RE.test(card.st) ? card.st : 'tree', t: ID_RE.test(card.t) ? card.t : 'velvet', to: proName(card.to), from: proName(card.from) };
  const msg = proMsg(card.msg); if (msg) o.msg = msg;
  o.s = (Number.isInteger(card.s) ? card.s : 0) >>> 0;
  const ph = proPh(card.ph); if (ph.length) o.ph = ph;
  const cp = filmCaps(card.cp).slice(0, Math.max(ph.length, 0)); if (cp.some(Boolean)) o.cp = cp;
  const fam = o.st === 'dinner' ? filmFam(card.fam) : null; if (fam) o.fam = fam;
  Object.assign(o, proAudio(card));
  if (card.ms && card.ms !== 'box' && ID_RE.test(card.ms)) o.ms = card.ms;
  return 'f1.' + b64urlEncode(JSON.stringify(o));
}

/** "#f1.<…>" → { v: 'f1', st, t, to, from, msg, s, ph, cp, fam, vo?, vd?, mu?, ms } or null. Style/theme ids are checked again by the page. */
export function decodeFilm(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '').trim();
    const m = /^f1\.([A-Za-z0-9_-]{8,6000})$/.exec(raw);
    if (!m) return null;
    const o = JSON.parse(b64urlDecode(m[1]));
    if (!o || typeof o !== 'object' || o.v !== 'f1') return null;
    const to = proName(o.to), from = proName(o.from);
    if (!to || !from || !ID_RE.test(o.st) || !ID_RE.test(o.t)) return null;
    const s = Number(o.s);
    if (!Number.isInteger(s) || s < 0 || s > 4294967295) return null;
    const ph = proPh(o.ph);
    return { v: 'f1', st: o.st, t: o.t, to, from, msg: proMsg(o.msg), s, ph, cp: filmCaps(o.cp).slice(0, ph.length), fam: o.st === 'dinner' ? filmFam(o.fam) : null, ...proAudio(o),
      ms: typeof o.ms === 'string' && ID_RE.test(o.ms) ? o.ms : null };
  } catch (e) {
    return null;
  }
}

// ---------- The Christmas Eve Express: /xmas/express/ride/#e1.<base64url JSON> ----------
// {v:'e1', to, from, tn: 'p'|'f'|'m' (tone: partner / friend / family), l: [4 letter lines], ph?: [≤3 photo ids]}
// The 4 lines are always stored (not just the tone), so a card never changes when the tone presets are edited.
// Own prefix: v1/v2/p3/f1 decoding is untouched.
export const EXP_MAX_NAME = 16;
export const EXP_MAX_LINE = 120;
export const EXP_MAX_PHOTOS = 3;
export const EXP_TONES = ['p', 'f', 'm'];
/** Cut by code points (never half an emoji), controls and <> out, spaces collapsed. */
const expText = (s, max) => [...String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim();

/** card: { to, from, tn, l: [4 strings], ph? } → "e1.<…>" */
export function encodeExpress(card) {
  const o = { v: 'e1', to: expText(card.to, EXP_MAX_NAME), from: expText(card.from, EXP_MAX_NAME),
    tn: EXP_TONES.includes(card.tn) ? card.tn : 'p', l: [0, 1, 2, 3].map(i => expText((card.l || [])[i], EXP_MAX_LINE)) };
  const ph = proPh(card.ph).slice(0, EXP_MAX_PHOTOS); if (ph.length) o.ph = ph;
  return 'e1.' + b64urlEncode(JSON.stringify(o));
}

// Compact links: "#e2.<base64url JSON>" {t: to, f: from, k: preset id ("p1"…, js/express/presets.js, frozen),
//   l?: [4 × (0 = the preset's line | "edited text")] (left out when no line was edited), ph?: [ids]}.
// A Partner letter with no edits is ~100 characters of link instead of ~600.
const EXP_PRESET_RE = /^[pfm][0-9]{1,2}$/;
/** card: { to, from, k: preset id, l: [4 lines as sent], ph? }, presets: {id: [4 lines with "{to}"]} → "e2.<…>" */
export function encodeExpressCompact(card, presets) {
  const to = expText(card.to, EXP_MAX_NAME), from = expText(card.from, EXP_MAX_NAME);
  const k = EXP_PRESET_RE.test(card.k) && presets[card.k] ? card.k : 'p1';
  const base = presets[k].map(t => expText(t.replace('{to}', to), EXP_MAX_LINE));
  const l = [0, 1, 2, 3].map(i => { const t = expText((card.l || [])[i], EXP_MAX_LINE); return t === base[i] ? 0 : t; });
  const o = { t: to, f: from, k };
  if (l.some(x => x !== 0)) o.l = l;
  const ph = proPh(card.ph).slice(0, EXP_MAX_PHOTOS); if (ph.length) o.ph = ph;
  return 'e2.' + b64urlEncode(JSON.stringify(o));
}

/** "#e1.<…>" or "#e2.<…>" (needs presets) → { v, to, from, tn, l: [4], ph: [] } or null (names and all 4 lines required). */
export function decodeExpress(hash, presets = null) {
  try {
    const raw = String(hash || '').replace(/^#/, '').trim();
    const c = /^e2\.([A-Za-z0-9_-]{8,4000})$/.exec(raw);
    if (c) {
      if (!presets) return null;
      const o = JSON.parse(b64urlDecode(c[1]));
      if (!o || typeof o !== 'object' || !EXP_PRESET_RE.test(o.k) || !presets[o.k]) return null;
      const to = expText(o.t, EXP_MAX_NAME), from = expText(o.f, EXP_MAX_NAME);
      const ed = Array.isArray(o.l) ? o.l : [];
      const l = [0, 1, 2, 3].map(i => expText(typeof ed[i] === 'string' && ed[i] ? ed[i] : presets[o.k][i].replace('{to}', to), EXP_MAX_LINE));
      if (!to || !from || l.some(x => !x)) return null;
      return { v: 'e2', to, from, tn: o.k[0], l, ph: proPh(o.ph).slice(0, EXP_MAX_PHOTOS) };
    }
    const m = /^e1\.([A-Za-z0-9_-]{8,4000})$/.exec(raw);
    if (!m) return null;
    const o = JSON.parse(b64urlDecode(m[1]));
    if (!o || typeof o !== 'object' || o.v !== 'e1' || !Array.isArray(o.l)) return null;
    const to = expText(o.to, EXP_MAX_NAME), from = expText(o.from, EXP_MAX_NAME);
    const l = [0, 1, 2, 3].map(i => expText(o.l[i], EXP_MAX_LINE));
    if (!to || !from || l.some(x => !x)) return null;
    return { v: 'e1', to, from, tn: EXP_TONES.includes(o.tn) ? o.tn : 'p', l, ph: proPh(o.ph).slice(0, EXP_MAX_PHOTOS) };
  } catch (e) {
    return null;
  }
}
