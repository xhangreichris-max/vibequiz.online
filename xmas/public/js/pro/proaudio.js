// proaudio.js: the sender's Pro audio (make.html): 🎙️ voice message recorder + 🎵 own song picker.
// Everything stays on the phone until the link is created (make.js uploads it then, with consent).
// User text never goes into HTML (textContent only).

import { decodeAudio, sliceAudio, SONG_SECONDS } from './audio.js';

export const VOICE_MAX = 30;                 // seconds
export const SONG_MAX_BYTES = 15 * 1024 * 1024;
export const SONG_EXT = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'webm', 'mp4'];   // = the xmas_audio preset

const el = (tag, cls, text, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const btn = (cls, text, parent) => { const b = el('button', cls, text, parent); b.type = 'button'; return b; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The recording format this browser can make: Chrome/Android webm+opus, iOS Safari mp4+aac. */
export function recFormat() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const [mime, ext] of [['audio/webm;codecs=opus', 'webm'], ['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/mp4', 'm4a'], ['audio/webm', 'webm'], ['audio/ogg;codecs=opus', 'ogg'], ['audio/aac', 'aac']]) {
    try { if (MediaRecorder.isTypeSupported(mime)) return { mime, ext }; } catch (e) {}
  }
  return { mime: '', ext: 'm4a' };   // let the browser choose (old Safari)
}
const extFor = type => (/webm/.test(type) ? 'webm' : /ogg/.test(type) ? 'ogg' : /aac/.test(type) ? 'aac' : 'm4a');

// ---------------------------------------------------------------- voice message
/**
 * initVoice(box, { onChange, toast, getAC }) → { blob, buffer, duration, name, clear() }
 * getAC(): the page's AudioContext, created inside a tap (iOS).
 */
export function initVoice(box, { onChange = () => {}, toast = () => {}, getAC }) {
  const v = { blob: null, buffer: null, duration: 0, name: 'voice.webm' };
  let rec = null, stream = null, chunks = [], t0 = 0, timer = 0, raf = 0, an = null, src = null, audio = null, url = null;
  const fmt = recFormat();

  const ui = el('div', 'rec', null, box);
  const meter = el('canvas', 'rec-meter', null, ui); meter.width = 560; meter.height = 64; meter.setAttribute('aria-hidden', 'true');
  const info = el('p', 'hint', '', ui);
  const row = el('div', 'row', null, ui);

  function render() {
    row.textContent = '';
    if (!fmt || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      info.textContent = 'This browser can’t record audio. Try Chrome on Android or Safari on iPhone.'; return;
    }
    if (rec) {
      const b = btn('btn rec-stop', '■ Stop', row); b.addEventListener('click', stop);
      return;
    }
    if (v.blob) {
      info.textContent = `🎙️ Your voice message: ${mmss(v.duration)}. It plays over the keepsake card at the end of the film.`;
      const play = btn('btn', audio && !audio.paused ? '■ Stop' : '▶ Play', row);
      play.addEventListener('click', () => {
        if (audio && !audio.paused) { audio.pause(); audio.currentTime = 0; render(); return; }
        audio ||= new Audio(url);
        audio.onended = render; audio.play().catch(() => toast('Could not play it here')); render();
      });
      btn('btn', '↺ Re-record', row).addEventListener('click', start);
      btn('btn', '🗑 Delete', row).addEventListener('click', () => { api.clear(); toast('Voice message deleted'); });
      drawWave();
      return;
    }
    info.textContent = `Record up to ${VOICE_MAX} seconds. It plays over the keepsake card at the end of the film (the music goes quiet).`;
    btn('btn gold', '● Record', row).addEventListener('click', start);
    clearMeter();
  }

  function clearMeter() { const c = meter.getContext('2d'); c.clearRect(0, 0, meter.width, meter.height); }
  function drawWave() {   // the recording's shape
    const c = meter.getContext('2d'), W = meter.width, H = meter.height; c.clearRect(0, 0, W, H);
    if (!v.buffer) return;
    const d = v.buffer.getChannelData(0), step = Math.max(1, Math.floor(d.length / W)); c.fillStyle = '#f3cf72';
    for (let x = 0; x < W; x += 3) { let m = 0; for (let i = x * step; i < (x + 1) * step && i < d.length; i += 8) m = Math.max(m, Math.abs(d[i])); const h = Math.max(2, m * H * 0.95); c.fillRect(x, (H - h) / 2, 2, h); }
  }
  function level() {   // live level meter while recording
    const c = meter.getContext('2d'), W = meter.width, H = meter.height, a = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(a);
    let m = 0; for (const x of a) m = Math.max(m, Math.abs(x - 128) / 128);
    c.drawImage(meter, -4, 0); c.clearRect(W - 4, 0, 4, H);
    const h = Math.max(2, Math.min(1, m * 1.6) * H); c.fillStyle = m > 0.9 ? '#ff7a6b' : '#f3cf72'; c.fillRect(W - 3, (H - h) / 2, 2, h);
    raf = requestAnimationFrame(level);
  }

  async function start() {
    if (audio) { audio.pause(); }
    const ac = getAC();   // inside the tap
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { toast('Allow the microphone to record a voice message'); return; }
    chunks = [];
    try { rec = new MediaRecorder(stream, fmt.mime ? { mimeType: fmt.mime, audioBitsPerSecond: 64000 } : {}); }
    catch (e) { rec = new MediaRecorder(stream); }
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = finish;
    if (ac) { try { src = ac.createMediaStreamSource(stream); an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an); clearMeter(); level(); } catch (e) { an = null; } }
    rec.start(250); t0 = performance.now();
    const tickUI = () => { const left = Math.max(0, VOICE_MAX - (performance.now() - t0) / 1000); info.textContent = `🔴 Recording… ${mmss(Math.ceil(left))} left`; if (left <= 0) stop(); };
    tickUI(); timer = setInterval(tickUI, 200);
    render();
  }
  function stop() {
    clearInterval(timer); cancelAnimationFrame(raf);
    if (rec && rec.state !== 'inactive') rec.stop();
  }
  async function finish() {
    const secs = Math.min(VOICE_MAX, (performance.now() - t0) / 1000), type = (rec && rec.mimeType) || fmt.mime || 'audio/mp4';
    stream && stream.getTracks().forEach(t => t.stop());
    try { src && src.disconnect(); } catch (e) {}
    rec = null; stream = null; src = null; an = null;
    const blob = new Blob(chunks, { type: type.split(';')[0] });
    if (secs < 0.8 || blob.size < 500) { info.textContent = ''; toast('Too short: hold on and say a few words'); render(); return; }
    info.textContent = 'Getting it ready…';
    // decoding (for the preview / video mix) can be slow or hang on some phones: never wait more than 8 s.
    // The recording is kept either way (its measured length goes into the link); a late decode fills in.
    const dec = blob.arrayBuffer().then(b => decodeAudio(b)).catch(() => null);
    const buffer = await Promise.race([dec, new Promise(r => setTimeout(() => r(null), 8000))]);
    if (!buffer) dec.then(b => { if (b && v.blob === blob) { Object.assign(v, { buffer: b, duration: Math.min(VOICE_MAX + 0.5, b.duration) }); render(); onChange(); } });
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob); audio = null;
    Object.assign(v, { blob, buffer, duration: buffer ? Math.min(VOICE_MAX + 0.5, buffer.duration) : secs, name: 'voice.' + extFor(type) });
    render(); onChange();
  }

  const api = {
    get blob() { return v.blob; }, get buffer() { return v.buffer; }, get duration() { return v.duration; }, get name() { return v.name; },
    clear() { if (audio) audio.pause(); if (url) URL.revokeObjectURL(url); url = null; audio = null; Object.assign(v, { blob: null, buffer: null, duration: 0 }); render(); onChange(); },
  };
  render();
  return api;
}

// ---------------------------------------------------------------- own song
/**
 * initSong(box, { onChange, toast, getAC }) → { file, buffer, start, rights, segment(), clear() }
 * The waveform shows the whole song; the gold window (30 s) is dragged to pick the part that plays.
 */
export function initSong(box, { onChange = () => {}, toast = () => {}, getAC }) {
  const s = { file: null, buffer: null, start: 0, rights: false };
  let playing = null, seg = null, segKey = '';

  const ui = el('div', 'song', null, box);
  const pick = el('input', '', null, ui); pick.type = 'file'; pick.accept = 'audio/*,' + SONG_EXT.map(e => '.' + e).join(','); pick.hidden = true;
  const info = el('p', 'hint', '', ui);
  const wave = el('canvas', 'song-wave', null, ui); wave.width = 720; wave.height = 90; wave.hidden = true;
  wave.setAttribute('role', 'slider'); wave.tabIndex = 0; wave.setAttribute('aria-label', 'Which 30 seconds of your song play: drag, or use the arrow keys');
  const row = el('div', 'row', null, ui);
  const lab = el('label', 'tick', null, ui); lab.hidden = true;
  const cb = el('input', '', null, lab); cb.type = 'checkbox';
  el('span', '', 'I have the right to share this music.', lab);
  cb.addEventListener('change', () => { s.rights = cb.checked; onChange(); });

  const maxStart = () => (s.buffer ? Math.max(0, s.buffer.duration - SONG_SECONDS) : 0);
  function render() {
    row.textContent = '';
    if (!s.buffer) {
      wave.hidden = true; lab.hidden = true;
      info.textContent = `Pick an audio file (MP3, M4A, WAV…, up to 15 MB). You choose which ${SONG_SECONDS} seconds play.`;
      btn('btn gold', '🎵 Choose a song file', row).addEventListener('click', () => pick.click());
      return;
    }
    wave.hidden = false; lab.hidden = false;
    const end = Math.min(s.buffer.duration, s.start + SONG_SECONDS);
    info.textContent = `🎵 ${s.file.name.slice(0, 60)}: plays ${mmss(s.start)}–${mmss(end)}. Drag the gold box to pick the part.`;
    btn('btn', playing ? '■ Stop' : `▶ Preview ${SONG_SECONDS} s`, row).addEventListener('click', () => (playing ? stopPreview() : preview()));
    btn('btn', '✕ Remove song', row).addEventListener('click', () => { api.clear(); toast('Song removed: the carol plays'); });
    drawWave();
  }
  let peaks = null;
  function drawWave() {
    const c = wave.getContext('2d'), W = wave.width, H = wave.height, b = s.buffer; c.clearRect(0, 0, W, H);
    if (!peaks) {
      peaks = new Float32Array(W); const d = b.getChannelData(0), step = Math.max(1, Math.floor(d.length / W));
      for (let x = 0; x < W; x++) { let m = 0; for (let i = x * step, e = Math.min(d.length, (x + 1) * step); i < e; i += 16) m = Math.max(m, Math.abs(d[i])); peaks[x] = m; }
      const top = Math.max(...peaks) || 1; for (let x = 0; x < W; x++) peaks[x] /= top;
    }
    const x0 = s.start / b.duration * W, x1 = Math.min(W, (s.start + SONG_SECONDS) / b.duration * W);
    c.fillStyle = 'rgba(243,207,114,.16)'; c.fillRect(x0, 0, x1 - x0, H);
    for (let x = 0; x < W; x += 3) { const h = Math.max(2, peaks[x] * H * 0.9); c.fillStyle = x >= x0 && x <= x1 ? '#f3cf72' : 'rgba(233,220,196,.35)'; c.fillRect(x, (H - h) / 2, 2, h); }
    c.strokeStyle = '#f3cf72'; c.lineWidth = 3; c.strokeRect(x0 + 1.5, 1.5, x1 - x0 - 3, H - 3);
  }
  function setStart(sec) {
    const v = Math.round(Math.max(0, Math.min(maxStart(), sec)) * 10) / 10;
    if (v === s.start) return; s.start = v; render(); onChange();
  }
  // drag the window
  let drag = null;
  wave.addEventListener('pointerdown', e => {
    if (!s.buffer) return;
    const r = wave.getBoundingClientRect(), sec = (e.clientX - r.left) / r.width * s.buffer.duration;
    drag = { id: e.pointerId, off: sec >= s.start && sec <= s.start + SONG_SECONDS ? sec - s.start : SONG_SECONDS / 2 };
    try { wave.setPointerCapture(e.pointerId); } catch (err) {}
    setStart(sec - drag.off);
  });
  wave.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const r = wave.getBoundingClientRect(); setStart((e.clientX - r.left) / r.width * s.buffer.duration - drag.off); });
  const up = () => { if (!drag) return; drag = null; if (playing) preview(); };
  wave.addEventListener('pointerup', up); wave.addEventListener('pointercancel', up);
  wave.addEventListener('keydown', e => { if (!s.buffer) return; const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setStart(s.start + d * (e.shiftKey ? 10 : 1)); } });
  wave.style.touchAction = 'none';

  function preview() {
    stopPreview(true);
    const ac = getAC(); if (!ac || !s.buffer) return;
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + 0.05;
    src.buffer = s.buffer; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 1);
    g.gain.setValueAtTime(0.9, t + SONG_SECONDS - 2); g.gain.linearRampToValueAtTime(0, t + SONG_SECONDS);
    src.connect(g).connect(ac.destination); src.start(t, s.start, SONG_SECONDS);
    src.onended = () => { if (playing === src) { playing = null; render(); } };
    playing = src; render();
  }
  function stopPreview(quiet) { if (playing) { const p = playing; playing = null; try { p.stop(); } catch (e) {} if (!quiet) render(); } }

  pick.addEventListener('change', async () => {
    const f = pick.files[0]; pick.value = '';
    if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!SONG_EXT.includes(ext)) { toast('Use an MP3, M4A, AAC, WAV or OGG file'); return; }
    if (f.size > SONG_MAX_BYTES) { toast('That file is over 15 MB. Pick a smaller one.'); return; }
    stopPreview(true);
    info.textContent = 'Reading your song…'; row.textContent = '';
    let b = null;
    try { b = await decodeAudio(await f.arrayBuffer()); } catch (e) { b = null; }
    if (!b || b.duration < 3) { toast('Could not read that file. Try an MP3.'); render(); return; }
    Object.assign(s, { file: f, buffer: b, start: 0, rights: false }); cb.checked = false; peaks = null; seg = null;   // a new file needs the tick again
    render(); onChange();
  });

  const api = {
    get file() { return s.file; }, get buffer() { return s.buffer; }, get start() { return s.start; }, get rights() { return s.rights; },
    /** The 30-second window as its own AudioBuffer (cached per start). */
    segment() {
      if (!s.buffer) return null;
      const k = String(s.start);
      if (segKey !== k) { seg = sliceAudio(s.buffer, s.start, SONG_SECONDS); segKey = k; }
      return seg;
    },
    clear() { stopPreview(true); Object.assign(s, { file: null, buffer: null, start: 0, rights: false }); cb.checked = false; peaks = null; seg = null; segKey = ''; render(); onChange(); },
    stopPreview: () => stopPreview(),
  };
  render();
  return api;
}
