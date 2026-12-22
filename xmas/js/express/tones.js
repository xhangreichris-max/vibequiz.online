// tones.js: the maker's tone chips. The letters themselves are the frozen presets in presets.js (CURRENT per tone).
import { PRESETS, CURRENT, presetLines } from './presets.js';

export const TONES = {
  p: { label: 'Partner', preset: CURRENT.p, lines: PRESETS[CURRENT.p] },
  f: { label: 'Friend', preset: CURRENT.f, lines: PRESETS[CURRENT.f] },
  m: { label: 'Family', preset: CURRENT.m, lines: PRESETS[CURRENT.m] },
};

/** The 4 lines of a tone's current preset with the name filled in. */
export const toneLines = (tn, to) => presetLines(CURRENT[tn] || CURRENT.p, to);
