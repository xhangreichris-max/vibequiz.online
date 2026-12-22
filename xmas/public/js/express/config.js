// config.js: The Christmas Eve Express pace and tuning, in one place.
// SP multiplies every story wait, typing speed and camera move (lower = faster). The approved demo used .55 (~95 s).
export const SP = 0.55;

export const CHAPTER_MS = 2600;       // chapter title card on screen (× SP)
export const FROST_CLEAR = 0.30;      // share of the window to wipe before the frost melts away
export const LANTERN_HOLD_MS = 1500;  // how long the lantern must be carried in the tunnel
export const BOARD_MIN_CELLS = 11;    // split-flap cells per row (as in the demo) …
export const BOARD_MAX_CELLS = 16;    // … widened up to 16 for long names (smaller letters)
export const SNOW_FLAKES = 80;        // 30 with reduced motion
export const LOAD_WAIT_MS = 3500;     // longest wait for a chapter's painting before the chapter starts anyway
