// payload.js: the card lives in the link: /xmas/c/<window>/#<payload>
//
// v1 format (before base64url), fields separated by "\n", message last:
//   1 \n to \n from \n flags \n open \n msg
//   flags = base36(occ * 2 + verse)
//   open  = "" or local "YYMMDDHH"  (e.g. 26122418 = 24 Dec 2026, 6 pm)
//   msg   = "@<n>" (ready message n of that occasion)  or  "~<custom text>"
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

/**
 * card: { to, from, occ (0-6), verse (bool), msg (number = ready message, or string = custom), open? }
 */
export function encodeCard(card) {
  const flags = ((card.occ | 0) * 2 + (card.verse ? 1 : 0)).toString(36);
  const msg = typeof card.msg === 'number' ? '@' + card.msg : '~' + cleanMsg(card.msg);
  return b64urlEncode(['1', cleanName(card.to), cleanName(card.from), flags, packOpen(card.open), msg].join(SEP));
}

/** Returns { v, to, from, occ, verse, msg, msgId, open } or null if the link is broken. */
export function decodeCard(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '').trim();
    if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
    const parts = b64urlDecode(raw).split(SEP);
    if (parts.length < 6 || parts[0] !== '1') return null;
    const [, toRaw, fromRaw, flags, open, ...rest] = parts;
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

    return { v: 1, to, from, occ, verse, msg, msgId, open: openIso };
  } catch (e) {
    return null;
  }
}
