// photo.js: where the photo sits inside its frame, the same for the live card (DOM) and every export (canvas).
// The photo covers the frame (like object-fit: cover), then zooms (z 1–3); px / py (-1…1) choose which part shows:
// -1 = the left / top edge of the photo, 0 = centred, 1 = the right / bottom edge.
export function photoRect(fw, fh, iw, ih, { zoom = 1, px = 0, py = 0 } = {}) {
  if (!iw || !ih) return { x: 0, y: 0, w: fw, h: fh };
  const k = Math.max(fw / iw, fh / ih) * zoom, w = iw * k, h = ih * k;
  return { x: -(w - fw) * (0.5 + px / 2), y: -(h - fh) * (0.5 + py / 2), w, h };
}
/** a drag of dx, dy screen px inside a frame of fw × fh → the new position (clamped) */
export function dragTo(pos, dx, dy, fw, fh, iw, ih) {
  const r = photoRect(fw, fh, iw, ih, pos), mx = r.w - fw, my = r.h - fh, c = v => Math.max(-1, Math.min(1, v));
  return { ...pos, px: mx > 0 ? c(pos.px - 2 * dx / mx) : 0, py: my > 0 ? c(pos.py - 2 * dy / my) : 0 };
}
