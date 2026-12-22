// site.js: paths that work both locally (python -m http.server in public/) and live (/xmas/).

export const ROOT = new URL('../../', import.meta.url);   // = public/ = https://vibequiz.online/xmas/
/** Links that get SENT (card, film, Express) always point at the live site, even when a maker runs on localhost or the
 *  Wi-Fi test server; previews use ROOT, so a local build can still be checked before it is deployed. */
export const SHARE_ROOT = new URL('https://vibequiz.online/xmas/');
/** Dev/test hooks (?dev=…, ?static=1, demo cards) only work on the laptop or the local network, never on the live site. */
export const DEV = typeof location !== 'undefined' &&
  /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);

export const WINDOW_IDS = ['stable', 'glass', 'stars', 'candle', 'shepherd', 'cottage', 'city'];

/** Card link: /xmas/c/<window>/#<payload>  (add ?preview=1 for the sender's own preview; share: the live-site link). */
export function cardUrl(win, payload, { preview = false, share = false } = {}) {
  const u = new URL(`c/${win}/`, share ? SHARE_ROOT : ROOT);
  if (preview) u.search = '?preview=1';
  u.hash = payload;
  return u.href;
}

/** Pro card link: /xmas/pro/#p3.<…> / #f1.<…> (share: the live-site link to send). */
export function proUrl(payload, { share = false } = {}) {
  const u = new URL('pro/', share ? SHARE_ROOT : ROOT);
  u.hash = payload;
  return u.href;
}

/** Window-card sender flow (window.html; /xmas/ is the SEO hub now), optionally pre-filled (used by "Send one back"). */
export function senderUrl(params = {}) {
  const u = new URL('window.html', ROOT);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u.href;
}

/** Pro sender (pro/make.html), optionally pre-filled: to, from, msg, theme, music. */
export function makeUrl(params = {}) {
  const u = new URL('pro/make.html', ROOT);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u.href;
}

// ---------- sender photos (Cloudinary; public, non-secret values only) ----------
/** Unsigned upload preset "xmas_cards": asset folder xmas/, jpg/webp, c_limit,w_720,q_85, unique ids, no overwrite. */
export const CLOUDINARY = { cloud: 'b1zugz3r', preset: 'xmas_cards', folder: 'xmas' };
/** A card link stores only the short id (public_id minus "xmas/"). */
export const photoUrl = id => `https://res.cloudinary.com/${CLOUDINARY.cloud}/image/upload/f_auto,q_auto:best,w_600/${CLOUDINARY.folder}/${id}`;

/** Pro audio: unsigned preset "xmas_audio" (Cloudinary resource type video), folder xmas/audio/. */
export const CLOUDINARY_AUDIO = { cloud: 'b1zugz3r', preset: 'xmas_audio', folder: 'xmas/audio' };
const AUDIO_BASE = `https://res.cloudinary.com/${CLOUDINARY_AUDIO.cloud}/video/upload`;
/** Voice message, transcoded to MP3 (every browser decodes it; the recording may be webm/opus or mp4/aac). */
export const voiceUrl = id => `${AUDIO_BASE}/br_64k/${CLOUDINARY_AUDIO.folder}/${id}.mp3`;
/** Own song: the 30-second window the sender picked. */
export const songUrl = (id, s) => `${AUDIO_BASE}/so_${s},du_30,br_96k/${CLOUDINARY_AUDIO.folder}/${id}.mp3`;

/** "Report this card" (end of every Pro card). */
export const REPORT_EMAIL = 'vibequizcards@gmail.com';
export function reportUrl(cardLink) {
  const q = `subject=${encodeURIComponent('Report a Christmas card')}&body=${encodeURIComponent(`Please check this card:\n${cardLink}\n\nWhat is wrong with it:\n`)}`;
  return `mailto:${REPORT_EMAIL}?${q}`;
}

/** Payments: the vibequiz-pay Cloudflare Worker (worker/). Local pages use `node worker/dev.mjs` (TEST keys). */
const PAY_API_LIVE = 'https://vibequiz-pay.vibequiz.workers.dev';   // Cloudflare Worker (worker/), from `wrangler deploy`
const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/** Local pages use the local Worker; on localhost only, localStorage "vq-pay-api" = "live" tests the deployed one. */
export const PAY_API = LOCAL && (() => { try { return localStorage.getItem('vq-pay-api') !== 'live'; } catch (e) { return true; } })()
  ? 'http://localhost:8787' : PAY_API_LIVE;

/** The Christmas Eve Express: receiver /xmas/express/ride/#e2.<…> (?preview=1 = the sender's own preview).
 *  share: true → the live-site link to send; otherwise this server (so a local build can be previewed). */
export function expressUrl(payload, { preview = false, share = false } = {}) {
  const u = new URL('express/ride/', share ? SHARE_ROOT : ROOT);
  if (preview) u.search = '?preview=1';
  u.hash = payload;
  return u.href;
}
/** The Express maker (/xmas/express/). */
export const expressMakerUrl = () => new URL('express/', ROOT).href;
