// cover.js: the film's theme-card cover ("A CHRISTMAS FILM FOR / name / with love from / MERRY CHRISTMAS") and the
// keepsake, painted in 2D without Three.js: the maker's live preview and the receiver's idle screen show it at once,
// and the 3D film loads only when it plays.
import { createNotes } from './notes.js';
import { fontFor, loadFilmFonts, LATIN } from './fonts.js';
import { THEME_IDS, themesJson, loadArt } from './assets.js';
import { NAME_MAX } from './timeline.js';

export async function createCover(canvas) {
  canvas.width = 720; canvas.height = 1280; const o = canvas.getContext('2d');
  const F = { state: {}, TJ: await themesJson(), ART: {}, theme: 'velvet', NF: LATIN, MF: LATIN, SF: LATIN, PH: [],
    txt() { const s = F.state; return { to: String(s.to || '').trim().slice(0, NAME_MAX), from: String(s.from || '').trim().slice(0, NAME_MAX), msg: String(s.msg || '').trim() }; } };
  const notes = createNotes(F);
  let gen = 0;
  /** state: { theme, style, to, from, msg, photo } → paints the cover (and the keepsake, kept for "Save card"). */
  async function paint(state) {
    const my = ++gen; F.state = { ...state };
    const { to, from, msg } = F.txt(); await loadFilmFonts([to, from, msg]);
    const theme = THEME_IDS.includes(state.theme) ? state.theme : 'velvet', art = await loadArt(theme);
    const [NF, MF, SF] = await Promise.all([fontFor(to), fontFor(msg), fontFor(from)]);
    if (my !== gen) return false;   // a newer paint started
    Object.assign(F, { theme, style: state.style, NF, MF, SF, PH: state.photo ? [state.photo] : [] }); F.ART[theme] = art;   // style: a Pro style's own keepsake (endings.js)
    notes.paintCover(); notes.paintKeep(); o.clearRect(0, 0, 720, 1280); o.drawImage(notes.COVC, 0, 0); return true;
  }
  return { paint, keepsake: () => notes.KEEPC, cover: () => notes.COVC, show() { o.drawImage(notes.COVC, 0, 0); } };
}
