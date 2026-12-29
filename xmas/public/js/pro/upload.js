// upload.js: unsigned uploads to Cloudinary (no secrets: only the cloud name + an unsigned preset).
// Photos → image endpoint, preset xmas_cards. Voice messages + songs → video endpoint (Cloudinary's
// resource type for audio), preset xmas_audio. Returns the short id (public_id minus the folder).

import { CLOUDINARY, CLOUDINARY_AUDIO } from '../core/site.js';

const ID_RE = /^[a-z0-9]{6,32}$/;
const KINDS = {
  image: { ...CLOUDINARY, type: 'image' },
  audio: { ...CLOUDINARY_AUDIO, type: 'video' },
};

function uploadOnce(kind, blob, name, onProgress, { stallMs = 0 } = {}) {
  const k = KINDS[kind];
  return new Promise((res, rej) => {
    let watch = 0, last = Date.now(), sent = false;
    const finish = f => v => { clearInterval(watch); f(v); };
    res = finish(res); rej = finish(rej);
    const fd = new FormData();
    // a data: URL (photos) goes as a plain text field: no Blob for the browser to hand to the network (on a low-memory
    // device that hand-off can stall: "UPLOAD_DATA_STREAM_INIT" waits until the timeout); files (voice, song) as files
    if (typeof blob === 'string') fd.append('file', blob); else fd.append('file', blob, name);
    fd.append('upload_preset', k.preset);
    const x = new XMLHttpRequest();
    x.open('POST', `https://api.cloudinary.com/v1_1/${k.cloud}/${k.type}/upload`);
    if (stallMs) {
      // stall watchdog (opt-in): a slow upload that keeps moving is never cut off; only one with no progress for stallMs
      // (or no reply for 2 x stallMs once the body is sent) is aborted and retried
      x.upload.onload = () => { sent = true; last = Date.now(); };
      watch = setInterval(() => { if (Date.now() - last > (sent ? 2 * stallMs : stallMs)) { x.abort(); rej(new Error('stalled')); } }, 1000);
    } else x.timeout = Math.max(25000, (typeof blob === 'string' ? blob.length : blob.size) / 40);   // ≥ ~40 KB/s (a 15 MB song: ~6 min); a stalled upload is retried
    x.upload.onprogress = e => { last = Date.now(); if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => {
      let id = '';
      try { id = String(JSON.parse(x.responseText).public_id || ''); } catch (e) { /* bad reply */ }
      id = id.startsWith(k.folder + '/') ? id.slice(k.folder.length + 1) : '';
      if (x.status === 200 && ID_RE.test(id)) res(id); else rej(new Error('upload ' + x.status));
    };
    x.onerror = x.ontimeout = x.onabort = () => rej(new Error('network'));
    x.send(fd);
  });
}

/** Mobile networks stall uploads now and then: up to 3 tries. kind: 'image' | 'audio'. blob: a Blob / File, or a data: URL
 *  string (photos). → short id
 *  opts.stallMs: abort a try only when it makes no progress for that long, instead of the fixed size-based timeout */
export async function upload(kind, blob, name, onProgress = () => {}, opts = {}) {
  for (let i = 0; ; i++) {
    try { return await uploadOnce(kind, blob, name, onProgress, opts); } catch (e) { if (i >= 2) throw e; onProgress(0); }
  }
}
