// test_pro_audio.mjs: Pro voice message + own song, end to end (real Cloudinary uploads), for the 3D film (#f1 links).
//   node xmas/tools/serve.mjs 8765 dist     (in another terminal, after python build.py)
//   node xmas/tools/test_pro_audio.mjs <voice.wav> <song.wav> [out dir]
// voice.wav: speech (fed to Chrome's fake microphone). song.wav: a TEST TONE whose pitch is 220 + 4·t Hz
// (t = seconds into the file), so the 30-second window that plays and the ducking can be measured exactly.
//
// 1) free user: 🔒 on Voice + own song, no recorder, no song picker.
// 2) Pro (a paid card token, as /verify stores it): record → song at 0:40 → link refused until "I have the right…" is ticked → consent →
//    upload → link with vo/vd/mu.
// 3) the film's MP4 (js/film/export.js, HD 720p): container (codecs, rate, channels, duration: stdlib parser, no ffprobe) + its audio decoded:
//    the song window (pitch), the voice (envelope vs the recording) and the ducking (tone level before/during/after).
// 4) film receivers in fresh browsers: voice+song, voice only, song only, neither, deleted voice, deleted song: the film's
//    soundtrack (same schedule as the live one) is rendered and checked: the song window (pitch), the voice at 27.6 s
//    (envelope), the song ducked under it; plus the voice bubble and the fallbacks (song -> the music box).
// The uploaded voice + song are deleted at the end (cloudinary_cleanup.py --audio-ids).

import { launch, sleep } from './cdp.mjs';
import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE = process.env.BASE || 'http://localhost:8765';
const [voiceWav, songWav, out = '.'] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ||= s => Buffer.from(s, 'base64').toString('binary');
const { encodeFilm, decodeFilm } = await import(pathToFileURL(join(here, '..', 'public', 'js', 'core', 'payload.js')).href);
const SONG_START = 40;
const VOICE_AT = 27.6;   // js/film/sound.js: the voice message plays over the keepsake from here
let fail = 0, port = 9700 + (process.pid % 100) * 3;
const GL = '--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required';
const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
const fakeMic = `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=${voiceWav.replace(/\\/g, '/')}%noloop`;

// ---------- in-page analysis (AudioBuffer → small numbers) ----------
const ANALYZE = `window.__an = {
  rmsWin(b, a, z) { const r = b.sampleRate, d = b.getChannelData(0), i0 = Math.max(0, Math.floor(a * r)), i1 = Math.min(d.length, Math.floor(z * r)); let s = 0; for (let i = i0; i < i1; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, i1 - i0)); },
  env(b, a, z, step = 0.05) { const o = []; for (let t = a; t < z - step / 2; t += step) o.push(this.rmsWin(b, t, t + step)); return o; },
  corr(x, y) { const n = Math.min(x.length, y.length); let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; } mx /= n; my /= n; let a = 0, bx = 0, by = 0; for (let i = 0; i < n; i++) { a += (x[i] - mx) * (y[i] - my); bx += (x[i] - mx) ** 2; by += (y[i] - my) ** 2; } return a / Math.sqrt(bx * by || 1); },
  tone(b, t, f, w = 0.3) { const r = b.sampleRate, d = b.getChannelData(0), i0 = Math.floor(t * r), n = Math.floor(w * r), k = 2 * Math.cos(2 * Math.PI * f / r); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), s0 = (d[i0 + i] || 0) * win + k * s1 - s2; s2 = s1; s1 = s0; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)) / (n / 4); },
  peak(b, t, lo = 250, hi = 800) { let best = 0, bf = 0; for (let f = lo; f <= hi; f += 1) { const m = this.tone(b, t, f, 0.5); if (m > best) { best = m; bf = f; } } return bf; },
  bestShift(b, at, voice, dur) { const ve = this.env(voice, 0, dur); let best = -1, bs = 0; for (let s = -0.6; s <= 0.6; s += 0.05) { const c = this.corr(this.env(b, at + s, at + s + dur), ve); if (c > best) { best = c; bs = s; } } return { corr: best, shift: bs }; },
};`;
/** Song pitch at buffer time t (the 30 s window from SONG_START, looping). */
const songHz = t => 220 + 4 * (SONG_START + (t % 30));
/** voice at (s), from the same timeline code as the app */
const voiceAtExpr = (to, from, msg) => `import('/xmas/js/pro/timeline.js').then(m => { const T = m.build({ theme: { extra: {}, frame: { d: 0.6 } }, env: null, to: ${JSON.stringify(to)}, from: ${JSON.stringify(from)}, msg: ${JSON.stringify(msg)}, voiceDur: 1 }); return T.voice.at / 1000; })`;
/** checks on a rendered soundtrack held in page variable `expr` */
async function audioChecks(b, expr, label, { voice, song }) {
  const at = await b.eval(voiceAtExpr('Anna', 'Chris', ''));
  const r = JSON.parse(await b.eval(`(async () => { const B = ${expr}, A = window.__an, o = { dur: B.duration, ch: B.numberOfChannels, rate: B.sampleRate };
    o.peaks = [5, 9].map(t => A.peak(B, t));
    if (window.__voice) { const V = window.__voice; o.vdur = V.duration; Object.assign(o, A.bestShift(B, ${at}, V, Math.min(V.duration, 10)));
      const f = t => 220 + 4 * (${SONG_START} + (t % 30));
      const vs = ${at} + o.shift;
      o.before = A.tone(B, vs - 1.6, f(vs - 1.6)); o.during = (A.tone(B, vs + 2, f(vs + 2)) + A.tone(B, vs + 5, f(vs + 5)) + A.tone(B, vs + 8, f(vs + 8))) / 3;
      let ta = vs + V.duration + 0.75; if (Math.floor(ta / 30) !== Math.floor((ta + 0.3) / 30)) ta = Math.floor(ta / 30) * 30 + 30.02;   // not across the song window's loop seam
      o.after = A.tone(B, ta, f(ta));   // ramp back done at +0.7 s, the card's fade-out starts at +1.5 s
      o.total = A.rmsWin(B, vs, vs + V.duration); }
    return JSON.stringify(o); })()`));
  if (song) {
    const want = [5, 9].map(songHz);
    check(r.peaks.every((p, i) => Math.abs(p - want[i]) <= 3), `${label}: own song window plays (pitch at 5 s / 9 s: ${r.peaks.join(' / ')} Hz, expected ${want.join(' / ')} = song 0:${SONG_START + 5} / 0:${SONG_START + 9})`);
  } else {
    const want = [5, 9].map(songHz);
    check(!r.peaks.every((p, i) => Math.abs(p - want[i]) <= 3), `${label}: no own song (pitch ${r.peaks.join(' / ')} Hz ≠ song ${want.join(' / ')})`);
  }
  if (voice) {
    const duck = r.during / r.before, snr = 20 * Math.log10(r.total / (r.during / Math.SQRT2 + 1e-9));
    check(r.corr > 0.7, `${label}: voice audible at ${(at + r.shift).toFixed(2)} s (expected ${at.toFixed(2)} s; envelope match ${r.corr.toFixed(2)})`);
    if (song) {
      check(duck > 0.12 && duck < 0.3 && r.after / r.before > 0.7, `${label}: music ducked to ${(duck * 100).toFixed(0)} % during the voice, back to ${(r.after / r.before * 100).toFixed(0)} % after`);
      check(snr > 10, `${label}: voice ${snr.toFixed(1)} dB above the ducked music`);
    }
  }
  return r;
}

// ---------- tiny MP4 parser (instead of ffprobe) ----------
function mp4Info(buf) {
  const u32 = o => buf.readUInt32BE(o), str = o => buf.toString('latin1', o, o + 4), tracks = [];
  const walk = (s, e, path) => {
    for (let o = s; o + 8 <= e;) {
      let size = u32(o); const type = str(o + 4); let h = 8;
      if (size === 1) { size = Number(buf.readBigUInt64BE(o + 8)); h = 16; } if (size === 0) size = e - o;
      const p = path + '/' + type;
      if (type === 'trak') tracks.push({});
      const tr = tracks[tracks.length - 1];
      if (type === 'mdhd') { const v = buf[o + h]; const ts = v ? u32(o + h + 20) : u32(o + h + 12), du = v ? Number(buf.readBigUInt64BE(o + h + 24)) : u32(o + h + 16); tr.timescale = ts; tr.seconds = du / ts; }
      if (type === 'hdlr') tr.handler = str(o + h + 8);
      if (type === 'stsd') { const ent = o + h + 8; tr.codec = str(ent + 4); if (tr.handler === 'soun') { tr.channels = buf.readUInt16BE(ent + 8 + 16); tr.sampleRate = u32(ent + 8 + 24) >>> 16; } else { tr.width = buf.readUInt16BE(ent + 8 + 24); tr.height = buf.readUInt16BE(ent + 8 + 26); } }
      if (['moov', 'trak', 'mdia', 'minf', 'stbl'].includes(type)) walk(o + h, o + size, p);
      o += size;
    }
  };
  walk(0, buf.length, '');
  return tracks;
}

/** goto + wait for that page to be really loaded (the start page's own load event can end goto early) */
async function open(b, url) {
  await b.goto(url);
  const path = new URL(url).pathname;
  for (let i = 0; i < 60; i++) { if (await b.eval(`location.pathname === ${JSON.stringify(path)} && document.readyState === 'complete'`)) return; await sleep(250); }
  throw new Error('page did not load: ' + url);
}

// ================= 1) free user =================
const ONLY_RECEIVERS = process.env.LINK;   // LINK=<a card link made by this test>: skip 2) (the uploads + MP4)
{
  const b = await launch(port++);
  await b.send('Page.enable'); await b.send('Runtime.enable');
  await open(b, `${BASE}/xmas/pro/make.html?to=Anna&from=Chris`);
  for (let i = 0; i < 120 && !(await b.eval(`!!document.querySelector('#themes .th')`)); i++) await sleep(250);
  if (!(await b.eval(`!!document.querySelector('#themes .th')`))) console.log('      (the sender page did not start within 30 s)');
  const r = JSON.parse(await b.eval(`(async () => { document.getElementById('songChip').click(); for (let i = 0; i < 40 && !document.querySelector('.vs-sheet'); i++) await new Promise(r => setTimeout(r, 250)); return JSON.stringify({
    pro: !document.getElementById('proBadge').hidden, sheet: /Make this card Pro/.test((document.querySelector('.vs-sheet') || {}).textContent || ''), voiceLock: !document.getElementById('voiceLock').hidden, recorder: document.querySelectorAll('#voiceBox button').length,
    songLock: !document.getElementById('songLock').hidden, picker: document.querySelectorAll('#songBox input').length, chip: document.getElementById('songChip').textContent,
    step: document.querySelector('#steps [data-k="voice"]').textContent }); })()`));
  check(!r.pro && r.voiceLock && r.recorder === 0 && r.songLock && r.picker === 0 && /🔒/.test(r.chip) && /🔒/.test(r.step) && r.sheet,
    `free user: 🔒 shown (${r.step} / ${r.chip}), no recorder (${r.recorder} buttons), no song picker (${r.picker} inputs), own song → the upgrade sheet opens`);
  b.close();
}

// ================= 2) Pro sender =================
let link = process.env.LINK, card = link && decodeFilm(new URL(link).hash);
if (!ONLY_RECEIVERS) {
  process.env.CHROME_ARGS = fakeMic + ' --use-angle=d3d11 --ignore-gpu-blocklist';   // the real GPU: the MP4 export renders the film
  const b = await launch(port++);
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('DOM.enable'); await b.send('Network.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 860, deviceScaleFactor: 1, mobile: true });
  const ups = [];
  b.on(m => { if (m.method === 'Network.responseReceived' && /api\.cloudinary\.com/.test(m.params.response.url) && m.params.type !== 'Preflight') ups.push(m.params.response.status + ' ' + m.params.response.url.split('/').slice(-2).join('/')); });
  // a paid Pro card, as /verify leaves it on the phone (a card token + its saved settings), then "Continue"
  await open(b, `${BASE}/xmas/pro/make.html`);
  await b.eval(`(() => { const p = { v: 1, t: 'card', card: '777001', oid: 'order_TEST', pid: 'pay_TEST', exp: Math.floor(Date.now() / 1000) + 86400 };
    const tok = btoa(JSON.stringify(p)).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '') + '.test';
    localStorage.setItem('vq-pay', JSON.stringify({ cards: { '777001': tok }, family: null, left: null,
      drafts: { '777001': { to: 'Anna', from: 'Chris', msgPick: 0, msg: '', theme: 'velvet', music: 'silent', at: Date.now() } } })); })()`);
  await open(b, `${BASE}/xmas/pro/make.html`);
  for (let i = 0; i < 80 && !(await b.eval(`!!document.querySelector('#themes .th') && !document.getElementById('contB').hidden`)); i++) await sleep(250);
  await b.eval(`document.getElementById('contB').click()`); await sleep(500);
  const shot = async n => { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, n), Buffer.from(r.data, 'base64')); };
  check(await b.eval(`!document.getElementById('proBadge').hidden && !document.getElementById('voiceBox').hidden && document.getElementById('to').value === 'Anna'`), 'paid Pro card (as left by /verify): "Continue" opens it, Pro unlocked');
  // record (the fake mic plays voice.wav)
  await b.eval(`document.querySelector('#steps [data-k="voice"]').click()`); await sleep(200);
  await b.eval(`[...document.querySelectorAll('#voiceBox button')].find(b => /Record/.test(b.textContent)).click()`);
  await sleep(2500);
  const counting = await b.eval(`document.querySelector('#voiceBox .hint').textContent`);
  await sleep(11000);
  await b.eval(`[...document.querySelectorAll('#voiceBox button')].find(b => /Stop/.test(b.textContent)).click()`);
  for (let i = 0; i < 100 && !/Your voice message/.test(await b.eval(`document.querySelector('#voiceBox .hint').textContent`)); i++) await sleep(300);
  check(/Recording… 0:2\d left/.test(counting) && /Your voice message: 0:1\d/.test(await b.eval(`document.querySelector('#voiceBox .hint').textContent`)), `recorder: countdown ("${counting}"), then "${await b.eval(`document.querySelector('#voiceBox .hint').textContent`)}"`);
  console.log('      recording format:', await b.eval(`import('/xmas/js/pro/proaudio.js').then(m => JSON.stringify(m.recFormat()))`));
  // song, window at 0:40
  await b.eval(`document.querySelector('#steps [data-step="4"]').click(); document.getElementById('songChip').click()`); await sleep(200);
  const { root } = await b.send('DOM.getDocument');
  const { nodeId } = await b.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#songBox input[type=file]' });
  await b.send('DOM.setFileInputFiles', { nodeId, files: [songWav] });
  for (let i = 0; i < 40 && await b.eval(`document.querySelector('#songBox canvas').hidden`); i++) await sleep(500);
  for (let i = 0; i < SONG_START / 10; i++) await b.eval(`document.querySelector('#songBox canvas').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }))`);
  await sleep(300); await shot('pa-1-song.png');
  check(/plays 0:40–1:10/.test(await b.eval(`document.querySelector('#songBox .hint').textContent`)), 'song: 30-second window moved to 0:40–1:10');
  // link without the rights tick → refused
  await b.eval(`document.getElementById('copyB').click()`); await sleep(300);
  const refuse = await b.eval(`document.querySelector('.vs-sheet').textContent`);
  check(/tick “I have the right to share this music”/.test(refuse) && ups.length === 0, `no upload without "I have the right…" (sheet: "${refuse.slice(0, 70)}…", uploads: ${ups.length})`);
  await shot('pa-2-rights.png');
  await b.eval(`[...document.querySelectorAll('.vs-sheet button')].find(b => /Go to Music/.test(b.textContent)).click()`); await sleep(400);
  await b.eval(`document.querySelector('#songBox .tick input').click()`); await sleep(100);
  await b.eval(`document.getElementById('copyB').click()`); await sleep(300);
  const consent = await b.eval(`document.querySelector('.vs-sheet').textContent`);
  check(/Your voice message and song are saved for 60 days so Anna can hear them, then deleted\./.test(consent), `consent line: "${(consent.match(/Your voice[^.]*\./) || [''])[0]}"`);
  await shot('pa-3-consent.png');
  await b.eval(`document.querySelector('.vs-sheet .btn.gold').click()`);
  const t0 = Date.now();
  for (let i = 0; i < 900 && !/✓|did not work/.test(await b.eval(`(document.querySelector('.vs-head h2') || {}).textContent || ''`)); i++) await sleep(500);
  console.log(`      upload: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${ups.join(', ')}`);
  const text = await b.eval(`decodeURIComponent(new URL(document.getElementById('waB').href).searchParams.get('text') || '')`);
  link = (text.match(/https?:\/\/\S+#f1\.\S+/) || [])[0];
  card = link && decodeFilm(new URL(link).hash);
  check(card && card.vo && card.vd > 8 && card.vd < 15 && card.mu && card.mu.s === SONG_START, `link: vo=${card && card.vo} vd=${card && card.vd} mu=${JSON.stringify(card && card.mu)}`);
  check(link && link.length < 450, `link length ${link && link.length} chars (< ~450)`);
  if (!card || !card.vo || !card.mu) { console.log('\nSTOP: the uploads did not go through (network?): the receiver checks need them.'); b.close(); process.exit(1); }
  // the film's MP4 (HD 720p: a Pro card)
  await b.eval(`document.querySelector('.vs-x').click()`); await sleep(300);
  await b.eval(`document.getElementById('videoB').click()`); await sleep(1500);
  await b.eval(`document.querySelector('.vs-tier').click()`);
  for (let i = 0; i < 1200 && !(await b.eval(`!!document.querySelector('.vs-video') || /Could not|Use Chrome|ran out/.test(document.querySelector('.vs-head h2').textContent)`)); i++) await sleep(500);
  const note = await b.eval(`(document.querySelector('.vs-body .vs-note') || {}).textContent || document.querySelector('.vs-sheet').textContent`);
  console.log('      video:', note);
  const b64 = await b.eval(`fetch(document.querySelector('.vs-video').src).then(r => r.arrayBuffer()).then(a => { let s = ''; const u = new Uint8Array(a); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); })`);
  const mp4 = Buffer.from(b64, 'base64');
  writeFileSync(join(out, 'pa-card.mp4'), mp4);
  const tr = mp4Info(mp4), A = tr.find(t => t.handler === 'soun'), V = tr.find(t => t.handler === 'vide');
  console.log('      mp4 tracks:', JSON.stringify(tr));
  check(A && V && A.codec === 'mp4a' && A.channels === 2 && A.sampleRate === 44100 && V.codec === 'avc1' && Math.abs(A.seconds - V.seconds) < 0.6,
    `MP4: video ${V && V.codec} ${V && V.width}x${V && V.height} ${V && V.seconds.toFixed(1)} s + audio ${A && A.codec} ${A && A.channels} ch ${A && A.sampleRate} Hz ${A && A.seconds.toFixed(1)} s`);
  // decode the MP4's audio in the page + the voice as uploaded
  await b.eval(ANALYZE);
  await b.eval(`(async () => { const m = await import('/xmas/js/pro/audio.js'); window.__mp4 = await m.decodeAudio(await (await fetch(document.querySelector('.vs-video').src)).arrayBuffer()); window.__voice = await m.fetchAudio('https://res.cloudinary.com/b1zugz3r/video/upload/br_64k/xmas/audio/${card.vo}.mp3'); return 1; })()`);
  await b.eval('window.__sound = window.__mp4; 1');
  await filmAudioChecks(b, 'MP4', { voice: true, song: true });
  b.close();
  delete process.env.CHROME_ARGS;
}

// ================= 3) film receivers (fresh browsers) =================
/** checks on the film's soundtrack (window.__sound) */
async function filmAudioChecks(b, label, { voice, song }) {
  const r = JSON.parse(await b.eval(`(async () => { const B = window.__sound, A = window.__an, o = { dur: B.duration };
    o.peaks = [5, 9].map(t => A.peak(B, t));
    if (window.__voice) { const V = window.__voice; o.vdur = V.duration; Object.assign(o, A.bestShift(B, ${VOICE_AT}, V, Math.min(V.duration, 10)));
      const f = t => 220 + 4 * (${SONG_START} + (t % 30)), vs = ${VOICE_AT} + o.shift;
      o.before = A.tone(B, vs - 1.6, f(vs - 1.6)); o.during = A.tone(B, vs + 0.45, f(vs + 0.45));   // before the film's fade-out (28.4 s)
      o.total = A.rmsWin(B, vs, vs + V.duration); }
    return JSON.stringify(o); })()`));
  const want = [5, 9].map(songHz);
  if (song) check(r.peaks.every((p, i) => Math.abs(p - want[i]) <= 3), `${label}: own song window plays (pitch at 5 s / 9 s: ${r.peaks.join(' / ')} Hz, expected ${want.join(' / ')} = song 0:${SONG_START + 5} / 0:${SONG_START + 9})`);
  else check(!r.peaks.every((p, i) => Math.abs(p - want[i]) <= 3), `${label}: no own song (pitch ${r.peaks.join(' / ')} Hz ≠ song ${want.join(' / ')})`);
  if (voice) {
    check(r.corr > 0.7, `${label}: voice audible at ${(VOICE_AT + r.shift).toFixed(2)} s over the keepsake (expected ${VOICE_AT} s; envelope match ${r.corr.toFixed(2)}), soundtrack ${r.dur.toFixed(1)} s long`);
    if (song) {
      const duck = r.during / r.before, snr = 20 * Math.log10(r.total / (r.during / Math.SQRT2 + 1e-9));
      check(duck > 0.15 && duck < 0.4, `${label}: the song ducked to ${(duck * 100).toFixed(0)} % under the voice`);
      check(snr > 10, `${label}: voice ${snr.toFixed(1)} dB above the ducked song`);
    }
  }
}
async function receiver(name, c, expect, retry = true) {
  process.env.CHROME_ARGS = GL;
  const b = await launch(port++);
  await b.send('Page.enable'); await b.send('Runtime.enable'); await b.send('Network.enable');
  await b.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 780, deviceScaleFactor: 1, mobile: true });
  const net = [], audioReq = new Map(), audioDone = new Set();
  b.on(m => {
    if (m.method === 'Network.responseReceived') net.push([m.params.response.status, m.params.response.url]);
    if (m.method === 'Network.requestWillBeSent' && /res\.cloudinary\.com\/b1zugz3r\/video/.test(m.params.request.url)) audioReq.set(m.params.requestId, 1);
    if ((m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') && audioReq.has(m.params.requestId)) audioDone.add(m.params.requestId);
  });
  await open(b, BASE + '/xmas/pro/#' + encodeFilm(c));
  for (let i = 0; i < 80 && (await b.eval(`document.getElementById('openB').hidden && document.getElementById('broken').hidden`)); i++) await sleep(500);
  // like a person looking at the cover: open once the card's audio has downloaded (or failed), max 90 s
  const want = (c.vo ? 1 : 0) + (c.mu ? 1 : 0);
  for (let i = 0; i < 180 && audioDone.size < want; i++) await sleep(500);
  await sleep(500);
  await b.eval(`document.getElementById('openB').click()`);
  for (let i = 0; i < 480 && !(await b.eval(`!!(window.__filmRx && __filmRx.film && !document.getElementById('fv').hidden)`)); i++) await sleep(250);
  const bubble = [];   // the film: 30 s, then the voice keeps playing over the held keepsake
  for (let i = 0; i < 150; i++) {
    const s = JSON.parse(await b.eval(`JSON.stringify({ shown: !document.getElementById('voice').hidden, text: document.getElementById('voiceT').textContent, btn: document.getElementById('voiceB').textContent, ends: !document.getElementById('ends').hidden })`));
    bubble.push(s);
    if (s.shown && bubble.filter(x => x.shown).length === 3) { const r = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, `pa-recv-${name}.png`), Buffer.from(r.data, 'base64')); }
    if (s.ends && (!expect.voice ? bubble.filter(x => x.ends).length > 4 : s.btn === '🔁 Play again')) break;
    await sleep(500);
  }
  await b.eval(`__filmRx.renderSound().then(B => { window.__sound = B; return 1; })`);
  await b.eval(ANALYZE);
  if (c.vo) await b.eval(`import('/xmas/js/pro/audio.js').then(async m => { window.__voice = await m.fetchAudio('https://res.cloudinary.com/b1zugz3r/video/upload/br_64k/xmas/audio/${c.vo}.mp3'); return 1; })`);
  const hasSound = await b.eval('!!window.__sound'), broken = await b.eval(`!document.getElementById('broken').hidden`);
  if (!hasSound && !broken && retry) { b.close(); console.log(`      (${name}: no soundtrack in this test browser: retried once in a fresh browser)`); return receiver(name, c, expect, false); }
  const mix = JSON.parse(await b.eval(`JSON.stringify({ song: __filmRx.songInMix, voice: __filmRx.voiceInMix })`));
  const songReq = net.filter(([, u]) => /video\/upload\/so_/.test(u)).map(([s]) => s), voiceReq = net.filter(([, u]) => /video\/upload\/br_64k/.test(u)).map(([s]) => s);
  const shown = bubble.filter(x => x.shown), states = [...new Set(shown.map(x => x.btn))];
  check(hasSound && !broken, `${name}: the film opens (soundtrack ${hasSound}, broken screen ${broken}); song ${songReq.join(',') || '-'}, voice ${voiceReq.join(',') || '-'}`);
  if (expect.song) check(songReq[0] === 200 && mix.song, `${name}: own song in the film's soundtrack`);
  else check(!mix.song, `${name}: the music box plays${c.mu ? ' (song failed → silent fallback)' : ''}`);
  if (expect.voice) check(mix.voice && shown.length > 0 && shown[0].text === '🎙️ Chris sent you a voice message' && states.includes('🔊 Playing…') && states.includes('🔁 Play again'), `${name}: bubble "${shown[0] && shown[0].text}" → ${states.join(' → ')}`);
  else check(shown.length === 0, `${name}: no voice bubble${c.vo ? ' (voice failed → silently left out)' : ''}`);
  if (hasSound) await filmAudioChecks(b, name, expect);
  b.close();
}
const base = { st: 'polaroid', t: 'goldnight', to: 'Anna', from: 'Chris', s: card ? card.s : 7 };
const V = card ? { vo: card.vo, vd: card.vd } : {}, M = card ? { mu: card.mu } : {};
await receiver('voice+song', { ...base, ...V, ...M }, { voice: true, song: true });
await receiver('voice only', { ...base, ...V }, { voice: true, song: false });
await receiver('song only', { ...base, ...M }, { voice: false, song: true });
await receiver('neither', { ...base }, { voice: false, song: false });
await receiver('deleted voice', { ...base, vo: 'deleted0000000000000', vd: 12.6, ...M }, { voice: false, song: true });
await receiver('deleted song', { ...base, ...V, mu: { id: 'deleted0000000000000', s: SONG_START } }, { voice: true, song: false });

if (!ONLY_RECEIVERS && card) { const r = spawnSync('python', ['-I', join(here, 'cloudinary_cleanup.py'), '--audio-ids', [card.vo, card.mu && card.mu.id].filter(Boolean).join(',')], { encoding: 'utf8' }); console.log('      cleanup:', (r.stdout || r.stderr).trim()); }

console.log(fail ? `\n${fail} failed` : '\nall passed');
console.log('link:', link);
process.exit(fail ? 1 : 0);
