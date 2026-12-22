// tones.js: the 4 letter lines the maker pre-fills per tone (the sender can edit every line).
// "{to}" is replaced with the receiver's name when the maker fills the form. Partner = the approved demo letter.
// Each line ≤ EXP_MAX_LINE (120) characters. Line 3 is read in the tunnel chapter ("you were my lantern"),
// line 4 is the wish for 2027 and the quote on the arrival screen.
export const TONES = {
  p: { label: 'Partner', lines: [
    'Dear {to}, some journeys are better because of who sits beside you.',
    'This year you turned ordinary days into small celebrations.',
    'Even in the dark parts of 2026, you were my lantern.',
    'So here is my wish for 2027: more laughter, more adventures, and always a seat next to you. Merry Christmas.',
  ] },
  f: { label: 'Friend', lines: [
    'Dear {to}, every good journey needs a friend who makes the long parts fun.',
    'This year you made me laugh on days I really needed it.',
    'When 2026 got heavy, you were my lantern, always there with a light.',
    'So here is my wish for 2027: more inside jokes, more late chats, and a seat saved for you. Merry Christmas.',
  ] },
  m: { label: 'Family', lines: [
    'Dear {to}, home is not a place on the map. It is the people waiting at the station.',
    'This year you filled our days with warmth, food, and too much laughter.',
    'Even in the hard parts of 2026, you were our lantern.',
    'So here is my wish for 2027: more time together, more full tables, and always a place for you. Merry Christmas.',
  ] },
};

/** The 4 lines of a tone with the name filled in. */
export const toneLines = (tn, to) => (TONES[tn] || TONES.p).lines.map(l => l.replace('{to}', to || ''));
