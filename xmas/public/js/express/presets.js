// presets.js: the ready letters, VERSIONED AND FROZEN. A compact link (#e2.) stores only the preset id for every piece
// the sender didn't change, so these texts are part of every such link: NEVER edit a line here. To change a letter,
// add a new id (p2, f2…) and point CURRENT at it; old links keep showing exactly what was sent.
// "{to}" is the receiver's name. Each line ≤ 120 characters with a 16-letter name.
export const PRESETS = Object.freeze({
  p1: Object.freeze([   // Partner (the approved demo letter)
    'Dear {to}, some journeys are better because of who sits beside you.',
    'This year you turned ordinary days into small celebrations.',
    'Even in the dark parts of 2026, you were my lantern.',
    'So here is my wish for 2027: more laughter, more adventures, and always a seat next to you. Merry Christmas.',
  ]),
  f1: Object.freeze([   // Friend
    'Dear {to}, every good journey needs a friend who makes the long parts fun.',
    'This year you made me laugh on days I really needed it.',
    'When 2026 got heavy, you were my lantern, always there with a light.',
    'So here is my wish for 2027: more inside jokes, more late chats, and a seat saved for you. Merry Christmas.',
  ]),
  m1: Object.freeze([   // Family
    'Dear {to}, home is not a place on the map. It is the people waiting at the station.',
    'This year you filled our days with warmth, food, and too much laughter.',
    'Even in the hard parts of 2026, you were our lantern.',
    'So here is my wish for 2027: more time together, more full tables, and always a place for you. Merry Christmas.',
  ]),
});

/** The preset each tone fills in today. */
export const CURRENT = Object.freeze({ p: 'p1', f: 'f1', m: 'm1' });

/** A preset's 4 lines with the name filled in. */
export const presetLines = (id, to) => (PRESETS[id] || PRESETS.p1).map(l => l.replace('{to}', to || ''));
